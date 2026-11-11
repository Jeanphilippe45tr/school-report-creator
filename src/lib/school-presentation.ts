export const DEFAULT_SCHOOL_NAME = "COLLÈGE BILINGUE ONASI/ONASI BILINGUAL COLLEGE";
export type SchoolSection = "francophone" | "anglophone";

export function acquisitionCode(score: number | null | undefined, section: string = "francophone") {
  if (score == null || !Number.isFinite(score) || score < 0 || score > 20) return "—";
  if (score < 10) return "NA";
  if (score < 14) return section === "anglophone" ? "BA" : "EA";
  return "A";
}

export function studentAge(birthDate: string | null | undefined, today = new Date()): number | null {
  if (!birthDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date > today) return null;
  const birthdayPassed = today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  return today.getFullYear() - year - (birthdayPassed ? 0 : 1);
}

export function ageOrdered<T extends { birth_date?: string | null; last_name: string }>(students: T[], direction: "asc" | "desc", today = new Date()) {
  return [...students].sort((a, b) => {
    const x = studentAge(a.birth_date, today), y = studentAge(b.birth_date, today);
    if (x == null) return y == null ? a.last_name.localeCompare(b.last_name) : 1;
    if (y == null) return -1;
    return (direction === "asc" ? x - y : y - x) || a.last_name.localeCompare(b.last_name);
  });
}