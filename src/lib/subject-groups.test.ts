import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SUBJECTS, getSubjectGroup, groupSubjects, inferSubjectGroup } from "./subject-groups";

test("les listes francophones respectent les trois groupes demandés", () => {
  const groups = groupSubjects(DEFAULT_SUBJECTS.francophone, "francophone");
  assert.deepEqual(groups.map((g) => g.subjects.length), [4, 10, 4]);
  assert.deepEqual(groups[0]?.subjects.map((s) => s.name), ["Mathématiques", "Sciences", "SVT", "PCT"]);
  assert.deepEqual(groups[2]?.subjects.map((s) => s.name), ["Conduite", "TM", "Sport", "Informatique"]);
});

test("les listes anglophones respectent les trois groupes demandés", () => {
  const groups = groupSubjects(DEFAULT_SUBJECTS.anglophone, "anglophone");
  assert.deepEqual(groups.map((g) => g.subjects.length), [3, 10, 4]);
  assert.deepEqual(groups[0]?.subjects.map((s) => s.name), ["Maths", "English", "French"]);
  assert.deepEqual(groups[2]?.subjects.map((s) => s.name), ["Home Economics", "Sport", "Manual Labour", "Conduct"]);
});

test("le classement ignore les accents et respecte un groupe choisi manuellement", () => {
  assert.equal(inferSubjectGroup("  Expression Écrite ", "francophone"), "literary");
  assert.equal(inferSubjectGroup("Computer Science", "anglophone"), "literary");
  assert.equal(getSubjectGroup({ name: "Sport", subject_group: "literary" }), "literary");
  assert.equal(inferSubjectGroup("Matière personnalisée"), "general");
});
