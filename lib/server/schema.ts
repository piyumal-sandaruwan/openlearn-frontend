import "server-only";
import sanitize from "sanitize-html";
import { z } from "zod";
import { categories } from "../courses";
import { kinds, covers, levels, safeLink, lessons } from "../builder";
export const text = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[^\p{Cf}\u0000-\u0008\u000B\u000C\u000E-\u001F]*$/u);
const rich = text(20000).transform((v) =>
  sanitize(v, { allowedTags: [], allowedAttributes: {} })
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&"),
);
const id = z.uuid(),
  bool = z.boolean(),
  release = z.union([z.literal(""), z.iso.datetime()]),
  num = (min: number, max: number) => z.number().int().min(min).max(max);
const resource = z.strictObject({ id, name: text(160) });
const question = z
  .strictObject({
    id,
    type: z.enum(["Single", "Multiple", "True or false"]),
    text: text(1000),
    options: z.array(text(500)).min(2).max(10),
    correct: z.array(num(0, 9)).max(10),
    marks: num(1, 100),
    explanation: text(1500),
  })
  .refine(
    (q) =>
      new Set(q.correct).size === q.correct.length &&
      q.correct.every((i) => i < q.options.length) &&
      (q.type === "Multiple" || q.correct.length <= 1) &&
      (q.type !== "True or false" ||
        JSON.stringify(q.options) === '["True","False"]'),
  );
const quiz = z.strictObject({
  questions: z.array(question).max(100),
  pass: num(1, 100),
  attempts: num(1, 100),
  time: num(0, 600),
});
const lesson = z
  .strictObject({
    id,
    title: text(150),
    kind: z.enum(kinds),
    minutes: num(1, 1440),
    visible: bool,
    preview: bool,
    required: bool,
    release,
    body: rich,
    url: text(2048).refine((v) => !v || safeLink(v)),
    file: resource.optional(),
    resources: z.array(resource).max(100),
    quiz: quiz.optional(),
    assignment: z.strictObject({ instructions: text(5000) }).optional(),
  })
  .refine(
    (l) =>
      !!l.quiz === (l.kind === "Quiz" || l.kind === "Final Assessment") &&
      !!l.assignment === (l.kind === "Assignment") &&
      (!l.file ||
        ["Video Lesson", "PDF Document", "Downloadable Resource"].includes(
          l.kind,
        )) &&
      (!l.url || l.kind === "External Link"),
  );
const moduleSchema = z.strictObject({
  id,
  title: text(100),
  outcome: text(240),
  lessons: z.array(lesson).max(500),
});
export const draftSchema = z
  .strictObject({
    title: text(120),
    description: text(600),
    details: rich,
    requirements: text(1000),
    outcomes: text(2000),
    category: z.enum(categories),
    subcategory: text(100),
    language: text(60),
    level: z.enum(levels),
    photo: z.number().refine((n) => covers.includes(n)),
    price: num(0, 1000000),
    discount: num(0, 99),
    modules: z.array(moduleSchema).max(150),
    certificate: bool,
    minimum: num(1, 100),
    pass: num(1, 100),
    sequential: bool,
    previews: bool,
    release,
  })
  .refine((d) => {
    const ls = lessons(d),
      ids = [
        ...d.modules,
        ...ls,
        ...ls.flatMap((l) => l.quiz?.questions ?? []),
      ].map((x) => x.id);
    return (
      ls.length <= 500 &&
      ids.length === new Set(ids).size &&
      (d.price
        ? Math.round((d.price * (100 - d.discount)) / 100) > 0
        : !d.discount)
    );
  });
export const ref = z.strictObject({
  slug: text(100),
  version: num(0, 2147483647),
});
