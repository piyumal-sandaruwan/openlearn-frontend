import "server-only";
import Database from "libsql";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export type Actor = {
  id: string;
  name: string;
  role: "Student" | "Lecturer" | "Admin" | "Pending";
};
export const localDemo =
  process.env.OPENLEARN_LOCAL_DEMO === "1" &&
  process.env.OPENLEARN_ORIGIN === "http://127.0.0.1:3102";
let connection: InstanceType<typeof Database> | undefined;
export const dataDir = localDemo
  ? ".data/demo"
  : process.env.OPENLEARN_DATA_DIR || ".data";
export function db() {
  if (connection) return connection;
  const dir = dataDir;
  mkdirSync(/* turbopackIgnore: true */ dir, { recursive: true, mode: 0o700 });
  const d = new Database(
    resolve(/* turbopackIgnore: true */ dir, "openlearn.sqlite"),
  );
  d.exec(`
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('Student','Pending','Lecturer','Admin')));
CREATE TABLE IF NOT EXISTS lecturer_reviews(uid TEXT PRIMARY KEY REFERENCES users(id),reviewer TEXT NOT NULL REFERENCES users(id),decision TEXT NOT NULL CHECK(decision IN ('Approved','Declined')),reviewed INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL,idle INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS by_user ON sessions(uid);
CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY,hits INTEGER NOT NULL,until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS authored(slug TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users(id),version INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('Draft','Published','Archived')),draft TEXT NOT NULL,live TEXT,summary TEXT,price INTEGER,updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS authored_owner ON authored(owner);
CREATE TABLE IF NOT EXISTS course_reviews(slug TEXT PRIMARY KEY REFERENCES authored(slug) ON DELETE CASCADE,status TEXT NOT NULL,feedback TEXT NOT NULL,reviewer TEXT);
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id),name TEXT,mime TEXT,size INTEGER,seconds INTEGER,created INTEGER,hash TEXT,UNIQUE(owner,hash));
CREATE TABLE IF NOT EXISTS lesson_progress(uid TEXT,slug TEXT,lesson TEXT,PRIMARY KEY(uid,slug,lesson), FOREIGN KEY(uid,slug) REFERENCES enrollments(uid,slug) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS attempts(uid TEXT,slug TEXT,lesson TEXT,revision TEXT,tries INTEGER,started INTEGER,passed INTEGER,PRIMARY KEY(uid,slug,lesson,revision));
CREATE TABLE IF NOT EXISTS courses(slug TEXT PRIMARY KEY, owner TEXT REFERENCES users(id), description TEXT);
CREATE TABLE IF NOT EXISTS enrollments(uid TEXT REFERENCES users(id),slug TEXT,paid INTEGER NOT NULL DEFAULT 0,progress INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL,PRIMARY KEY(uid,slug));
`);
  connection = d;
  return d;
}
export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function limit(bucket: string, max: number, seconds: number) {
  const now = Date.now();
  db().prepare("DELETE FROM limits WHERE until<=?").run(now);
  const row = db()
    .prepare(
      "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
    .get(digest(bucket), now + seconds * 1000) as { hits: number };
  return row.hits <= max;
}
let active = 0;
export class Busy extends Error {}
export async function derive(password: string, stored?: string) {
  if (active >= 3) throw new Busy();
  active++;
  try {
    const salt = stored?.split("$")[1] ?? randomBytes(16).toString("hex");
    const key = await new Promise<Buffer>((ok, fail) =>
      scrypt(
        password,
        salt,
        64,
        { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
        (err, result) => (err ? fail(err) : ok(result)),
      ),
    );
    const hash = ["scrypt-v1", salt, key.toString("hex")].join("$");
    return {
      hash,
      matches:
        !!stored && timingSafeEqual(Buffer.from(hash), Buffer.from(stored)),
    };
  } finally {
    active--;
  }
}
export const secure =
  process.env.OPENLEARN_ORIGIN?.startsWith("https://") ?? false;
export const cookieName = localDemo
  ? "ol-demo"
  : secure
    ? "__Host-openlearn"
    : "ol-local";
export const lifetime = 8 * 3600;
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure,
};
export const idle = 30 * 60 * 1000;
export function identify(token?: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
  const now = Date.now();
  const key = digest(token);
  const user = db()
    .prepare(
      "SELECT u.id,u.name,u.role FROM users u JOIN sessions s ON u.id=s.uid WHERE token=? AND expires>? AND idle>?",
    )
    .get(key, now, now) as Actor | undefined;
  if (user)
    db()
      .prepare("UPDATE sessions SET idle=? WHERE token=?")
      .run(now + idle, key);
  return user;
}
export async function current() {
  return identify((await cookies()).get(cookieName)?.value);
}
export function session(uid: string, previous: string) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  db()
    .prepare(
      "DELETE FROM sessions WHERE expires<=? OR idle<=? OR token=? OR uid=?",
    )
    .run(now, now, digest(previous), uid);
  db()
    .prepare("INSERT INTO sessions VALUES(?,?,?,?)")
    .run(digest(token), uid, now + lifetime * 1000, now + idle);
  return token;
}
