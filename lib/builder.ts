import { categories, courses, type Course } from "./courses";
export const covers = courses.map((c) => c.photo);
export const levels = ["Beginner", "Intermediate", "Advanced"] as const;

export const statuses = [
  "Draft",
  "Pending Review",
  "Changes Requested",
  "Published",
  "Archived",
] as const;
export const kinds = [
  "Video Lesson",
  "PDF Document",
  "Rich Text Article",
  "Quiz",
  "Assignment",
  "Downloadable Resource",
  "External Link",
  "Final Assessment",
] as const;
export type Resource = { id: string; name: string };
export type MediaAsset = Resource & {
  size: number;
  mime: string;
  seconds: number;
  created: number;
};
export type UploadTask = {
  id: string;
  file: File;
  target?: string;
  module: string;
  title: string;
  progress: number;
  state: "Queued" | "Uploading" | "Failed" | "Canceled" | "Ready" | "Reused";
  asset?: MediaAsset;
  error?: string;
};
export type Question = {
  id: string;
  type: "Single" | "Multiple" | "True or false";
  text: string;
  options: string[];
  correct: number[];
  marks: number;
  explanation: string;
};
export type Quiz = {
  questions: Question[];
  pass: number;
  attempts: number;
  time: number;
};
export type Assignment = { instructions: string };
export type Lesson = {
  id: string;
  title: string;
  kind: (typeof kinds)[number];
  minutes: number;
  visible: boolean;
  preview: boolean;
  required: boolean;
  release: string;
  body: string;
  url: string;
  file?: Resource;
  resources: Resource[];
  quiz?: Quiz;
  assignment?: Assignment;
};
export type CourseModule = {
  id: string;
  title: string;
  outcome: string;
  lessons: Lesson[];
};
export type Draft = {
  title: string;
  description: string;
  details: string;
  requirements: string;
  outcomes: string;
  category: Course["category"];
  subcategory: string;
  language: string;
  level: Course["level"];
  photo: number;
  price: number;
  discount: number;
  modules: CourseModule[];
  certificate: boolean;
  minimum: number;
  pass: number;
  sequential: boolean;
  previews: boolean;
  release: string;
};
export type ReviewFeedback = { feedback: string };
export type CourseRevision = {
  slug: string;
  version: number;
  status: (typeof statuses)[number];
  live: boolean;
};
export type EditorState = CourseRevision &
  ReviewFeedback & { draft: Draft; locked: boolean };
export const uid = () => crypto.randomUUID();
export const makeModule = (title = ""): CourseModule => ({
  id: uid(),
  title,
  outcome: "",
  lessons: [],
});
export function makeLesson(
  kind: Lesson["kind"],
  title = "",
  id = uid() as string,
): Lesson {
  return {
    id,
    title,
    kind,
    visible: true,
    required: true,
    preview: false,
    release: "",
    minutes: 5,
    body: "",
    url: "",
    resources: [],
    ...(kind === "Quiz" || kind === "Final Assessment"
      ? { quiz: { questions: [], pass: 60, attempts: 3, time: 0 } }
      : kind === "Assignment"
        ? { assignment: { instructions: "" } }
        : {}),
  };
}
export function copyLesson(l: Lesson) {
  return {
    ...l,
    id: uid(),
    ...(l.quiz
      ? {
          quiz: {
            ...l.quiz,
            questions: l.quiz.questions.map((q) => ({ ...q, id: uid() })),
          },
        }
      : {}),
  };
}
export function copyModule(m: CourseModule) {
  return { ...m, id: uid(), lessons: m.lessons.map(copyLesson) };
}
export function emptyDraft(): Draft {
  return {
    title: "",
    description: "",
    details: "",
    requirements: "",
    outcomes: "",
    category: categories[0],
    subcategory: "",
    language: "English",
    level: "Beginner",
    photo: covers[0],
    price: 0,
    discount: 0,
    modules: [],
    certificate: true,
    minimum: 100,
    pass: 60,
    sequential: true,
    previews: false,
    release: "",
  };
}
export const lessons = (d: Draft) => d.modules.flatMap((m) => m.lessons);
export const visible = (d: Draft) => lessons(d).filter((l) => l.visible);
export const net = (d: Draft) =>
  Math.round((d.price * (100 - d.discount)) / 100);
export function duration(d: Draft) {
  const n = visible(d).reduce((sum, l) => sum + l.minutes, 0);
  return (
    [n >= 60 ? Math.floor(n / 60) + "h" : "", n % 60 ? (n % 60) + "m" : ""]
      .filter(Boolean)
      .join(" ") || "0m"
  );
}
export function safeLink(value: string) {
  try {
    const u = new URL(value);
    return (
      /^https:\/\//i.test(value) &&
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !/[\s\\]/.test(value)
    );
  } catch {
    return false;
  }
}
export function completeLesson(l: Lesson) {
  if (!l.title.trim()) return false;
  if (l.quiz)
    return (
      !!l.quiz.questions.length &&
      l.quiz.questions.every(
        (q) =>
          q.text.trim() &&
          q.options.every((x) => x.trim()) &&
          new Set(q.options.map((x) => x.trim())).size === q.options.length &&
          q.correct.length,
      )
    );
  if (l.assignment) return !!l.assignment.instructions.trim();
  if (l.kind === "External Link") return safeLink(l.url);
  if (l.kind === "Rich Text Article") return !!l.body.trim();
  return !!l.file;
}
export function checklist(d: Draft) {
  return [
    {
      label: "Title (3+ characters) and short description (20+ characters)",
      ready: d.title.trim().length >= 3 && d.description.trim().length >= 20,
    },
    {
      label: "Detailed description, language, subcategory and outcomes",
      ready: [d.details, d.language, d.subcategory, d.outcomes].every(
        (x) => !!x.trim(),
      ),
    },
    {
      label: "Free or whole LKR price up to 1,000,000 after a valid discount",
      ready:
        Number.isInteger(d.price) &&
        d.price >= 0 &&
        d.price <= 1000000 &&
        Number.isInteger(d.discount) &&
        d.discount >= 0 &&
        d.discount <= 99 &&
        (d.price ? net(d) > 0 : !d.discount),
    },
    {
      label: "Named modules with visible lessons",
      ready:
        d.modules.length > 0 &&
        d.modules.every(
          (m) => m.title.trim() && m.lessons.some((l) => l.visible),
        ),
    },
    ...visible(d)
      .filter((l) => !completeLesson(l))
      .map((l) => ({
        label: "Finish " + l.kind + " · " + (l.title || "Untitled lesson"),
        ready: false,
      })),
    {
      label: "Complete lesson content and assessment answers",
      ready: visible(d).length > 0 && visible(d).every(completeLesson),
    },
  ];
}
export const mediaTypes: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  pdf: "application/pdf",
  png: "image/png",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  txt: "text/plain",
};
export function validFile(name: string, mime: string, size: number) {
  return (
    /^[\p{L}\p{N} _().-]{1,160}$/u.test(name) &&
    !name.includes("..") &&
    !name.startsWith(".") &&
    name.includes(".") &&
    !/\.(exe|cmd|bat|js|msi|ps1|html|svg|com|scr|vbs)\./i.test(name) &&
    mediaTypes[name.split(".").pop()!.toLowerCase()] === mime &&
    size > 0 &&
    size <= (mime.startsWith("video/") ? 1024 : 25) * 1024 * 1024
  );
}
export const mediaUrl = (id: string) =>
  "/api/media?id=" + encodeURIComponent(id);
