import { categories, courses, type Course } from "./courses";
export const covers = courses.map((c) => c.photo);
export const levels = ["Beginner", "Intermediate", "Advanced"] as const;
export type Unit = {
  id: string;
  title: string;
  outcome: string;
  minutes: number;
  body: string;
  exercise: string;
};
export type Draft = {
  title: string;
  description: string;
  requirements: string;
  category: Course["category"];
  level: Course["level"];
  photo: number;
  price: number;
  modules: Unit[];
};
export type EditorState = {
  slug: string;
  version: number;
  status: "Draft" | "Published" | "Archived";
  draft: Draft;
  locked: boolean;
};
export function emptyDraft(): Draft {
  return {
    title: "",
    description: "",
    requirements: "",
    category: categories[0],
    level: "Beginner",
    photo: covers[0],
    price: 0,
    modules: [],
  };
}
export function duration(d: Draft) {
  const mins = d.modules.reduce((n, m) => n + m.minutes, 0);
  return (
    [
      mins >= 60 ? Math.floor(mins / 60) + "h" : "",
      mins % 60 ? (mins % 60) + "m" : "",
    ]
      .filter(Boolean)
      .join(" ") || "0m"
  );
}
export function checklist(d: Draft) {
  return [
    { label: "Course title", ready: d.title.trim().length >= 3 },
    {
      label: "Description (at least 20 characters)",
      ready: d.description.trim().length >= 20,
    },
    {
      label: "Whole LKR price from 0 to 1,000,000",
      ready: Number.isInteger(d.price) && d.price >= 0 && d.price <= 1000000,
    },
    {
      label: "Module durations of 1 to 600 minutes",
      ready:
        d.modules.length > 0 &&
        d.modules.every(
          (m) =>
            Number.isInteger(m.minutes) && m.minutes >= 1 && m.minutes <= 600,
        ),
    },
    { label: "At least one module", ready: d.modules.length > 0 },
    {
      label: "Distinct module titles with learning outcomes",
      ready:
        d.modules.length > 0 &&
        new Set(d.modules.map((m) => m.title.trim().toLowerCase())).size ===
          d.modules.length &&
        d.modules.every((m) => m.title.trim() && m.outcome.trim()),
    },
    {
      label: "Lesson text and practice assignments",
      ready:
        d.modules.length > 0 &&
        d.modules.every((m) => m.body.trim() && m.exercise.trim()),
    },
  ];
}
