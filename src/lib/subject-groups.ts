import type { SchoolSection } from "./school-presentation";

export type SubjectGroup = "scientific" | "literary" | "general";
export type SubjectWithGroup = { name: string; subject_group?: string | null };

export const SUBJECT_GROUPS: { value: SubjectGroup; labels: Record<SchoolSection, string> }[] = [
  { value: "scientific", labels: { francophone: "Groupe 1 · Matières scientifiques", anglophone: "Group 1 · Scientific subjects" } },
  { value: "literary", labels: { francophone: "Groupe 2 · Matières littéraires", anglophone: "Group 2 · Literary subjects" } },
  { value: "general", labels: { francophone: "Groupe 3 · Formation générale", anglophone: "Group 3 · General education" } },
];

export const DEFAULT_SUBJECTS: Record<SchoolSection, { name: string; group: SubjectGroup }[]> = {
  francophone: [
    { name: "Mathématiques", group: "scientific" }, { name: "Sciences", group: "scientific" },
    { name: "SVT", group: "scientific" }, { name: "PCT", group: "scientific" },
    { name: "ECM", group: "literary" }, { name: "Histoire", group: "literary" },
    { name: "Géographie", group: "literary" }, { name: "Philosophie", group: "literary" },
    { name: "Littérature", group: "literary" }, { name: "Langue", group: "literary" },
    { name: "Étude de texte", group: "literary" }, { name: "Dictée", group: "literary" },
    { name: "Expression écrite", group: "literary" }, { name: "Expression orale", group: "literary" },
    { name: "Conduite", group: "general" }, { name: "TM", group: "general" },
    { name: "Sport", group: "general" }, { name: "Informatique", group: "general" },
  ],
  anglophone: [
    { name: "Maths", group: "scientific" }, { name: "English", group: "scientific" }, { name: "French", group: "scientific" },
    { name: "Physics", group: "literary" }, { name: "Biology", group: "literary" },
    { name: "Chemistry", group: "literary" }, { name: "Computer Science", group: "literary" },
    { name: "Literature", group: "literary" }, { name: "Geography", group: "literary" },
    { name: "History", group: "literary" }, { name: "Citizenship", group: "literary" },
    { name: "Commerce", group: "literary" }, { name: "Economics", group: "literary" },
    { name: "Home Economics", group: "literary" }, { name: "Sport", group: "general" },
    { name: "Manual Labour", group: "general" }, { name: "Conduct", group: "general" },
  ],
};

const ALIASES: Record<SchoolSection, Partial<Record<SubjectGroup, string[]>>> = {
  francophone: {
    scientific: ["maths", "sciences physiques", "sciences de la vie et de la terre", "physique chimie"],
    literary: ["histoire geographie", "etude du texte"],
    general: ["travail manuel", "education physique et sportive", "eps"],
  },
  anglophone: {
    scientific: ["mathematics"],
    literary: ["computer", "citizenship education"],
    general: ["physical education", "manual work", "manual labor"],
  },
};

export function normalizeSubjectName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function inferSubjectGroup(name: string, section: SchoolSection = "francophone"): SubjectGroup {
  const normalized = normalizeSubjectName(name);
  for (const group of SUBJECT_GROUPS) {
    const names = DEFAULT_SUBJECTS[section].filter((s) => s.group === group.value).map((s) => normalizeSubjectName(s.name));
    const aliases = (ALIASES[section][group.value] ?? []).map(normalizeSubjectName);
    if ([...names, ...aliases].includes(normalized)) return group.value;
  }
  // Toute matière hors des groupes 1 et 3 appartient au groupe 2.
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
