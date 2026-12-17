import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  Actor,
  Busy,
  cookieName,
  cookieOptions,
  db,
  derive,
  digest,
  identify,
  lifetime,
  limit,
  session,
} from "@/lib/server/store";
import { courses } from "@/lib/courses";
import { exercises } from "@/lib/server/exercises";
import { enrolled } from "@/lib/server/catalog";

const email = z.string().trim().toLowerCase().max(254).email();
const password = z.string().max(128).min(1);
const login = z.strictObject({
  email,
  password,
  role: z.enum(["Student", "Lecturer", "Admin"]),
});
const signup = login.extend({
  role: z.enum(["Student", "Lecturer"]),
  password: password.refine((p) => Array.from(p.trim()).length >= 15),
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u),
});
const target = z.strictObject({ slug: z.string().max(120) });
const recipient = { email, accountId: z.string().uuid() };
const manage = target.extend(recipient);
function send(data: object, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const error = (status: number, message: string) =>
  send({ error: message }, status);
const invalid = () => error(400, "Check your entries and try again.");
const forbidden = () => error(403, "Access denied.");
const slow = () => error(429, "Too many requests. Please try again later.");
async function read(req: NextRequest) {
  const reader = req.body?.getReader();
  if (!reader) return;
  let size = 0;
  const chunks = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      return;
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
async function auth(action: string, data: unknown, previous: string) {
  const parsed = (action === "register" ? signup : login).safeParse(data);
  if (!parsed.success) return invalid();
  const { email, password, role } = parsed.data;
  if (!limit("auth:" + email, 8, 900) || !limit("auth-global", 60, 60))
    return slow();
  let id: string;
  if (action === "register") {
    const user = signup.parse(data);
    id = randomUUID();
    const { hash } = await derive(password);
    const result = db()
      .prepare(
        "INSERT INTO users VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
      )
      .run(
        id,
        email,
        user.name,
        hash,
        role === "Lecturer" ? "Pending" : "Student",
      );
    if (!result.changes)
      return error(409, "Unable to register. Try signing in instead.");
  } else {
    const row = db()
      .prepare("SELECT id,role,hash FROM users WHERE email=?")
      .get(email) as (Actor & { hash: string }) | undefined;
    const { matches } = await derive(password, row?.hash);
    if (
      !row ||
      !matches ||
      (row.role === "Pending" ? "Lecturer" : row.role) !== role
    )
      return error(401, "Check your email, password and account type.");
    if (row.role === "Pending")
      return error(403, "Your lecturer request is awaiting approval.");
    id = row.id;
  }
  if (action === "register" && role === "Lecturer")
    return send({ pending: true, accountId: id });
  const response = send({ ok: true });
  response.cookies.set(cookieName, session(id, previous), {
    ...cookieOptions,
    maxAge: lifetime,
  });
  return response;
}
function admin(action: string, data: unknown) {
  if (action === "approve") {
    const result = z.strictObject(recipient).safeParse(data);
    if (!result.success) return invalid();
    return db()
      .prepare(
        "UPDATE users SET role='Lecturer' WHERE email=? AND id=? AND role='Pending'",
      )
      .run(result.data.email, result.data.accountId).changes
      ? send({ ok: true })
      : invalid();
  }
  const parsed = manage.safeParse(data);
  if (!parsed.success) return invalid();
  const { slug, email: address } = parsed.data;
  const c = courses.find((c) => c.slug === slug);
  const user = db()
    .prepare("SELECT id,role FROM users WHERE email=? AND id=?")
    .get(address, parsed.data.accountId) as Actor | undefined;
  if (!c || !user) return invalid();
  if (action === "assign" && user.role === "Lecturer") {
    db()
      .prepare(
        "INSERT INTO courses(slug,owner) VALUES(?,?) ON CONFLICT(slug) DO UPDATE SET owner=excluded.owner",
      )
      .run(slug, user.id);
  } else if (action === "grant" && user.role === "Student" && c.price) {
    db()
      .prepare(
        "INSERT INTO enrollments(uid,slug,paid,updated) VALUES(?,?,1,?) ON CONFLICT(uid,slug) DO UPDATE SET paid=1",
      )
      .run(user.id, slug, Date.now());
  } else if (action === "revoke" && user.role === "Student") {
    db()
      .prepare("DELETE FROM enrollments WHERE uid=? AND slug=?")
      .run(user.id, slug);
  } else return invalid();
  return send({ ok: true });
}
async function handle(req: NextRequest, action: string) {
  const origin = req.headers.get("origin") || "";
  const expected = process.env.OPENLEARN_ORIGIN;
  const local = /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/.test(origin);
  if (
    (expected ? origin !== expected : !local) ||
    (!local && !origin.startsWith("https://")) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return forbidden();
  if (
    req.headers.get("content-type")?.split(";")[0].trim() !== "application/json"
  )
    return error(415, "JSON required.");
  if (!limit("global", 600, 60)) return slow();
  const data = await read(req).catch(() => undefined);
  if (!data) return invalid();
  const token = req.cookies.get(cookieName)?.value ?? "";
  if (action === "login" || action === "register")
    return auth(action, data, token);
  const user = identify(token);
  if (!user) return error(401, "Sign in to continue.");
  if (action === "logout") {
    db().prepare("DELETE FROM sessions WHERE token=?").run(digest(token));
    const response = send({ ok: true });
    response.cookies.set(cookieName, "", { ...cookieOptions, maxAge: 0 });
    return response;
  }
  if (!limit("user:" + user.id, 120, 60)) return slow();
  if (["approve", "assign", "grant", "revoke"].includes(action))
    return user.role === "Admin" ? admin(action, data) : forbidden();
  if (action === "edit") {
    if (user.role !== "Lecturer") return forbidden();
    const parsed = target
      .extend({
        description: z
          .string()
          .trim()
          .min(10)
          .max(600)
          .regex(/^[^\p{Cf}]+$/u),
        expected: z.string().max(600).optional(),
      })
      .safeParse(data);
    if (!parsed.success) return invalid();
    const { slug, description, expected } = parsed.data;
    const course = courses.find((c) => c.slug === slug);
    if (!course) return forbidden();
    const changed = db()
      .prepare(
        "UPDATE courses SET description=? WHERE slug=? AND owner=? AND (? IS NULL OR COALESCE(description,?)=?)",
      )
      .run(
        description,
        slug,
        user.id,
        expected ?? null,
        course.description,
        expected ?? null,
      );
    if (changed.changes) return send({ ok: true });
    if (
      !db()
        .prepare("SELECT 1 FROM courses WHERE slug=? AND owner=?")
        .get(slug, user.id)
    )
      return forbidden();
    return error(
      409,
      "This description changed. Refresh the page before editing again.",
    );
  }
  if (user.role !== "Student") return forbidden();
  const parsed = (
    action === "complete"
      ? target.extend({ index: z.number().int().min(0).max(100) })
      : target
  ).safeParse(data);
  if (!parsed.success) return invalid();
  const { slug } = parsed.data;
  const c = courses.find((c) => c.slug === slug);
  if (!c) return error(404, "Course unavailable.");
  if (action === "enroll") {
    if (c.price)
      return error(403, "This course requires confirmed paid access.");
    db()
      .prepare(
        "INSERT INTO enrollments(uid,slug,updated) VALUES(?,?,?) ON CONFLICT DO NOTHING",
      )
      .run(user.id, slug, Date.now());
    return send({ ok: true });
  }
  const row = enrolled(user.id).find((r) => r.slug === slug);
  if (!row) return forbidden();
  if (action === "content")
    return send({ assignments: exercises[slug], progress: row.progress });
  if (
    action === "complete" &&
    "index" in parsed.data &&
    parsed.data.index === row.progress &&
    row.progress < c.modules.length
  ) {
    const updated = db()
      .prepare(
        "UPDATE enrollments SET progress=progress+1,updated=? WHERE uid=? AND slug=? AND progress=? AND (paid=1 OR ?=0)",
      )
      .run(Date.now(), user.id, slug, row.progress, c.price);
    if (updated.changes) return send({ progress: row.progress + 1 });
  }
  return invalid();
}
export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ action: string }> },
) {
  try {
    return await handle(req, (await ctx.params).action);
  } catch (e) {
    if (e instanceof Busy) return slow();
    return error(500, "Request failed. Please try again.");
  }
}
