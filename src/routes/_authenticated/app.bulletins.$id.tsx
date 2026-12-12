import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { mention, appreciationFor } from "@/lib/grading";
import { generateBulletinPdf } from "@/lib/pdf-bulletin";
import { RecordEditor } from "@/components/record-editor";
import { DEFAULT_SCHOOL_NAME, acquisitionCode } from "@/lib/school-presentation";
import { computeAverage } from "@/lib/grading";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/app/bulletins/$id")({
  head: () => ({ meta: [{"title": "Consulter un bulletin — CampusManager"}, {"name": "description", "content": "Consultez, corrigez et téléchargez le bulletin de votre élève."}, {"property": "og:title", "content": "Consulter un bulletin — CampusManager"}, {"property": "og:description", "content": "Consultez, corrigez et téléchargez le bulletin de votre élève."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  component: BulletinView,
});

function BulletinView() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  async function refresh() {
    const { data: rows, error } = await supabase.from("grades").select("score, coefficient").eq("report_card_id", id);
    if (error) { toast.error(error.message); return; }
    const { error: updateError } = await supabase.from("report_cards").update({ general_average: computeAverage(rows ?? []) }).eq("id", id);
    if (updateError) toast.error(updateError.message);
    await qc.invalidateQueries();
  }

  const { data } = useQuery({
    queryKey: ["bulletin", id],
    queryFn: async () => {
      const { data: rc, error } = await supabase.from("report_cards")
        .select("*, students(*), classes(*)").eq("id", id).single();
      if (error) throw error;
      const { data: grades } = await supabase.from("grades")
        .select("*, subjects(name, coefficient, subject_group)")
        .eq("report_card_id", id);
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Veuillez vous reconnecter.");
      const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { rc, grades: grades ?? [], profile };
    },
  });

  async function handleDelete() {
    if (!confirm("Supprimer ce bulletin ?")) return;
    const { error } = await supabase.from("report_cards").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Bulletin supprimé");
    navigate({ to: "/app/bulletins" });
  }

  function handlePdf() {
    if (!data) return;
    generateBulletinPdf({
      profile: data.profile ?? {},
      student: data.rc.students,
      klass: data.rc.classes,
      reportCard: data.rc,
      grades: data.grades.map((g: any) => ({
        subject: g.subjects?.name ?? "—",
        subjectGroup: g.subjects?.subject_group,
        coefficient: Number(g.coefficient || g.subjects?.coefficient || 1),
        score: g.score,
        appreciation: acquisitionCode(g.score, data.rc.classes.section),
      })),
    });
  }

  if (!data) return <AppShell title="Bulletin"><div className="text-muted-foreground">Chargement…</div></AppShell>;

  const { rc, grades, profile } = data;
  const totalCoef = grades.filter((g: any) => g.score != null).reduce((s: number, g: any) => s + Number(g.coefficient), 0);

  return (
    <AppShell
      title="Bulletin"
      action={
        <div className="flex gap-2">
          {data && <RecordEditor table="report_cards" record={data.rc} title="Modifier le bulletin" fields={[{ key: "term", label: "Période", required: true }, { key: "school_year", label: "Année scolaire", required: true }, { key: "rank", label: "Rang", type: "number", min: 1 }, { key: "class_size", label: "Effectif", type: "number", min: 1 }, { key: "head_teacher_note", label: "Professeur principal" }, { key: "principal_note", label: "Chef d’établissement" }]} onSaved={() => { void qc.invalidateQueries(); }} />}
          <Button variant="outline" onClick={handleDelete}><Trash2 className="h-4 w-4" /></Button>
          <Button onClick={handlePdf}><Download className="h-4 w-4 mr-1.5" />Télécharger PDF</Button>
        </div>
      }
    >
      <Link to="/app/bulletins" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="h-4 w-4 mr-1" /> Tous les bulletins
      </Link>

      {/* On-screen preview, styled like the PDF */}
      <div className="max-w-4xl mx-auto bg-background border border-border rounded-xl shadow-[var(--shadow-elevated)] overflow-hidden">
        <div className="bg-primary text-primary-foreground p-6 text-center">
          {profile?.school_logo && <img src={profile.school_logo} alt="Logo de l’établissement" className="mx-auto mb-4 size-24 object-contain bg-background rounded-md" />}
          <h2 className="font-serif text-3xl font-bold break-words">{(profile?.school_name ?? DEFAULT_SCHOOL_NAME).split("/").map((n, i) => <span key={i} className="block">{n}</span>)}</h2>
          <p className="text-sm mt-2">{[profile?.school_address, profile?.city].filter(Boolean).join(" · ")}</p>
          <h3 className="font-serif text-2xl font-bold mt-4">BULLETIN DE NOTES / REPORT CARD</h3>
          <p className="mt-2">{rc.term} · Année {rc.school_year}</p>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid sm:grid-cols-2 gap-4 bg-secondary rounded-lg p-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Élève</div>
              <div className="font-semibold text-lg">{rc.students.last_name.toUpperCase()} {rc.students.first_name}</div>
              <div className="text-sm font-semibold text-foreground">
                {rc.students.matricule && `Matricule: ${rc.students.matricule}`}
                {rc.students.gender && ` · Sexe: ${rc.students.gender}`}
              </div>
              {rc.students.birth_date && <div className="text-sm font-semibold text-foreground">Né(e) le {rc.students.birth_date}{rc.students.birth_place ? ` à ${rc.students.birth_place}` : ""}</div>}
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Classe</div>
              <div className="font-semibold text-lg">{rc.classes.name}</div>
              {rc.classes.level && <div className="text-sm text-muted-foreground">{rc.classes.level}</div>}
            </div>
          </div>

          <table className="w-full text-sm">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                <th className="text-left p-2.5 font-medium">Matière</th>
                <th className="p-2.5 font-medium w-16">Coef.</th>
                <th className="p-2.5 font-medium w-20">Note /20</th>
                <th className="p-2.5 font-medium w-20">Total</th>
                <th className="text-left p-2.5 font-medium">Appréciation</th><th className="p-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {grades.map((g: any) => (
                <tr key={g.id}>
                  <td className="p-2.5 font-medium">{g.subjects?.name}</td>
                  <td className="p-2.5 text-center">{g.coefficient}</td>
                  <td className="p-2.5 text-center font-mono">{g.score != null ? g.score.toFixed(2) : "—"}</td>
                  <td className="p-2.5 text-center font-mono">{g.score != null ? (g.score * Number(g.coefficient)).toFixed(2) : "—"}</td>
                  <td className="p-2.5 text-muted-foreground">{acquisitionCode(g.score, rc.classes.section)}</td><td className="p-2.5"><RecordEditor table="grades" record={g} title={`Modifier la note de ${g.subjects?.name}`} fields={[{ key: "score", label: "Note /20", type: "number", min: 0, max: 20, step: "0.25" }, { key: "coefficient", label: "Coefficient", type: "number", min: 0.5, required: true, step: "0.5" }]} onSaved={() => { void refresh(); }} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-accent/30">
              <tr className="font-bold">
                <td className="p-2.5">TOTAL</td>
                <td className="p-2.5 text-center">{totalCoef}</td>
                <td colSpan={2} className="p-2.5 text-center">Moyenne</td>
                <td className="p-2.5 font-serif">{rc.general_average != null ? `${rc.general_average} / 20` : "—"}</td>
              </tr>
            </tfoot>
          </table>

          <div className="grid grid-cols-3 gap-4">
            <Summary label="Moyenne" value={rc.general_average != null ? `${rc.general_average}/20` : "—"} big />
            <Summary label="Mention" value={acquisitionCode(rc.general_average, rc.classes.section)} />
            <Summary label="Rang" value={rc.rank ? `${rc.rank}${rc.class_size ? ` / ${rc.class_size}` : ""}` : "—"} />
          </div>

          <Block title="Appréciation générale" content={acquisitionCode(rc.general_average, rc.classes.section)} />
          {rc.head_teacher_note && <Block title="Professeur principal" content={rc.head_teacher_note} />}
          {rc.principal_note && <Block title="Chef d'établissement" content={rc.principal_note} />}
        </div>
      </div>
    </AppShell>
  );
}

function Summary({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`mt-1 font-serif font-bold ${big ? "text-2xl text-primary" : "text-lg"}`}>{value}</div>
    </div>
  );
}
function Block({ title, content }: { title: string; content: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold">{title}</div>
      <p className="mt-1 text-sm whitespace-pre-wrap">{content}</p>
    </div>
  );
}