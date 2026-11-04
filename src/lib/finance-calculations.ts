export type PaperReceipt = { student_id: string; kind: string; reams: number; amount: number; unit_price: number };
export function paperBalance(required: number, price: number, receipts: PaperReceipt[]) {
  const reams = receipts.reduce((s, r) => s + Number(r.reams), 0);
  const cash = receipts.reduce((s, r) => s + Number(r.amount), 0);
  const equivalent = receipts.reduce((s, r) => s + (r.kind === "reams" ? Number(r.reams) : Number(r.amount) / Number(r.unit_price)), 0);
  const remaining = Math.max(0, Math.round((required - equivalent) * 10000) / 10000);
  return { reams, cash, remaining, remainingCash: Math.round(remaining * price), complete: remaining === 0 };
}
export function tuitionBalances(classes: { id: string; name: string; school_year: string }[], students: { id: string; class_id: string }[], fees: { class_id: string; amount: number }[], payments: { class_id: string; student_id: string; amount: number }[]) {
  return classes.map((c) => {
    const due = fees.filter((f) => f.class_id === c.id).reduce((s, f) => s + Number(f.amount), 0);
    const pupils = students.filter((s) => s.class_id === c.id);
    const remaining = pupils.reduce((sum, st) => sum + Math.max(0, due - payments.filter((p) => p.class_id === c.id && p.student_id === st.id).reduce((s, p) => s + Number(p.amount), 0)), 0);
    return { ...c, count: pupils.length, expected: due * pupils.length, remaining, configured: fees.some((f) => f.class_id === c.id) };
  });
}