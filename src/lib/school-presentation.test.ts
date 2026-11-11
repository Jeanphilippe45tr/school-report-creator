import { test } from "node:test";
import assert from "node:assert/strict";
import { acquisitionCode, studentAge, ageOrdered } from "./school-presentation";
test("francophone : 0–9 NA, 10–13 EA, 14–20 A", () => {
  assert.deepEqual([0, 9, 9.75, 10, 13, 13.75, 14, 20].map(n => acquisitionCode(n, "francophone")), ["NA", "NA", "NA", "EA", "EA", "EA", "A", "A"]);
});
test("anglophone : 0–9 NA, 10–13 BA, 14–20 A", () => {
  assert.deepEqual([0, 9, 9.75, 10, 13, 13.75, 14, 20].map(n => acquisitionCode(n, "anglophone")), ["NA", "NA", "NA", "BA", "BA", "BA", "A", "A"]);
});
test("une note supprimée n’a pas d’appréciation", () => { assert.equal(acquisitionCode(null), "—"); });
test("âge : anniversaire atteint ou non", () => {
  const today = new Date(2026, 10, 11);
  assert.equal(studentAge("2012-11-11", today), 14);
  assert.equal(studentAge("2012-11-12", today), 13);
  assert.equal(studentAge(null, today), null);
});
test("liste par âge : dates absentes en dernier", () => {
  const today = new Date(2026, 10, 11);
  const rows = [{ last_name: "Inconnu", birth_date: null }, { last_name: "Grand", birth_date: "2010-01-01" }, { last_name: "Petit", birth_date: "2014-01-01" }];
  assert.deepEqual(ageOrdered(rows, "asc", today).map(s => s.last_name), ["Petit", "Grand", "Inconnu"]);
});