import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, digest, type Actor } from "./store";
import type { Course } from "../courses";
import {
  checklist,
  duration,
  emptyDraft,
  makeLesson,
  copyModule,
  lessons,
  visible,
  net,
  type Draft,
  type EditorState,
} from "../builder";
import { ref, draftSchema, text } from "./schema";
type Row = {
  slug: string;
  version: number;
  status: "Draft" | "Published" | "Archived";
  draft: string;
  live: string | null;
  updated: number;
};
export function decode(value: string): Draft {
  const d = JSON.parse(value);
  if ("details" in d) return d;
  return {
    ...emptyDraft(),
    ...d,
    details: d.description,
    subcategory: d.category,
    outcomes: d.modules
      .map((m: { outcome: string }) => m.outcome)
      .join("\n")
      .slice(0, 2000),
    modules: d.modules.map(
      (m: {
        id: string;
        title: string;
        outcome: string;
        minutes: number;
        body: string;
        exercise: string;
      }) => {
        const h = digest(m.id);
        return {
          id: m.id,
          title: m.title,
          outcome: m.outcome,
          lessons: [
            {
              ...makeLesson(
                "Rich Text Article",
                m.title,
                h.slice(0, 8) +
                  "-" +
                  h.slice(8, 12) +
                  "-4" +
                  h.slice(13, 16) +
                  "-a" +
                  h.slice(17, 20) +
                  "-" +
                  h.slice(20, 32),
              ),
              minutes: m.minutes,
              body: m.body + "\n\nPractice assignment\n" + m.exercise,
            },
          ],
        };
      },
    ),
  };
}
function state(row: Row) {
  const review = db()
    .prepare("SELECT status,feedback FROM course_reviews WHERE slug=?")
    .get(row.slug) as
    | {
        status: "Pending Review" | "Changes Requested" | "Draft";
        feedback: string;
      }
    | undefined;
  return {
    version: row.version,
    live: !!row.live,
    feedback: review?.feedback ?? "",
    status:
      review?.status ??
      (row.status === "Published" && row.draft !== row.live
        ? ("Draft" as const)
        : row.status),
  };
}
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
      ...state(row),
      draft: decode(row.draft),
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
    previews: d.previews && visible(d).some((l) => l.preview),
    certificate: d.certificate,
    price: net(d),
    photo: d.photo,
    requirements: d.requirements || "No prerequisites",
    rating: 0,
    reviews: 0,
    lessons: visible(d).length,
    duration: duration(d),
    modules: d.modules.map(({ title, outcome, lessons }) => ({
      title,
      outcome:
        outcome ||
        lessons
          .filter((l) => l.visible)
          .map((l) => l.title)
          .join(" · "),
    })),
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
export function authoredStats(actor: Actor) {
  if (actor.role !== "Lecturer") return [];
  const rows = db()
    .prepare(
      `SELECT a.slug,a.version,a.status,a.draft,a.live,a.updated,a.summary FROM authored a WHERE a.owner=? ORDER BY updated DESC`,
    )
    .all(actor.id) as (Row & { summary: string | null })[];
  return rows.map((row) => {
    const draft = decode(row.draft);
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
      ...state(row),
      updated: row.updated,
      lessons: lessons(draft).length,
      moduleCount: draft.modules.length,
      unpublished: !!row.live && row.draft !== row.live,
      title: draft.title || "Untitled course",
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

const fail = (status: number, error: string) => ({ status, data: { error } });
function compatible(row: Row, d: Draft) {
  if (!row.live || !locked(row.slug)) return true;
  const prior = decode(row.live);
  return (
    net(prior) === net(d) &&
    prior.modules.length === d.modules.length &&
    prior.modules.every((m, i) => m.id === d.modules[i].id)
  );
}
function assetsValid(owner: string, d: Draft) {
  const query = db().prepare(
    "SELECT mime,name FROM media WHERE owner=? AND id=?",
  );
  return lessons(d).every((l) => {
    if (l.file) {
      const a = query.get(owner, l.file.id) as
        | { mime: string; name: string }
        | undefined;
      if (
        !a ||
        a.name !== l.file.name ||
        (l.kind === "Video Lesson" && !a.mime.startsWith("video/")) ||
        (l.kind === "PDF Document" && a.mime !== "application/pdf")
      )
        return false;
    }
    return l.resources.every(
      (r) =>
        (query.get(owner, r.id) as { name: string } | undefined)?.name ===
        r.name,
    );
  });
}
export function writeCourse(actor: Actor, action: string, data: unknown) {
  if (
    actor.role !== "Lecturer" ||
    ![
      "save-draft",
      "submit",
      "duplicate",
      "archive",
      "restore",
      "delete-draft",
      "withdraw",
    ].includes(action)
  )
    return fail(403, "Access denied.");
  const saving = action === "save-draft" || action === "submit";
  const parsed = saving
    ? ref.extend({ draft: draftSchema }).safeParse(data)
    : ref.safeParse(data);
  if (!parsed.success)
    return fail(
      400,
      "Check field lengths, HTTPS links, price, quiz answers and numeric limits.",
    );
  const { slug, version } = parsed.data;
  return db()
    .transaction(() => {
      const row = owned(actor, slug);
      if (slug && !row) return fail(403, "Access denied.");
      if (!row && (version || !saving)) return fail(400, "Invalid course.");
      if (row && row.version !== version)
        return fail(
          409,
          "This version changed. Copy your edits before reloading.",
        );
      const pending = row && state(row).status === "Pending Review";
      const copy = action === "duplicate";
      if (!copy && !!pending !== (action === "withdraw"))
        return fail(409, "Review status changed. Reload this course.");
      if (row && action === "delete-draft") {
        if (row.live)
          return fail(409, "Only unpublished drafts can be deleted.");
        db().prepare("DELETE FROM authored WHERE slug=?").run(slug);
        return { status: 200, data: { deleted: true } };
      }
      if (
        (action === "archive" && row?.status !== "Published") ||
        (action === "restore" && !row?.live)
      )
        return fail(409, "No published version available.");
      if (row?.status === "Archived" && !copy && action !== "restore")
        return fail(409, "Restore this course first.");
      const d =
        "draft" in parsed.data
          ? (parsed.data.draft as Draft)
          : decode(action === "restore" ? row!.live! : row!.draft);
      if (copy) {
        d.title = ("Copy of " + d.title).slice(0, 120);
        d.modules = d.modules.map(copyModule);
      }
      if (action === "submit" && checklist(d).some((c) => !c.ready))
        return fail(400, "Finish the review checklist first.");
      if (!assetsValid(actor.id, d))
        return fail(400, "Missing or unauthorized media. Select another file.");
      if (saving && row && !compatible(row, d))
        return fail(
          409,
          "Students are enrolled. Keep the price and module order.",
        );
      const id = copy || !row ? "course-" + randomUUID() : slug;
      const value = action === "restore" ? row!.live! : JSON.stringify(d);
      if (Buffer.byteLength(value) > 2000000)
        return fail(400, "Course exceeds the 2 MB draft limit.");
      if (copy || !row) {
        if (
          (
            db()
              .prepare("SELECT count(*) AS n FROM authored WHERE owner=?")
              .get(actor.id) as { n: number }
          ).n >= 100
        )
          return fail(409, "Course limit reached.");
        db()
          .prepare(
            "INSERT INTO authored(slug,owner,version,status,draft,updated) VALUES(?,?,1,'Draft',?,?)",
          )
          .run(id, actor.id, value, Date.now());
      } else {
        const status =
          action === "archive"
            ? "Archived"
            : action === "restore"
              ? "Published"
              : row.status;
        db()
          .prepare(
            "UPDATE authored SET version=version+1,status=?,draft=?,updated=? WHERE slug=?",
          )
          .run(status, value, Date.now(), id);
      }
      if (action === "submit")
        db()
          .prepare(
            "INSERT OR REPLACE INTO course_reviews VALUES(?,'Pending Review','',NULL)",
          )
          .run(id);
      else if (action === "save-draft" || action === "withdraw")
        db()
          .prepare("UPDATE course_reviews SET status='Draft' WHERE slug=?")
          .run(id);
      else db().prepare("DELETE FROM course_reviews WHERE slug=?").run(id);
      return { status: 200, data: { slug: id, ...state(owned(actor, id)!) } };
    })
    .immediate();
}
export function review(actor: Actor, action: string, data: unknown) {
  if (actor.role !== "Admin") return fail(403, "Access denied.");
  const pending =
    " FROM authored a JOIN course_reviews r ON r.slug=a.slug JOIN users u ON u.id=a.owner WHERE r.status='Pending Review' AND a.owner<>?";
  if (action === "review-queue") {
    const page = z
      .strictObject({ page: z.number().int().min(0).max(100000).default(0) })
      .safeParse(data);
    if (!page.success) return fail(400, "Invalid page.");
    const rows = db()
      .prepare(
        "SELECT a.slug,a.version,a.draft,u.name" +
          pending +
          " ORDER BY a.updated,a.slug LIMIT 5 OFFSET ?",
      )
      .all(actor.id, page.data.page * 5) as (Row & { name: string })[];
    return {
      status: 200,
      data: {
        items: rows.map(({ slug, version, name, draft }) => ({
          slug,
          version,
          name,
          draft: decode(draft),
        })),
      },
    };
  }
  const parsed = ref
    .extend({
      decision: z.enum(["Published", "Changes Requested"]),
      feedback: text(2000),
    })
    .safeParse(data);
  if (!parsed.success) return fail(400, "Invalid decision.");
  const { slug, version, decision, feedback } = parsed.data;
  return db()
    .transaction(() => {
      const row = db()
        .prepare(
          "SELECT a.*,u.name" + pending + " AND a.slug=? AND a.version=?",
        )
        .get(actor.id, slug, version) as (Row & { name: string }) | undefined;
      if (!row) return fail(409, "This submission is no longer pending.");
      if (decision === "Published") {
        const d = decode(row.draft);
        if (!compatible(row, d))
          return fail(409, "Enrollment changed. Request a revision.");
        db()
          .prepare(
            "UPDATE authored SET live=draft,status='Published',price=?,summary=? WHERE slug=?",
          )
          .run(net(d), JSON.stringify(outline(d, slug, row.name)), slug);
        db().prepare("DELETE FROM course_reviews WHERE slug=?").run(slug);
      } else {
        if (!feedback.trim()) return fail(400, "Feedback is required.");
        db()
          .prepare(
            "UPDATE course_reviews SET status=?,feedback=?,reviewer=? WHERE slug=?",
          )
          .run(decision, feedback, actor.id, slug);
      }
      db()
        .prepare("UPDATE authored SET version=version+1,updated=? WHERE slug=?")
        .run(Date.now(), slug);
      return {
        status: 200,
        data: { status: decision, version: version + 1, slug },
      };
    })
    .immediate();
}
