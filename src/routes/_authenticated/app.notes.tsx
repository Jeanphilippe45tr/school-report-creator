import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Save, Loader2, FileDown, CheckCircle2, AlertCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { seqLabel, termSeqs, PERIODS, computeResults, type Period } from "@/lib/sequences";
import { GradeAutosave, parseGrade, type SaveStatus } from "@/lib/grade-autosave";
import { acquisitionCode } from "@/lib/school-presentation";
import { generateSequenceBulletins } from "@/lib/pdf-sequence-bulletin";

export const Route = createFileRoute("/_authenticated/app/notes")({
  head: () => ({ meta: [{ title: "Saisie des notes — CampusManager" }, { name: "description", content: "Notes enregistrées automatiquement et bulletins trimestriels et annuels de votre établissement." }, { property: "og:title", content: "Saisie des notes — CampusManager" }, { property: "og:description", content: "Retrouvez les notes conservées et les bulletins calculés de vos élèves." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: NotesEntry,
});

const db = supabase as any;

function NotesEntry() {
  const qc = useQueryClient();
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [term, setTerm] = useState("1");
  const [seqA, seqB] = termSeqs(Number(term) as 1 | 2 | 3);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [switching, setSwitching] = useState(false);
  const [reportPeriod, setReportPeriod] = useState<Period>("T1");
  const edits = useRef<Record<string, string>>({});
  const autosave = useMemo(() => new GradeAutosave(async (rows) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Veuillez vous reconnecter pour enregistrer les notes.");
    const { error } = await db.from("sequence_grades").upsert(rows.map((row) => ({ ...row, owner_id: user.id })), { onConflict: "student_id,subject_id,school_year,sequence" });
    if (error) throw error;
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["notes-bulletins"] }),
      qc.invalidateQueries({ queryKey: ["generate"] }),
    ]);
  }, setSaveStatus), [qc]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (autosave.hasPending) { event.preventDefault(); event.returnValue = ""; }
    };
    const retry = () => { void autosave.flush().catch(() => {}); };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", retry);
    return () => { window.removeEventListener("beforeunload", warn); window.removeEventListener("online", retry); void autosave.flush().catch(() => {}); };
  }, [autosave]);

  const { data: classes } = useQuery({ queryKey: ["classes"], queryFn: async () => (await supabase.from("classes").select("*").order("name")).data ?? [] });
  const klass: any = classes?.find((c: any) => c.id === classId);
  const { data: students } = useQuery({ queryKey: ["students", classId], enabled: !!classId, queryFn: async () => (await supabase.from("students").select("*").eq("class_id", classId).order("last_name")).data ?? [] });
  const { data: subjects } = useQuery({ queryKey: ["subjects", classId], enabled: !!classId, queryFn: async () => (await supabase.from("subjects").select("*").eq("class_id", classId).order("created_at")).data ?? [] });
  const { data: existing, isPending: loadingGrades, isError: gradesError } = useQuery({
    queryKey: ["seqgrades", classId, subjectId, term, klass?.school_year],
    enabled: !!classId && !!subjectId && !!klass,
    queryFn: async () => {
      if (!klass) return [];
      const { data, error } = await db.from("sequence_grades").select("student_id, sequence, score").eq("class_id", classId).eq("subject_id", subjectId).in("sequence", [seqA, seqB]).eq("school_year", klass.school_year);
      if (error) throw error;
      return data as { student_id: string; sequence: number; score: number | null }[];
    },
  });

  useEffect(() => {
    const v: Record<string, string> = {};
    existing?.forEach((e) => { if (e.score != null) v[`${e.student_id}|${e.sequence}`] = String(e.score); });
    setValues({ ...v, ...edits.current });
  }, [existing]);

  async function save() {
    try { await autosave.flush(); }
    catch { toast.error("Enregistrement impossible. Vos modifications restent en attente ; réessayez."); }
  }

  async function changeSelection(change: () => void) {
    setSwitching(true);
    try {
      await autosave.flush();
      await qc.invalidateQueries({ queryKey: ["seqgrades"] });
      edits.current = {};
      setValues({});
      change();
    } catch { toast.error("Enregistrez les notes en attente avant de changer de sélection."); }
    finally { setSwitching(false); }
  }

  function editGrade(studentId: string, sequence: number, value: string) {
    if (!klass) return;
    try {
      const score = parseGrade(value);
      const key = `${studentId}|${sequence}`;
      edits.current[key] = value;
      setValues((previous) => ({ ...previous, [key]: value }));
      autosave.enqueue({ owner_id: "", class_id: classId, student_id: studentId, subject_id: subjectId, school_year: klass.school_year, sequence, score });
    } catch { toast.error("Les notes doivent être entre 0 et 20"); }
  }

  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Session expirée");
    const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    return data;
  } });
  const { data: reportData } = useQuery({ queryKey: ["notes-bulletins", classId, klass?.school_year], enabled: !!klass, queryFn: async () => {
    if (!klass) return null;
    const [su, gr] = await Promise.all([
      supabase.from("subjects").select("*").eq("class_id", classId).order("created_at"),
      db.from("sequence_grades").select("student_id, subject_id, sequence, score").eq("class_id", classId).eq("school_year", klass.school_year),
    ]);
    if (su.error) throw su.error;
    if (gr.error) throw gr.error;
    return { subjects: su.data ?? [], grades: gr.data ?? [] };
  } });
  const reports = useMemo(() => students && reportData ? computeResults(reportPeriod, students, reportData.subjects, reportData.grades, klass?.section) : null, [students, reportData, reportPeriod, klass?.section]);

  async function downloadReports() {
    if (!klass || !students || !profile) return;
    try {
      await autosave.flush();
      const { data: grades, error } = await db.from("sequence_grades").select("student_id, subject_id, sequence, score").eq("class_id", classId).eq("school_year", klass.school_year);
      if (error) throw error;
      if (!reportData) return;
      const computed = computeResults(reportPeriod, students, reportData.subjects, grades ?? [], klass.section);
      generateSequenceBulletins({ profile, klass, schoolYear: klass.school_year, period: reportPeriod, ...computed });
    } catch { toast.error("Impossible de préparer les bulletins. Vérifiez l’enregistrement des notes."); }
  }

  const subject = subjects?.find((s: any) => s.id === subjectId);
  const filled = Object.values(values).filter((v) => v !== "").length;
  const avg = (id: string) => { const n = [seqA, seqB].map((q) => parseFloat(values[`${id}|${q}`])).filter((x) => !isNaN(x)); return n.length ? (n.reduce((a, b) => a + b, 0) / n.length).toFixed(2) : "—"; };

  return (
    <AppShell title="Saisie des notes" action={
      <div className="flex flex-wrap items-center gap-3">
        <span role="status" className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {saveStatus === "saved" ? <CheckCircle2 className="size-4 text-primary" /> : saveStatus === "error" ? <AlertCircle className="size-4 text-destructive" /> : <Loader2 className="size-4 animate-spin" />}
          {saveStatus === "saved" ? "Notes enregistrées" : saveStatus === "error" ? "Échec de l’enregistrement" : saveStatus === "saving" ? "Enregistrement…" : "Modifications en attente…"}
        </span>
        <Button onClick={save} disabled={saveStatus === "saving" || !subjectId}><Save className="size-4" />{saveStatus === "error" ? "Réessayer" : "Enregistrer"}</Button>
      </div>
    }>
      <section className="rounded-xl border border-border bg-card p-5 mb-6 grid sm:grid-cols-3 gap-4">
        <div>
          <Label>Classe</Label>
          <Select value={classId} disabled={switching} onValueChange={(v) => { void changeSelection(() => { setClassId(v); setSubjectId(""); }); }}>
            <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
            <SelectContent>{classes?.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name} ({c.school_year})</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Matière</Label>
          <Select value={subjectId} onValueChange={(v) => { void changeSelection(() => setSubjectId(v)); }} disabled={!classId || switching}>
            <SelectTrigger><SelectValue placeholder="Sélectionner" /></SelectTrigger>
            <SelectContent>{subjects?.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.name} (coef {s.coefficient})</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label>Trimestre</Label>
          <Select value={term} disabled={switching} onValueChange={(v) => { void changeSelection(() => { setTerm(v); setReportPeriod(`T${v}` as Period); }); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{[1, 2, 3].map((t) => <SelectItem key={t} value={String(t)}>{t === 1 ? "1er" : `${t}e`} Trimestre (séquences {t * 2 - 1} et {t * 2})</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </section>

      {!classId || !subjectId ? (
        <p className="text-sm text-muted-foreground">Choisissez une classe, une matière et un trimestre pour afficher la liste des élèves.</p>
      ) : gradesError ? (
        <p role="alert" className="text-destructive">Impossible de charger les notes enregistrées.</p>
      ) : loadingGrades || switching ? (
        <p className="text-muted-foreground">Chargement des notes…</p>
      ) : !students?.length ? (
        <p className="text-sm text-muted-foreground">Aucun élève dans cette classe.</p>
      ) : (
        <section className="rounded-lg border border-border bg-card overflow-x-auto">
          <div className="px-5 py-3 border-b border-border flex justify-between text-sm">
            <span className="font-medium">{subject?.name} · Trimestre {term}</span>
            <span className="text-muted-foreground">{filled} / {students.length * 2} notes saisies</span>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr><th className="p-3 w-12">N°</th><th className="p-3">Nom et prénoms</th><th className="p-3 w-32">{seqLabel(seqA)} /20</th><th className="p-3 w-32">{seqLabel(seqB)} /20</th><th className="p-3 w-24">Moyenne</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map((s: any, i: number) => (
                <tr key={s.id}>
                  <td className="p-3 text-muted-foreground">{i + 1}</td>
                  <td className="p-3 font-medium">{s.last_name.toUpperCase()} {s.first_name}</td>
                  {[seqA, seqB].map((q, c) => (
                  <td key={q} className="p-2">
                    <Input type="number" min="0" max="20" step="0.25" placeholder="—" aria-label={`${s.last_name} ${s.first_name} — ${seqLabel(q)}`} data-cell={`${i}-${c}`} value={values[`${s.id}|${q}`] ?? ""}
                      onChange={(e) => editGrade(s.id, q, e.target.value)}
                      onBlur={() => { void save(); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); document.querySelector<HTMLInputElement>(`[data-cell="${i + 1}-${c}"]`)?.focus(); } }} />
                  </td>))}
                  <td className="p-3 font-semibold text-primary">{avg(s.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {reports && reports.results.length > 0 && <section className="mt-8 border-t border-border pt-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif text-xl font-bold">Bulletins de la classe</h2>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={reportPeriod} onValueChange={(v) => setReportPeriod(v as Period)}><SelectTrigger aria-label="Période des bulletins" className="w-48"><SelectValue /></SelectTrigger><SelectContent>{PERIODS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent></Select>
            <Button onClick={() => { void downloadReports(); }} disabled={!profile || !reports.stats.ranked || saveStatus !== "saved"}><FileDown className="size-4" />Télécharger les bulletins</Button>
          </div>
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-3">Élève</th><th className="p-3">Moyenne /20</th><th className="p-3">Rang</th><th className="p-3">Appréciation</th></tr></thead><tbody className="divide-y divide-border">{reports.results.map((r) => <tr key={r.student.id}><td className="p-3 text-base font-bold text-primary">{r.student.last_name.toUpperCase()} {r.student.first_name}</td><td className="p-3 text-lg font-bold text-primary">{r.average ?? "—"}</td><td className="p-3">{r.rank ?? "—"}</td><td className="p-3">{acquisitionCode(r.average, klass?.section)}</td></tr>)}</tbody></table></div>
      </section>}
    </AppShell>
  );
}
