import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus, UserPlus, Trash2, GraduationCap, ListPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { RecordEditor } from "@/components/record-editor";
import { classFields, studentFields, subjectFields } from "@/lib/school-fields";
import { studentAge, ageOrdered } from "@/lib/school-presentation";
import { toast } from "sonner";
import { DEFAULT_SUBJECTS, groupSubjects, inferSubjectGroup, normalizeSubjectName } from "@/lib/subject-groups";

export const Route = createFileRoute("/_authenticated/app/classes/$classId")({
  head: () => ({ meta: [{"title": "Détail de classe — CampusManager"}, {"name": "description", "content": "Informations des élèves, liste par âge, matières et section de la classe."}, {"property": "og:title", "content": "Détail de classe — CampusManager"}, {"property": "og:description", "content": "Informations des élèves, liste par âge, matières et section de la classe."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  component: ClassDetail,
});

function ClassDetail() {
  const { classId } = Route.useParams();
  const qc = useQueryClient();
  const [studentOpen, setStudentOpen] = useState(false);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [sort, setSort] = useState("name");
  const [ageFilter, setAgeFilter] = useState("");
  const refresh = () => { void qc.invalidateQueries(); };

  const { data: klass } = useQuery({
    queryKey: ["class", classId],
    queryFn: async () => {
      const { data, error } = await supabase.from("classes").select("*").eq("id", classId).single();
      if (error) throw error;
      return data;
    },
  });

  const { data: students } = useQuery({
    queryKey: ["students", classId],
    queryFn: async () => {
      const { data, error } = await supabase.from("students").select("*").eq("class_id", classId).order("last_name");
      if (error) throw error;
      return data;
    },
  });

  const { data: subjects } = useQuery({
    queryKey: ["subjects", classId],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("*").eq("class_id", classId).order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const addStudent = useMutation({
    mutationFn: async (input: any) => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Veuillez vous reconnecter.");
      const { error } = await supabase.from("students").insert({ ...input, class_id: classId, owner_id: user.id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Élève ajouté"); qc.invalidateQueries({ queryKey: ["students", classId] }); setStudentOpen(false); },
    onError: (e: any) => toast.error(e.message),
  });

  const removeStudent = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("students").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { toast.success("Élève supprimé"); refresh(); },
    onError: (e: any) => toast.error(e.message),
  });

  const addSubject = useMutation({
    mutationFn: async (input: any) => {
      if (!klass) throw new Error("Classe introuvable.");
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Veuillez vous reconnecter.");
      const name = String(input.name).trim();
      const section = klass.section === "anglophone" ? "anglophone" : "francophone";
      const { error } = await supabase.from("subjects").insert({
        name,
        coefficient: Number(input.coefficient || 1),
        subject_group: inferSubjectGroup(name, section),
        class_id: classId,
        owner_id: user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Matière ajoutée"); qc.invalidateQueries({ queryKey: ["subjects", classId] }); setSubjectOpen(false); },
    onError: (e: any) => toast.error(e.message),
  });

  const removeSubject = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("subjects").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { toast.success("Matière supprimée"); refresh(); },
    onError: (e: any) => toast.error(e.message),
  });

  const addDefaultSubjects = useMutation({
    mutationFn: async () => {
      if (!klass) throw new Error("Classe introuvable.");
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Veuillez vous reconnecter.");
      const section = klass.section === "anglophone" ? "anglophone" : "francophone";
      const existing = new Set((subjects ?? []).map((s) => normalizeSubjectName(s.name)));
      const rows = DEFAULT_SUBJECTS[section].filter((s) => !existing.has(normalizeSubjectName(s.name)))
        .map((s) => ({ name: s.name, subject_group: s.group, coefficient: 1, class_id: classId, owner_id: user.id }));
      if (rows.length) {
        const { error } = await supabase.from("subjects").insert(rows);
        if (error) throw error;
      }
      return rows.length;
    },
    onSuccess: (count) => { toast.success(count ? `${count} matière(s) ajoutée(s)` : "Toutes les matières de la section sont déjà présentes"); qc.invalidateQueries({ queryKey: ["subjects", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const listed = (sort === "name" ? students ?? [] : ageOrdered(students ?? [], sort === "asc" ? "asc" : "desc")).filter(s => ageFilter === "" || studentAge(s.birth_date) === Number(ageFilter));
  const subjectGroups = groupSubjects(subjects ?? [], klass?.section === "anglophone" ? "anglophone" : "francophone");
  return (
    <AppShell title={klass?.name ?? "Classe"}>
      <Link to="/app/classes" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="h-4 w-4 mr-1" /> Toutes les classes
      </Link>

      <div className="rounded-xl bg-card border border-border p-5 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-12 w-12 rounded-lg bg-primary-soft text-primary grid place-items-center">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-2xl font-bold">{klass?.name}</h2>
            <p className="text-sm text-muted-foreground">{klass?.level || "—"} · Année {klass?.school_year} · {klass?.section === "anglophone" ? "Anglophone" : "Francophone"}</p>
          </div>
          {klass && <RecordEditor table="classes" record={klass} title="Modifier la classe" fields={classFields} onSaved={refresh} />}
        </div>
      </div>

      <Tabs defaultValue="students">
        <TabsList>
          <TabsTrigger value="students">Élèves ({students?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="subjects">Matières ({subjects?.length ?? 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="students">
          <div className="flex flex-wrap justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-3"><Select value={sort} onValueChange={setSort}><SelectTrigger aria-label="Trier les élèves" className="w-52"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="name">Nom alphabétique</SelectItem><SelectItem value="asc">Âge croissant</SelectItem><SelectItem value="desc">Âge décroissant</SelectItem></SelectContent></Select><Input aria-label="Filtrer par âge" placeholder="Âge (ans)" type="number" min="0" value={ageFilter} onChange={e => setAgeFilter(e.target.value)} className="w-28" /></div>
            <Dialog open={studentOpen} onOpenChange={setStudentOpen}>
              <DialogTrigger asChild><Button><UserPlus className="h-4 w-4 mr-1.5" />Ajouter un élève</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Nouvel élève</DialogTitle></DialogHeader>
                <form id="new-student-form" className="space-y-3" onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  addStudent.mutate({
                    first_name: String(f.get("first_name") || "").trim(),
                    last_name: String(f.get("last_name") || "").trim(),
                    matricule: String(f.get("matricule") || "").trim() || null,
                    birth_date: String(f.get("birth_date") || "") || null,
                    birth_place: String(f.get("birth_place") || "").trim() || null,
                    gender: String(f.get("gender") || "") || null,
                    parent_name: String(f.get("parent_name") || "").trim() || null,
                    parent_phone: String(f.get("parent_phone") || "").trim() || null,
                  });
                }}>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Prénom</Label><Input name="first_name" required /></div>
                    <div><Label>Nom</Label><Input name="last_name" required /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Matricule</Label><Input name="matricule" /></div>
                    <div><Label>Sexe</Label>
                      <Select name="gender">
                        <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="M">Masculin</SelectItem>
                          <SelectItem value="F">Féminin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Date de naissance</Label><Input name="birth_date" type="date" /></div>
                    <div><Label>Lieu</Label><Input name="birth_place" /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Parent / tuteur</Label><Input name="parent_name" /></div>
                    <div><Label>Téléphone parent</Label><Input name="parent_phone" /></div>
                  </div>
                </form>
                <DialogFooter><Button form="new-student-form" type="submit" disabled={addStudent.isPending}>Ajouter</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
          {students?.length ? (
            <div className="rounded-xl border border-border bg-card overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="p-3 font-medium">Élève</th>
                    <th className="p-3 font-medium hidden sm:table-cell">Matricule</th>
                    <th className="p-3 font-medium hidden md:table-cell">Sexe</th>
                    <th className="p-3 font-medium hidden md:table-cell">Né(e) le</th>
                    <th className="p-3">Âge</th><th className="p-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {listed.map((s: any) => (
                    <tr key={s.id} className="hover:bg-muted/30">
                      <td className="p-3 font-medium">{s.last_name.toUpperCase()} {s.first_name}</td>
                      <td className="p-3 text-muted-foreground hidden sm:table-cell">{s.matricule || "—"}</td>
                      <td className="p-3 hidden md:table-cell">{s.gender || "—"}</td>
                      <td className="p-3 hidden md:table-cell">{s.birth_date || "—"}</td>
                      <td className="p-3 whitespace-nowrap">{studentAge(s.birth_date) == null ? "—" : `${studentAge(s.birth_date)} ans`}</td>
                      <td className="p-3 text-right whitespace-nowrap">
                        <RecordEditor table="students" record={s} title={`Modifier ${s.last_name} ${s.first_name}`} fields={studentFields} onSaved={refresh} />
                        <Button size="icon" variant="ghost" aria-label={`Supprimer ${s.last_name} ${s.first_name}`} title="Supprimer l’élève" onClick={() => { if (confirm("Supprimer cet élève et ses notes, bulletins et paiements ?")) removeStudent.mutate(s.id); }} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">Aucun élève dans cette classe.</div>
          )}
        </TabsContent>

        <TabsContent value="subjects">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p className="text-sm text-muted-foreground">Le groupe est détecté automatiquement selon le nom de la matière et la section de la classe.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => addDefaultSubjects.mutate()} disabled={!klass || addDefaultSubjects.isPending}><ListPlus className="h-4 w-4 mr-1.5" />Ajouter les matières de la section</Button>
              <Dialog open={subjectOpen} onOpenChange={setSubjectOpen}>
                <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-1.5" />Ajouter une matière</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Nouvelle matière</DialogTitle></DialogHeader>
                  <form id="new-subj-form" className="space-y-3" onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    addSubject.mutate({
                      name: String(f.get("name") || "").trim(),
                      coefficient: Number(f.get("coefficient") || 1),
                    });
                  }}>
                    <div><Label>Nom de la matière</Label><Input name="name" required placeholder={klass?.section === "anglophone" ? "Mathematics" : "Mathématiques"} /></div>
                    <p className="text-sm text-muted-foreground">Son groupe sera détecté automatiquement selon la section {klass?.section === "anglophone" ? "anglophone" : "francophone"}. Toute matière hors des groupes 1 et 3 ira dans le groupe 2.</p>
                    <div><Label>Coefficient</Label><Input name="coefficient" type="number" step="0.5" min="0.5" defaultValue="1" required /></div>
                  </form>
                  <DialogFooter><Button form="new-subj-form" type="submit" disabled={addSubject.isPending}>Ajouter</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
          {subjects?.length ? (
            <div className="space-y-4">
              {subjectGroups.map((group) => group.subjects.length > 0 && (
                <section key={group.value} className="rounded-xl border border-border bg-card overflow-hidden">
                  <h3 className="px-4 py-3 bg-primary-soft text-primary font-semibold text-sm">{group.label} <span className="font-normal">({group.subjects.length})</span></h3>
                  <div className="divide-y divide-border">
                    {group.subjects.map((s: any) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 p-4">
                        <div>
                          <div className="font-medium">{s.name}</div>
                          <div className="text-sm text-muted-foreground">Coefficient {s.coefficient}</div>
                        </div>
                        <div className="flex shrink-0"><RecordEditor table="subjects" record={s} title={`Modifier ${s.name}`} fields={subjectFields} onSaved={refresh} /><Button size="icon" variant="ghost" aria-label={`Supprimer ${s.name}`} title="Supprimer la matière" onClick={() => { if (confirm("Supprimer cette matière et toutes ses notes ?")) removeSubject.mutate(s.id); }} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button></div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">Ajoutez les matières enseignées dans cette classe, seules ou avec la liste complète de la section.</div>
          )}
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}