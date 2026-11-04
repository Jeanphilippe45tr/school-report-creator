import { test } from "node:test";
import assert from "node:assert/strict";
import { paperBalance, tuitionBalances } from "./finance-calculations";
test("papier : cumul des rames et de leur équivalent payé", () => {
  assert.deepEqual(paperBalance(2, 5000, [
    { student_id: "a", kind: "reams", reams: 1, amount: 0, unit_price: 5000 },
    { student_id: "a", kind: "cash", reams: 0, amount: 2500, unit_price: 5000 },
  ]), { reams: 1, cash: 2500, remaining: 0.5, remainingCash: 2500, complete: false });
});
test("papier : élève sans contribution identifié", () => {
  assert.equal(paperBalance(1, 5000, []).complete, false);
  assert.equal(paperBalance(1, 5000, []).remaining, 1);
});
test("papier : paiement intégral équivaut à une remise, sans compter de rames physiques", () => {
  const r = paperBalance(1, 5000, [{ student_id: "a", kind: "cash", reams: 0, amount: 5000, unit_price: 5000 }]);
  assert.equal(r.complete, true); assert.equal(r.reams, 0); assert.equal(r.cash, 5000);
});
test("scolarité : les restes de classe et d'école cumulent les dettes individuelles", () => {
  const r = tuitionBalances([{ id: "c1", name: "A", school_year: "2026" }, { id: "c2", name: "B", school_year: "2026" }], [{ id: "a", class_id: "c1" }, { id: "b", class_id: "c1" }, { id: "c", class_id: "c2" }], [{ class_id: "c1", amount: 10000 }, { class_id: "c2", amount: 20000 }], [{ class_id: "c1", student_id: "a", amount: 15000 }, { class_id: "c2", student_id: "c", amount: 5000 }]);
  assert.equal(r[0].remaining, 10000); assert.equal(r[1].remaining, 15000);
  assert.equal(r.reduce((s, c) => s + c.remaining, 0), 25000);
});