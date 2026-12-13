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
  assert.deepEqual(groups.map((g) => g.subjects.length), [3, 11, 3]);
  assert.deepEqual(groups[0]?.subjects.map((s) => s.name), ["Maths", "English", "French"]);
  assert.deepEqual(groups[2]?.subjects.map((s) => s.name), ["Sport", "Manual Labour", "Conduct"]);
  assert.ok(groups[1]?.subjects.some((s) => s.name === "Home Economics"));
});

test("le classement automatique ignore les accents et les anciennes valeurs", () => {
  assert.equal(inferSubjectGroup("  Expression Écrite ", "francophone"), "literary");
  assert.equal(inferSubjectGroup("Computer Science", "anglophone"), "literary");
  assert.equal(inferSubjectGroup("EPS", "francophone"), "general");
  assert.equal(inferSubjectGroup("Mathematics", "anglophone"), "scientific");
  assert.equal(getSubjectGroup({ name: "Sport", subject_group: "literary" }), "general");
  assert.equal(inferSubjectGroup("Matière personnalisée"), "literary");
});

test("les règles francophones et anglophones ne se mélangent pas", () => {
  assert.equal(inferSubjectGroup("French", "francophone"), "literary");
  assert.equal(inferSubjectGroup("French", "anglophone"), "scientific");
  assert.equal(inferSubjectGroup("Informatique", "francophone"), "general");
  assert.equal(inferSubjectGroup("Informatique", "anglophone"), "literary");
  assert.equal(inferSubjectGroup("Home Economics", "anglophone"), "literary");
});
