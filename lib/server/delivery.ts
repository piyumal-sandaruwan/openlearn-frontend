import "server-only";
import { z } from "zod";
import { db, digest, type Actor } from "./store";
import { decode } from "./builder";
import type { Draft, Lesson } from "../builder";

export function studentView(l: Lesson) {
  return {
    ...l,
    quiz: l.quiz && {
      ...l.quiz,
      questions: l.quiz.questions.map(({ id, type, text, marks, options }) => ({
        id,
        type,
        text,
        marks,
        options,
      })),
    },
  };
}
function released(date: string) {
  return !date || Date.parse(date) <= Date.now();
}
export function completed(uid: string, slug: string) {
  const rows = db()
    .prepare("SELECT lesson FROM lesson_progress WHERE uid=? AND slug=?")
    .all(uid, slug) as { lesson: string }[];
  return new Set(rows.map((x) => x.lesson));
}
export function available(
  d: Draft,
  index: number,
  progress: number | undefined,
  publicCourse: boolean,
  done: Set<string>,
) {
  let unlocked = progress !== undefined && (!d.sequential || index <= progress);
  return d.modules[index].lessons.filter((l) => {
    if (!l.visible) return false;
    const allow = unlocked || (publicCourse && d.previews && l.preview);
    if (d.sequential && index === progress && l.required && !done.has(l.id))
      unlocked = false;
    return allow && released(d.release) && released(l.release);
  });
}
function snapshot(uid: string, slug: string) {
  const r = db()
    .prepare(
      "SELECT a.live,a.status,e.progress FROM authored a LEFT JOIN enrollments e ON e.slug=a.slug AND e.uid=? AND (a.price=0 OR e.paid=1) WHERE a.slug=? AND (a.status='Published' OR (a.status='Archived' AND e.uid IS NOT NULL))",
    )
    .get(uid, slug) as
    | { live: string; status: string; progress: number | null }
    | undefined;
  if (r)
    return {
      draft: decode(r.live),
      done: completed(uid, slug),
      progress: r.progress ?? undefined,
      publicCourse: r.status === "Published",
    };
}
export function content(uid: string, slug: string, preview = false) {
  const row = snapshot(uid, slug);
  if (!row || (!preview && row.progress === undefined)) return;
  const { draft: d, progress, publicCourse } = row;
  return {
    units: d.modules.map((_, i) =>
      available(
        d,
        i,
        preview ? undefined : progress,
        publicCourse,
        row.done,
      ).map(studentView),
    ),
    assignments: d.modules.map((m) => m.title),
    details: preview ? "" : d.details,
    done: [...row.done],
    outcomes: preview ? "" : d.outcomes,
    certificateEligible: !!(
      !preview &&
      d.certificate &&
      100 * (progress ?? 0) >= d.minimum * d.modules.length
    ),
  };
}
function key(uid: string, slug: string, l: Lesson, d: Draft) {
  return [uid, slug, l.id, digest(JSON.stringify([l.quiz, d.pass]))];
}
export function canComplete(uid: string, slug: string, index: number) {
  const row = snapshot(uid, slug);
  if (!row || row.progress !== index) return false;
  const d = row.draft;
  if (!released(d.release) || !d.modules[index]) return false;
  const required = d.modules[index].lessons.filter(
    (l) => l.visible && l.required,
  );
  return required.every(
    (l, i) =>
      released(l.release) &&
      passed(uid, slug, l, d) &&
      (!d.sequential || i === required.length - 1 || row.done.has(l.id)),
  );
}
function passed(uid: string, slug: string, l: Lesson, d: Draft) {
  return (
    !l.quiz ||
    !!db()
      .prepare(
        "SELECT 1 FROM attempts WHERE uid=? AND slug=? AND lesson=? AND revision=? AND passed=1",
      )
      .get(...key(uid, slug, l, d))
  );
}
export function advance(actor: Actor, data: unknown) {
  const input = z
    .strictObject({ slug: z.string().max(100), lesson: z.uuid() })
    .safeParse(data);
  if (!input.success || actor.role !== "Student") return false;
  const { slug, lesson } = input.data;
  return db()
    .transaction(() => {
      const row = snapshot(actor.id, slug);
      if (
        !row ||
        row.progress === undefined ||
        !row.draft.modules[row.progress]
      )
        return false;
      const l = available(
        row.draft,
        row.progress,
        row.progress,
        false,
        row.done,
      ).find((x) => x.id === lesson);
      if (!l || !passed(actor.id, slug, l, row.draft)) return false;
      db()
        .prepare("INSERT OR IGNORE INTO lesson_progress VALUES(?,?,?)")
        .run(actor.id, slug, lesson);
      return true;
    })
    .immediate();
}
export function assess(actor: Actor, data: unknown) {
  const parsed = z
    .strictObject({
      slug: z.string().max(100),
      lesson: z.uuid(),
      answers: z
        .array(z.array(z.number().int().min(0).max(9)).max(10))
        .max(100)
        .optional(),
    })
    .safeParse(data);
  const fail = (error: string) => ({ status: 400, data: { error } });
  if (actor.role !== "Student" || !parsed.success)
    return fail("Invalid assessment.");
  const { slug, lesson, answers } = parsed.data;
  return db()
    .transaction(() => {
      const row = snapshot(actor.id, slug);
      if (!row || row.progress === undefined)
        return fail("Enrollment required.");
      const d = row.draft;
      const l = d.modules
        .flatMap((_, i) => available(d, i, row.progress, false, row.done))
        .find((x) => x.id === lesson);
      if (!l?.quiz) return fail("Assessment unavailable.");
      const q = l.quiz,
        k = key(actor.id, slug, l, d);
      const a = db()
        .prepare(
          "SELECT tries,started,passed FROM attempts WHERE uid=? AND slug=? AND lesson=? AND revision=?",
        )
        .get(...k) as
        | { tries: number; started: number; passed: number }
        | undefined;
      const active =
        a?.started && (!q.time || Date.now() - a.started < q.time * 60000);
      if (a?.passed) return { status: 200, data: { passed: true } };
      if (!answers) {
        if (!active && (a?.tries ?? 0) >= q.attempts)
          return fail("Attempt limit reached.");
        const started = active ? a!.started : Date.now();
        if (!active)
          db()
            .prepare("INSERT OR REPLACE INTO attempts VALUES(?,?,?,?,?,?,0)")
            .run(...k, (a?.tries ?? 0) + 1, started);
        return {
          status: 200,
          data: { started, pass: Math.max(q.pass, d.pass) },
        };
      }
      if (!active || answers.length !== q.questions.length)
        return fail("Start a new attempt. Your attempt may have expired.");
      let earned = 0,
        total = 0;
      q.questions.forEach((item, i) => {
        total += item.marks;
        if (
          item.correct.length === answers[i].length &&
          item.correct.every((x) => answers[i].includes(x))
        )
          earned += item.marks;
      });
      const score = Math.floor((100 * earned) / total),
        passed = score >= Math.max(q.pass, d.pass);
      db()
        .prepare(
          "UPDATE attempts SET started=0,passed=? WHERE uid=? AND slug=? AND lesson=? AND revision=?",
        )
        .run(Number(passed), ...k);
      return { status: 200, data: { score, passed } };
    })
    .immediate();
}
