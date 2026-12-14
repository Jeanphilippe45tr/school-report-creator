import { test } from "node:test";
import assert from "node:assert/strict";
import { getSubjectGroup, groupSubjects, inferSubjectGroup } from "./subject-groups";

const names = (list: string[]) => list.map((name) => ({ name }));

test("une classe francophone garde exactement ses matières, réparties en 3 groupes", () => {
  const subjects = names(["Dictée", "Étude de texte", "Mathématiques", "Anglais", "SVT/EEHB", "Informatique", "PCT", "Histoire", "ECM", "Conduite", "EPS", "TM", "Sciences"]);
  const groups = groupSubjects(subjects, "francophone");
  assert.equal(groups.reduce((n, g) => n + g.subjects.length, 0), subjects.length);
  assert.deepEqual(groups[0]?.subjects.map((s) => s.name), ["Mathématiques", "SVT/EEHB", "PCT", "Sciences"]);
  assert.deepEqual(groups[1]?.subjects.map((s) => s.name), ["Dictée", "Étude de texte", "Anglais", "Histoire", "ECM"]);
  assert.deepEqual(groups[2]?.subjects.map((s) => s.name), ["Informatique", "Conduite", "EPS", "TM"]);
});

test("une classe anglophone garde exactement ses matières, réparties en 3 groupes", () => {
  const subjects = names(["Mathematics", "English language", "French", "History", "Biology", "Computer science", "Home economics", "Sport", "Manual labour", "Conduct"]);
  const groups = groupSubjects(subjects, "anglophone");
  assert.equal(groups.reduce((n, g) => n + g.subjects.length, 0), subjects.length);
  assert.deepEqual(groups[0]?.subjects.map((s) => s.name), ["Mathematics", "English language", "French"]);
  assert.deepEqual(groups[1]?.subjects.map((s) => s.name), ["History", "Biology", "Computer science", "Home economics"]);
  assert.deepEqual(groups[2]?.subjects.map((s) => s.name), ["Sport", "Manual labour", "Conduct"]);
});

test("le classement ignore les accents et les anciennes valeurs", () => {
  assert.equal(inferSubjectGroup("  Expression Écrite ", "francophone"), "literary");
  assert.equal(getSubjectGroup({ name: "Sport", subject_group: "literary" }), "general");
  assert.equal(inferSubjectGroup("Matière personnalisée"), "literary");
});

test("les règles francophones et anglophones ne se mélangent pas", () => {
  assert.equal(inferSubjectGroup("French", "francophone"), "literary");
  assert.equal(inferSubjectGroup("French", "anglophone"), "scientific");
  assert.equal(inferSubjectGroup("Informatique", "francophone"), "general");
  assert.equal(inferSubjectGroup("Informatique", "anglophone"), "literary");
  assert.equal(inferSubjectGroup("Sciences", "anglophone"), "literary");
});
