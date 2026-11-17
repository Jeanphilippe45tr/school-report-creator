import { useState } from "react";
import { Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { db } from "@/lib/school-data";

export type EditField = { key: string; label: string; type?: string; required?: boolean; min?: number; max?: number; step?: string; options?: { value: string; label: string }[] };
export function RecordEditor({ table, record, title, fields, onSaved }: { table: string; record: any; title: string; fields: EditField[]; onSaved: () => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const updates = Object.fromEntries(fields.map(f => [f.key, values[f.key] === "" ? null : f.type === "number" ? Number(values[f.key]) : values[f.key]?.trim()]));
      if (table === "timetable_slots" && String(updates.end_time) <= String(updates.start_time)) throw new Error("L’heure de fin doit être après le début.");
      const { error } = await db.from(table).update(updates).eq("id", record.id);
      if (error) throw error;
      setOpen(false); onSaved(); toast.success("Modifications enregistrées");
    } catch (e: any) { toast.error(e.message || "Impossible d’enregistrer."); }
    finally { setBusy(false); }
  }
  return <>
    <Button size="icon" variant="ghost" aria-label={title} title={title} onClick={() => { setValues(Object.fromEntries(fields.map(f => [f.key, String(record[f.key] ?? "")]))); setOpen(true); }}><Pencil className="size-4" /></Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">{fields.map(f => <div key={f.key}>
        <Label htmlFor={`edit-${record.id}-${f.key}`}>{f.label}</Label>
        {f.options ? <Select value={values[f.key] || "__empty"} onValueChange={v => setValues(p => ({ ...p, [f.key]: v === "__empty" ? "" : v }))}><SelectTrigger id={`edit-${record.id}-${f.key}`}><SelectValue /></SelectTrigger><SelectContent>{!f.required && <SelectItem value="__empty">—</SelectItem>}{f.options.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select> : <Input id={`edit-${record.id}-${f.key}`} type={f.type || "text"} required={f.required} min={f.min} max={f.max} step={f.step} value={values[f.key] ?? ""} onChange={e => setValues(p => ({ ...p, [f.key]: e.target.value }))} />}
      </div>)}<div className="sm:col-span-2 flex justify-end"><Button disabled={busy} type="submit"><Save className="size-4" />Enregistrer</Button></div></form>
    </DialogContent></Dialog>
  </>;
}