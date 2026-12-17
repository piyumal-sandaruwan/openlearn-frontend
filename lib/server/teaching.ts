import { authoredStats } from "./builder";
import "server-only";
import { courses } from "../courses";
import { db, type Actor } from "./store";

export interface TeachingCourse {
  status?: import("../builder").CourseRevision["status"];
  version?: number;
  updated?: number;
  lessons?: number;
  moduleCount?: number;
  live?: boolean;
  unpublished?: boolean;
  slug: string;
  title: string;
  photo: number;
  category: string;
  description: string;
  enrollments: number;
  completed: number;
  modules: number;
  progress: number;
}

export function teachingCourses(actor: Actor): TeachingCourse[] {
  if (actor.role !== "Lecturer") throw new Error("Lecturer required");
  const rows = db()
    .prepare(
      `
SELECT c.slug,c.description,e.paid,e.progress,count(e.uid) AS total
FROM courses c JOIN users u ON c.owner=u.id
LEFT JOIN enrollments e ON e.slug=c.slug
WHERE u.role='Lecturer' AND c.owner=?
GROUP BY c.slug,c.description,e.paid,e.progress
`,
    )
    .all(actor.id) as {
    slug: string;
    description: string | null;
    paid: number | null;
    progress: number | null;
    total: number;
  }[];
  const result = new Map<string, TeachingCourse>();
  for (const row of rows) {
    const c = courses.find((item) => item.slug === row.slug);
    if (!c) continue;
    const stats = result.get(c.slug) ?? {
      slug: c.slug,
      title: c.title,
      category: c.category,
      description: row.description ?? c.description,
      photo: c.photo,
      modules: c.modules.length,
      lessons: c.lessons,
      completed: 0,
      progress: 0,
      enrollments: 0,
    };
    if (!c.price || row.paid === 1) {
      stats.enrollments += row.total;
      stats.progress += Math.min(row.progress ?? 0, stats.modules) * row.total;
      if ((row.progress ?? 0) >= stats.modules) stats.completed += row.total;
    }
    result.set(c.slug, stats);
  }
  return [
    ...authoredStats(actor),
    ...[...result.values()].sort(
      (a, b) => b.enrollments - a.enrollments || a.title.localeCompare(b.title),
    ),
  ];
}
