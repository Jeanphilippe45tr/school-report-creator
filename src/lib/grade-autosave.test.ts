import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { GradeAutosave, parseGrade, type GradeRow } from "./grade-autosave";
import { computeResults, termSeqs } from "./sequences";

const row: GradeRow = { owner_id: "owner", class_id: "class", student_id: "student", subject_id: "subject", school_year: "2026-2027", sequence: 1, score: 12 };
describe("notes enregistrées automatiquement", () => {
  test("sauvegarde sans clic après la saisie", async () => {
    const writes: GradeRow[][] = [];
    const queue = new GradeAutosave(async (rows) => { writes.push(rows); }, () => {}, 5);
    queue.enqueue(row);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.deepEqual(writes, [[row]]);
    assert.equal(queue.hasPending, false);
  });
  test("conserve la dernière modification pendant une sauvegarde", async () => {
    const writes: number[] = [];
    let finish: (() => void) | undefined;
    const queue = new GradeAutosave(async (rows) => {
      writes.push(Number(rows[0].score));
      if (writes.length === 1) await new Promise<void>((resolve) => { finish = resolve; });
    }, () => {}, 10000);
    queue.enqueue(row);
    const saving = queue.flush();
    queue.enqueue({ ...row, score: 18 });
    finish?.();
    await saving;
    assert.deepEqual(writes, [12, 18]);
    assert.equal(queue.hasPending, false);
  });
  test("conserve les notes en cas d'échec et permet de réessayer", async () => {
    let fail = true;
    const writes: GradeRow[][] = [];
    const queue = new GradeAutosave(async (rows) => { if (fail) throw new Error("offline"); writes.push(rows); }, () => {});
    queue.enqueue(row);
    await assert.rejects(queue.flush(), /offline/);
    assert.equal(queue.hasPending, true);
    fail = false;
    await queue.flush();
    assert.deepEqual(writes, [[row]]);
  });
  test("accepte les notes de 0 à 20 et l'effacement", () => {
    assert.equal(parseGrade("0"), 0);
    assert.equal(parseGrade("20"), 20);
    assert.equal(parseGrade(""), null);
    assert.throws(() => parseGrade("20.1"));
    assert.throws(() => parseGrade("-1"));
  });
});
describe("bulletins calculés à partir des séquences", () => {
  const students = [{ id: "student", first_name: "Élève", last_name: "Test" }];
  const subjects = [{ id: "subject", name: "Mathématiques", coefficient: 2 }];
  const grades = [10, 14, 12, 16, 14, 18].map((score, index) => ({ student_id: "student", subject_id: "subject", sequence: index + 1, score }));
  for (const term of [1, 2, 3] as const) test(`trimestre ${term} : deux séquences enregistrées`, () => {
    assert.deepEqual(termSeqs(term), [term * 2 - 1, term * 2]);
    const result = computeResults(`T${term}`, students, subjects, grades).results[0];
    assert.deepEqual(result.lines[0].cols, [10 + (term - 1) * 2, 14 + (term - 1) * 2]);
    assert.equal(result.average, 10 + term * 2);
  });
  test("annuel : réutilise les six séquences sans ressaisie", () => {
    const result = computeResults("ANNUEL", students, subjects, grades).results[0];
    assert.deepEqual(result.termAverages, [12, 14, 16]);
    assert.equal(result.average, 14);
  });
});