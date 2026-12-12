import type { EditField } from "@/components/record-editor";
export const classFields: EditField[] = [
  { key: "name", label: "Nom de la classe", required: true }, { key: "level", label: "Niveau" }, { key: "school_year", label: "Année scolaire", required: true },
  { key: "section", label: "Section", required: true, options: [{ value: "francophone", label: "Francophone" }, { value: "anglophone", label: "Anglophone" }] },
];
export const studentFields: EditField[] = [
  { key: "first_name", label: "Prénom", required: true }, { key: "last_name", label: "Nom", required: true }, { key: "matricule", label: "Matricule" },
  { key: "birth_date", label: "Date de naissance", type: "date" }, { key: "birth_place", label: "Lieu de naissance" },
  { key: "gender", label: "Sexe", options: [{ value: "M", label: "Masculin" }, { value: "F", label: "Féminin" }] },
  { key: "parent_name", label: "Parent / tuteur" }, { key: "parent_phone", label: "Téléphone parent" },
];
export const subjectFields: EditField[] = [
  { key: "name", label: "Matière", required: true },
  { key: "coefficient", label: "Coefficient", required: true, type: "number", min: 0.5, step: "0.5" },
  { key: "subject_group", label: "Groupe", required: true, options: [
    { value: "scientific", label: "Groupe 1 · Matières scientifiques" },
    { value: "literary", label: "Groupe 2 · Matières littéraires" },
    { value: "general", label: "Groupe 3 · Formation générale" },
  ] },
];