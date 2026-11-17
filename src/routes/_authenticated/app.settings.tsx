import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, Loader2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DEFAULT_SCHOOL_NAME } from "@/lib/school-presentation";
import { TemplateScanCard } from "@/components/template-scan-card";

export const Route = createFileRoute("/_authenticated/app/settings")({
  head: () => ({ meta: [{"title": "Établissement — CampusManager"}, {"name": "description", "content": "Identité, logo et personnalisation des bulletins de votre établissement."}, {"property": "og:title", "content": "Établissement — CampusManager"}, {"property": "og:description", "content": "Identité, logo et personnalisation des bulletins de votre établissement."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}] }),
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Veuillez vous reconnecter.");
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (error) throw error;
      return data ?? { id: user.id, school_name: DEFAULT_SCHOOL_NAME };
    },
  });

  const [form, setForm] = useState<any>({});
  useEffect(() => { if (profile) setForm({ ...profile, school_name: profile.school_name ?? DEFAULT_SCHOOL_NAME }); }, [profile]);

  const save = useMutation({
    mutationFn: async () => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) throw new Error("Veuillez vous reconnecter.");
      const { error } = await supabase.from("profiles").upsert({ ...form, id: user.id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Informations enregistrées"); qc.invalidateQueries({ queryKey: ["profile"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((p: any) => ({ ...p, [k]: e.target.value }));

  return (
    <AppShell
      title="Établissement"
      action={<Button onClick={() => save.mutate()} disabled={save.isPending}>
        {save.isPending ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Save className="h-4 w-4 mr-1.5" />}
        Enregistrer
      </Button>}
    >
      <div className="max-w-2xl space-y-6">
        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="font-serif text-lg font-bold mb-4">Identité</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><Label>Prénom</Label><Input value={form.first_name ?? ""} onChange={set("first_name")} /></div>
            <div><Label>Nom</Label><Input value={form.last_name ?? ""} onChange={set("last_name")} /></div>
            <div className="sm:col-span-2"><Label>Fonction</Label><Input value={form.role_at_school ?? ""} onChange={set("role_at_school")} placeholder="Enseignant, Directeur…" /></div>
            <div className="sm:col-span-2"><Label>Téléphone</Label><Input value={form.phone ?? ""} onChange={set("phone")} /></div>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="font-serif text-lg font-bold mb-4">Établissement</h2>
          <p className="text-sm text-muted-foreground mb-4">Ces informations apparaissent en en-tête des bulletins PDF.</p>
          <div className="mb-5 flex flex-wrap items-center gap-4">
            {form.school_logo ? <img src={form.school_logo} alt="Logo de l’établissement" className="size-24 object-contain border border-border rounded-md bg-background" /> : <div className="size-24 border border-dashed border-border rounded-md grid place-items-center text-xs text-muted-foreground">Logo</div>}
            <div><Label htmlFor="school-logo">Logo de l’établissement (PNG / JPG)</Label><Input id="school-logo" type="file" accept="image/png,image/jpeg" onChange={async e => {
              const file = e.target.files?.[0]; if (!file) return;
              if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 5 * 1024 * 1024) { toast.error("Choisissez une image PNG ou JPG de moins de 5 Mo."); return; }
              try {
                const image = await createImageBitmap(file); const canvas = document.createElement("canvas");
                const scale = Math.min(1, 512 / Math.max(image.width, image.height)); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
                const ctx = canvas.getContext("2d"); if (!ctx) throw new Error(); ctx.drawImage(image, 0, 0, canvas.width, canvas.height); image.close();
                setForm((p: any) => ({ ...p, school_logo: canvas.toDataURL("image/png") }));
              } catch { toast.error("Impossible de lire cette image."); }
            }} /></div>
            {form.school_logo && <Button variant="ghost" size="icon" aria-label="Retirer le logo" title="Retirer le logo" onClick={() => setForm((p: any) => ({ ...p, school_logo: null }))}><Trash2 className="size-4" /></Button>}
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><Label htmlFor="school-name">Nom de l'établissement</Label><Input id="school-name" value={form.school_name ?? ""} onChange={set("school_name")} /></div>
            <div className="sm:col-span-2"><Label>Adresse</Label><Input value={form.school_address ?? ""} onChange={set("school_address")} /></div>
            <div><Label>Ville</Label><Input value={form.city ?? ""} onChange={set("city")} /></div>
            <div><Label>Pays</Label><Input value={form.country ?? ""} onChange={set("country")} /></div>
          </div>
        </section>

        <TemplateScanCard profile={profile} />
      </div>
    </AppShell>
  );
}