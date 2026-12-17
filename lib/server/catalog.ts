import "server-only";
import { courses } from "../courses";
import { db } from "./store";
export function catalog() {
  const changes = db()
    .prepare(
      "SELECT slug,description FROM courses WHERE description IS NOT NULL",
    )
    .all() as { slug: string; description: string }[];
  return courses.map((c) => ({
    ...c,
    description:
      changes.find((row) => row.slug === c.slug)?.description ?? c.description,
  }));
}
export interface Enrollment {
  slug: string;
  progress: number;
  paid: number;
}
export function enrolled(id: string) {
  const rows = db()
    .prepare(
      "SELECT slug,progress,paid FROM enrollments WHERE uid=? ORDER BY updated DESC",
    )
    .all(id) as Enrollment[];
  return rows.filter((r) =>
    courses.some((c) => c.slug === r.slug && (!c.price || r.paid === 1)),
  );
}
