import type { SchoolSection } from "./school-presentation";

export type SubjectGroup = "scientific" | "literary" | "general";
export type SubjectWithGroup = { name: string; subject_group?: string | null };

export const SUBJECT_GROUPS: { value: SubjectGroup; labels: Record<SchoolSection, string> }[] = [
  { value: "scientific", labels: { francophone: "Groupe 1 · Matières scientifiques", anglophone: "Group 1 · Scientific subjects" } },
  { value: "literary", labels: { francophone: "Groupe 2 · Matières littéraires", anglophone: "Group 2 · Literary subjects" } },
  { value: "general", labels: { francophone: "Groupe 3 · Formation générale", anglophone: "Group 3 · General education" } },
];

// Mots-clés propres à chaque section : les règles francophones et anglophones ne se mélangent jamais.
// Toute matière qui ne correspond ni au groupe 1 ni au groupe 3 va dans le groupe 2.
const KEYWORDS: Record<SchoolSection, { scientific: string[]; general: string[] }> = {
  francophone: {
    scientific: ["mathematiques", "mathematique", "maths", "math", "svt", "sciences", "science", "pct"],
    general: ["eps", "conduite", "tm", "informatique", "sport", "travail manuel", "education physique"],
  },
  anglophone: {
    scientific: ["maths", "math", "mathematics", "english", "french"],
    general: ["sport", "sports", "conduct", "manual labour", "manual labor", "manual work", "physical education"],
  },
};

export function normalizeSubjectName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// « English language », « SVT/EEHB » ou « Manual labour » commencent par un mot-clé reconnu.
function matches(normalized: string, keywords: string[]) {
  return keywords.some((k) => normalized === k || normalized.startsWith(`${k} `));
}

export function inferSubjectGroup(name: string, section: SchoolSection = "francophone"): SubjectGroup {
  const normalized = normalizeSubjectName(name);
  const rules = KEYWORDS[section];
  if (matches(normalized, rules.scientific)) return "scientific";
  if (matches(normalized, rules.general)) return "general";
  return "literary";
}

export function getSubjectGroup(subject: SubjectWithGroup, section: SchoolSection = "francophone"): SubjectGroup {
  // Le nom et la section priment toujours sur une ancienne valeur enregistrée.
  return inferSubjectGroup(subject.name, section);
}

export function subjectGroupLabel(group: SubjectGroup, section: SchoolSection = "francophone") {
  return SUBJECT_GROUPS.find((g) => g.value === group)?.labels[section] ?? group;
}

export function groupSubjects<T extends SubjectWithGroup>(subjects: T[], section: SchoolSection = "francophone") {
  return SUBJECT_GROUPS.map((group) => ({
    ...group,
    label: group.labels[section],
    subjects: subjects.filter((subject) => getSubjectGroup(subject, section) === group.value),
  }));
}
