export type GradeRow = {
  owner_id: string; class_id: string; student_id: string; subject_id: string;
  school_year: string; sequence: number; score: number | null;
};
export type SaveStatus = "saved" | "pending" | "saving" | "error";

export function parseGrade(value: string): number | null {
  if (value.trim() === "") return null;
  const score = Number(value);
  if (!Number.isFinite(score) || score < 0 || score > 20) throw new Error("Les notes doivent être entre 0 et 20");
  return score;
}

export class GradeAutosave {
  private pending = new Map<string, GradeRow>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | undefined;
  constructor(private write: (rows: GradeRow[]) => Promise<void>, private status: (status: SaveStatus) => void, private delay = 600) {}

  get hasPending() { return this.pending.size > 0 || this.running !== undefined; }

  enqueue(row: GradeRow) {
    const key = `${row.student_id}|${row.subject_id}|${row.school_year}|${row.sequence}`;
    this.pending.set(key, row);
    this.status("pending");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { void this.flush().catch(() => {}); }, this.delay);
  }

  flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.running) return this.running;
    if (!this.pending.size) return Promise.resolve();
    this.status("saving");
    this.running = this.drain().finally(() => { this.running = undefined; });
    return this.running;
  }

  private async drain() {
    try {
      while (this.pending.size) {
        const batch = [...this.pending.entries()];
        await this.write(batch.map(([, row]) => row));
        for (const [key, row] of batch) {
          if (this.pending.get(key) === row) this.pending.delete(key);
        }
      }
      this.status("saved");
    } catch (error) {
      this.status("error");
      throw error;
    }
  }
}