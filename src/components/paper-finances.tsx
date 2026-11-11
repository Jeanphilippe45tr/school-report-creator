import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { db, uid, fcfa, fullName } from "@/lib/school-data";
import { RecordEditor } from "@/components/record-editor";
import { paperBalance } from "@/lib/finance-calculations";

export function PaperFinances({ classId, students, onChange }: { classId: string; students: any[]; onChange: () => void }) {
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data, isPending, isError } = useQuery({ queryKey: ["paper", classId], queryFn: async () => {
    const [requirements, receipts] = await Promise.all([db.from("paper_requirements").select("*").eq("class_id", classId).maybeSingle(), db.from("paper_contributions").select("*").eq("class_id", classId).order("created_at", { ascending: false })]);
    if (requirements.error) throw requirements.error;
    if (receipts.error) throw receipts.error;
    return { requirement: requirements.data, receipts: receipts.data ?? [] };
  } });
  async function configure() {
    if (!Number.isInteger(Number(quantity)) || Number(quantity) <= 0 || !Number.isFinite(Number(price)) || Number(price) <= 0) return toast.error("Indiquez un nombre entier de rames et un prix supérieur à zéro.");
    setBusy(true);
    try {
      const { error } = await db.from("paper_requirements").upsert({ owner_id: await uid(), class_id: classId, required_reams: Number(quantity), unit_price: Number(price) }, { onConflict: "class_id" });
      if (error) throw error;
      setQuantity(""); setPrice(""); onChange(); toast.success("Contribution papier définie");
    } catch { toast.error("Impossible d’enregistrer la contribution papier."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!confirm("Supprimer cette contribution papier ?")) return;
    const { error } = await db.from("paper_contributions").delete().eq("id", id);
    if (error) return toast.error(error.message);
    onChange();
  }
  if (isPending) return <p>Chargement…</p>;
  if (isError) return <p role="alert" className="text-destructive">Impossible de charger les contributions papier.</p>;
  const req = data?.requirement;
  const receipts = data?.receipts ?? [];
  const rows = students.map((s) => ({ student: s, ...paperBalance(req?.required_reams ?? 0, Number(req?.unit_price ?? 0), receipts.filter((r: any) => r.student_id === s.id)) }));
  return <div className="space-y-6">
    <section className="border-b border-border pb-5">
      <h2 className="font-serif text-xl font-bold mb-4">Contribution papier de la classe</h2>
      {req && <p className="text-sm mb-4">{req.required_reams} rame(s) par élève · {fcfa(req.unit_price)} par rame · Équivalent par élève : {fcfa(req.required_reams * req.unit_price)}</p>}
      {req && <Button className="mb-3" variant="outline" onClick={async () => {
        if (!confirm("Supprimer la demande de papier de cette classe ? Les contributions reçues seront conservées.")) return;
        const { error } = await db.from("paper_requirements").delete().eq("id", req.id);
        if (error) return toast.error(error.message); onChange();
      }}><Trash2 className="size-4" />Supprimer la demande</Button>}
      <div className="grid gap-3 sm:grid-cols-3 items-end">
        <div><Label htmlFor="paper-quantity">Rames demandées par élève</Label><Input id="paper-quantity" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
        <div><Label htmlFor="paper-price">Prix d’une rame (FCFA)</Label><Input id="paper-price" type="number" min="1" value={price} onChange={(e) => setPrice(e.target.value)} /></div>
        <Button disabled={busy} onClick={configure}>{req ? "Modifier la contribution" : "Définir la contribution"}</Button>
      </div>
    </section>
    {req && <>
      <div className="grid gap-4 sm:grid-cols-3">
        <PaperStat label="Argent du papier · classe" value={fcfa(receipts.reduce((s: number, r: any) => s + Number(r.amount), 0))} />
        <PaperStat label="Rames reçues · classe" value={String(receipts.reduce((s: number, r: any) => s + Number(r.reams), 0))} />
        <PaperStat label="Élèves non à jour" value={String(rows.filter((r) => !r.complete).length)} />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyMissing} onChange={(e) => setOnlyMissing(e.target.checked)} />Uniquement les élèves non à jour</label>
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted/50 text-left"><tr><th className="p-3">Élève</th><th className="p-3">Rames remises</th><th className="p-3">Argent versé</th><th className="p-3">Reste</th><th className="p-3">Statut</th><th className="p-3">Contribution</th></tr></thead><tbody className="divide-y divide-border">
        {rows.filter((r) => !onlyMissing || !r.complete).map((r) => <tr key={r.student.id}><td className="p-3 font-medium">{fullName(r.student)}</td><td className="p-3">{r.reams}</td><td className="p-3">{fcfa(r.cash)}</td><td className="p-3 whitespace-nowrap">{r.remaining} rame(s)<br /><span className="text-muted-foreground">{fcfa(r.remainingCash)}</span></td><td className="p-3"><span className={r.complete ? "text-primary" : "text-destructive"}>{r.complete ? "À jour" : r.cash === 0 && r.reams === 0 ? "Non fourni" : "Partiel"}</span></td><td className="p-2"><PaperReceiptForm student={r.student} classId={classId} price={Number(req.unit_price)} onChange={onChange} /></td></tr>)}
      </tbody></table>{!students.length && <p className="py-4 text-muted-foreground">Aucun élève dans cette classe.</p>}</div>
    </>}
      {receipts.length > 0 && <section className="border-t border-border pt-5"><h3 className="font-serif text-lg font-bold mb-3">Historique du papier</h3><div className="overflow-x-auto"><table className="w-full text-sm"><tbody className="divide-y divide-border">{receipts.map((r: any) => <tr key={r.id}><td className="p-3">{r.received_on}</td><td className="p-3">{fullName(students.find((s) => s.id === r.student_id))}</td><td className="p-3">{r.kind === "cash" ? fcfa(r.amount) : `${r.reams} rame(s)`}</td><td className="p-3 text-right whitespace-nowrap"><RecordEditor table="paper_contributions" record={r} title="Modifier la contribution papier" fields={[{ key: r.kind === "cash" ? "amount" : "reams", label: r.kind === "cash" ? "Montant (FCFA)" : "Rames remises", type: "number", min: 1, required: true, step: r.kind === "cash" ? "any" : "1" }, { key: "received_on", label: "Date", type: "date", required: true }]} onSaved={onChange} /><Button size="icon" variant="ghost" aria-label="Supprimer la contribution" onClick={() => remove(r.id)}><Trash2 className="size-4" /></Button></td></tr>)}</tbody></table></div></section>}
  </div>;
}
function PaperStat({ label, value }: { label: string; value: string }) { return <div className="border border-border rounded-lg p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-serif font-bold mt-2">{value}</p></div>; }
function PaperReceiptForm({ student, classId, price, onChange }: any) {
  const [kind, setKind] = useState("reams"); const [value, setValue] = useState(""); const [busy, setBusy] = useState(false);
  async function add() {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0 || (kind === "reams" && !Number.isInteger(n))) return toast.error("Indiquez une contribution valide.");
    setBusy(true);
    try {
      const { error } = await db.from("paper_contributions").insert({ owner_id: await uid(), student_id: student.id, class_id: classId, kind, reams: kind === "reams" ? n : 0, amount: kind === "cash" ? n : 0, unit_price: price });
      if (error) throw error;
      setValue(""); onChange(); toast.success("Contribution papier enregistrée");
    } catch { toast.error("Impossible d’enregistrer la contribution."); }
    finally { setBusy(false); }
  }
  return <div className="flex items-center gap-2 min-w-80"><Select value={kind} onValueChange={(v) => { setKind(v); setValue(""); }}><SelectTrigger aria-label={`Type de contribution de ${fullName(student)}`} className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="reams">Rames</SelectItem><SelectItem value="cash">Argent</SelectItem></SelectContent></Select><Input aria-label={`Contribution de ${fullName(student)}`} type="number" min="1" step={kind === "reams" ? "1" : "any"} className="w-28" placeholder={kind === "reams" ? "Quantité" : "FCFA"} value={value} onChange={(e) => setValue(e.target.value)} /><Button size="sm" variant="outline" onClick={add} disabled={busy}>Enregistrer</Button></div>;
}