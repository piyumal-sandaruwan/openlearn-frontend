import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, type Actor } from "./store";
import { categories, type Course } from "../courses";
import {
  covers,
  levels,
  checklist,
  duration,
  type Draft,
  type EditorState,
} from "../builder";
const text = (max: number) =>
  z
    .string()
    .max(max)
    .trim()
    .regex(/^[^\p{Cf}\u0000-\u0008\u000B\u000C\u000E-\u001F]*$/u);
const moduleSchema = z.strictObject({
  id: z.string().uuid(),
  title: text(100),
  outcome: text(240),
  minutes: z.number().int().min(1).max(600),
  body: text(5000),
  exercise: text(800),
});
const draftSchema = z.strictObject({
  title: text(120).min(3),
  category: z.enum(categories),
  level: z.enum(levels),
  photo: z
    .number()
    .int()
    .refine((n) => covers.includes(n)),
  price: z.number().int().min(0).max(1000000),
  requirements: text(400),
  description: text(600),
  modules: z
    .array(moduleSchema)
    .max(20)
    .refine((ms) => new Set(ms.map((m) => m.id)).size === ms.length),
});
const ref = z.strictObject({
  slug: z.string().max(100),
  version: z.number().int().nonnegative(),
});
const save = ref.extend({ draft: draftSchema });
type Row = {
  slug: string;
  version: number;
  status: EditorState["status"];
  draft: string;
  live: string | null;
};
function owned(actor: Actor, slug: string) {
  if (actor.role !== "Lecturer") return;
  return db()
    .prepare(
      "SELECT slug,version,status,draft,live FROM authored WHERE owner=? AND slug=?",
    )
    .get(actor.id, slug) as Row | undefined;
}
function locked(slug: string) {
  return !!db()
    .prepare("SELECT 1 FROM enrollments WHERE slug=? LIMIT 1")
    .get(slug);
}
export function editor(actor: Actor, slug: string): EditorState | undefined {
  const row = owned(actor, slug);
  if (row)
    return {
      slug,
      version: row.version,
      status: row.status,
      draft: JSON.parse(row.draft),
      locked: locked(slug),
    };
}
function outline(d: Draft, slug: string, lecturer: string): Course {
  return {
    slug,
    lecturer,
    title: d.title,
    description: d.description,
    category: d.category,
    level: d.level,
    price: d.price,
    photo: d.photo,
    requirements: d.requirements || "No prerequisites",
    rating: 0,
    reviews: 0,
    lessons: d.modules.length,
    duration: duration(d),
    modules: d.modules.map(({ title, outcome }) => ({ title, outcome })),
  };
}
export function authoredCatalog(studentId?: string) {
  const rows = db()
    .prepare(
      "SELECT summary FROM authored a WHERE status='Published' OR (status='Archived' AND EXISTS(SELECT 1 FROM enrollments e WHERE e.slug=a.slug AND e.uid=? AND (e.paid=1 OR a.price=0))) ORDER BY updated DESC",
    )
    .all(studentId ?? "") as { summary: string }[];
  return rows.map((r) => JSON.parse(r.summary) as Course);
}
export function courseBySlug(slug: string, uid?: string) {
  const r = db()
    .prepare(
      "SELECT summary FROM authored a WHERE slug=? AND (status='Published' OR (status='Archived' AND EXISTS(SELECT 1 FROM enrollments e WHERE e.slug=a.slug AND e.uid=? AND (e.paid=1 OR a.price=0))))",
    )
    .get(slug, uid ?? null) as { summary: string } | undefined;
  return r ? (JSON.parse(r.summary) as Course) : undefined;
}
export function privateLessons(uid: string, slug: string) {
  const r = db()
    .prepare(
      "SELECT live FROM authored a JOIN enrollments e ON e.slug=a.slug WHERE a.slug=? AND e.uid=? AND (a.price=0 OR e.paid=1) AND a.status IN ('Published','Archived')",
    )
    .get(slug, uid) as { live: string } | undefined;
  return r
    ? (JSON.parse(r.live) as Draft).modules.map(
        (m) => m.body + "\n\nPractice assignment\n" + m.exercise,
      )
    : undefined;
}
export function authoredStats(actor: Actor) {
  if (actor.role !== "Lecturer") return [];
  const rows = db()
    .prepare(
      `SELECT a.slug,a.status,a.draft,a.live,a.updated,a.summary FROM authored a WHERE a.owner=? ORDER BY updated DESC`,
    )
    .all(actor.id) as (Row & { summary: string | null })[];
  return rows.map((row) => {
    const draft = JSON.parse(row.draft) as Draft;
    const live = row.summary ? (JSON.parse(row.summary) as Course) : null;
    const modules = live?.modules.length ?? draft.modules.length;
    const stats = db()
      .prepare(
        "SELECT count(*) AS n,coalesce(sum(progress),0) AS p,coalesce(sum(progress>=?),0) AS done FROM enrollments WHERE slug=? AND (paid=1 OR ?=0)",
      )
      .get(modules, row.slug, live?.price ?? 0) as {
      n: number;
      p: number;
      done: number;
    };
    return {
      slug: row.slug,
      status: row.status,
      unpublished: !!row.live && row.draft !== row.live,
      title: draft.title,
      description: draft.description,
      category: draft.category,
      photo: draft.photo,
      modules,
      enrollments: stats.n,
      completed: stats.done,
      progress: stats.p,
    };
  });
}
export function writeCourse(actor: Actor, action: string, data: unknown) {
  const fail = (status: number, error: string) => ({ status, data: { error } });
  if (actor.role !== "Lecturer") return fail(403, "Access denied.");
  const mutation =
    action === "restore" || action === "archive" || action === "delete-draft";
  const parsed = (mutation ? ref : save).safeParse(data);
  if (!parsed.success)
    return fail(
      400,
      "Check your title, field lengths, price and module durations.",
    );
  const { slug, version } = parsed.data;
  const draft =
    "draft" in parsed.data ? (parsed.data.draft as Draft) : undefined;
  const publish = action === "publish";
  if (publish && draft && checklist(draft).some((c) => !c.ready))
    return fail(400, "Finish the publishing checklist first.");
  return db()
    .transaction(() => {
      const row = owned(actor, slug);
      if (!slug && (version !== 0 || mutation))
        return fail(400, "Invalid course.");
      if (slug && !row) return fail(403, "Access denied.");
      if (row && row.version !== version)
        return fail(409, "This course has changed. Reload before saving.");
      const id = row?.slug ?? "course-" + randomUUID();
      const state = publish
        ? "Published"
        : action === "archive"
          ? "Archived"
          : (row?.status ?? "Draft");
      if (action === "delete-draft") {
        if (!row || row.live)
          return fail(409, "Only unpublished drafts can be deleted.");
        db()
          .prepare(
            "DELETE FROM authored WHERE owner=? AND slug=? AND version=? AND live IS NULL",
          )
          .run(actor.id, id, version);
        return { status: 200, data: { deleted: true } };
      }
      if (action === "archive" && row?.status !== "Published")
        return fail(409, "Only published courses can be archived.");
      if (row?.live && draft && locked(id)) {
        const prior = JSON.parse(row.live) as Draft;
        if (
          prior.price !== draft.price ||
          prior.modules.length !== draft.modules.length ||
          prior.modules.some((m, i) => m.id !== draft.modules[i].id)
        )
          return fail(
            409,
            "Students are enrolled. Keep the current price and module sequence.",
          );
      }
      if (!row) {
        const count = db()
          .prepare("SELECT count(*) AS n FROM authored WHERE owner=?")
          .get(actor.id) as { n: number };
        if (count.n >= 100)
          return fail(409, "Course limit reached. Remove unused drafts.");
        db()
          .prepare(
            "INSERT INTO authored(slug,owner,version,status,draft,updated) VALUES(?,?,0,'Draft',?,?)",
          )
          .run(id, actor.id, JSON.stringify(draft), Date.now());
      }
      if (action === "restore" && !row?.live)
        return fail(409, "No published version available.");
      const content =
        action === "restore"
          ? row!.live!
          : draft
            ? JSON.stringify(draft)
            : row!.draft;
      const updated = db()
        .prepare(
          "UPDATE authored SET version=version+1,status=?,draft=?,live=coalesce(?,live),summary=coalesce(?,summary),price=coalesce(?,price),updated=? WHERE slug=? AND owner=? AND version=?",
        )
        .run(
          state,
          content,
          publish ? content : null,
          publish && draft
            ? JSON.stringify(outline(draft, id, actor.name))
            : null,
          publish ? draft!.price : null,
          Date.now(),
          id,
          actor.id,
          version,
        );
      if (!updated.changes)
        return fail(409, "Reload this course and try again.");
      return {
        status: 200,
        data: { slug: id, version: version + 1, status: state },
      };
    })
    .immediate();
}
