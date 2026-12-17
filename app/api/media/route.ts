import { NextRequest } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { z } from "zod";
import {
  db,
  identify,
  cookieName,
  dataDir,
  limit,
  type Actor,
} from "@/lib/server/store";
import { available, completed } from "@/lib/server/delivery";
import { decode } from "@/lib/server/builder";
import { validFile, type MediaAsset } from "@/lib/builder";
import { trusted } from "@/lib/server/origin";
const dir = resolve(/* turbopackIgnore: true */ dataDir, "media");
const path = (id: string) => resolve(/* turbopackIgnore: true */ dir, id);
const headers = {
  "Cache-Control": "private, no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const fail = (status: number, error = "Access denied.") =>
  Response.json({ error }, { status, headers });
const actor = (req: NextRequest) =>
  identify(req.cookies.get(cookieName)?.value ?? "");
function permitted(user: Actor, id: string, owner: string) {
  if (user.role === "Lecturer") return user.id === owner;
  if (user.role === "Admin")
    return (
      user.id !== owner &&
      !!db()
        .prepare(
          "SELECT 1 FROM authored a JOIN course_reviews r ON a.slug=r.slug WHERE owner=? AND r.status='Pending Review' AND instr(a.draft,?)>0",
        )
        .get(owner, id)
    );
  if (user.role !== "Student") return false;
  const rows = db()
    .prepare(
      "SELECT a.slug,a.status,a.live,e.progress FROM authored a LEFT JOIN enrollments e ON e.slug=a.slug AND e.uid=? AND (a.price=0 OR e.paid=1) WHERE a.owner=? AND (a.status='Published' OR (a.status='Archived' AND e.uid IS NOT NULL)) AND instr(a.live,?)>0",
    )
    .all(user.id, owner, id) as {
    slug: string;
    status: string;
    live: string;
    progress: number | null;
  }[];
  return rows.some((row) => {
    const d = decode(row.live),
      done = completed(user.id, row.slug);
    return d.modules.some((_, i) =>
      available(
        d,
        i,
        row.progress ?? undefined,
        row.status === "Published",
        done,
      ).some((l) => l.file?.id === id || l.resources.some((r) => r.id === id)),
    );
  });
}
export async function GET(req: NextRequest) {
  const user = actor(req);
  if (!user) return fail(401, "Sign in to continue.");
  if (!limit("media-read:" + user.id, 600, 60))
    return fail(429, "Try again later.");
  const id = req.nextUrl.searchParams.get("id");
  if (!id && user.role === "Lecturer") {
    const items = db()
      .prepare(
        "SELECT id,name,mime,size,seconds,created FROM media WHERE owner=? ORDER BY created DESC",
      )
      .all(user.id) as MediaAsset[];
    return Response.json(
      items.map(({ id, name, mime, size, seconds, created }) => ({
        id,
        name,
        mime,
        size,
        seconds,
        created,
      })),
      { headers },
    );
  }
  if (!id || !z.uuid().safeParse(id).success) return fail(404);
  const a = db()
    .prepare("SELECT owner,size,mime,name FROM media WHERE id=?")
    .get(id) as (MediaAsset & { owner: string }) | undefined;
  if (!a || !permitted(user, id, a.owner)) return fail(404);
  const range = req.headers.get("range");
  const m = range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = Number(m?.[1] || 0),
    end = Math.min(a.size - 1, Number(m?.[2] || a.size - 1));
  if (range && (!m || start > end)) return fail(416);
  const download =
    req.nextUrl.searchParams.has("download") || a.mime === "text/plain";
  const stream = createReadStream(/* turbopackIgnore: true */ path(id), {
    start,
    end,
  });
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: m ? 206 : 200,
    headers: {
      ...headers,
      "Content-Type": a.mime,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      ...(m
        ? { "Content-Range": "bytes " + start + "-" + end + "/" + a.size }
        : {}),
      "Content-Security-Policy":
        "default-src 'none'; sandbox; frame-ancestors 'none'",
      "Content-Disposition":
        (download ? "attachment" : "inline") +
        "; filename*=UTF-8''" +
        encodeURIComponent(a.name),
    },
  });
}
function signature(mime: string, b: Buffer) {
  const hex = b.toString("hex");
  if (mime === "video/mp4")
    return b.toString("ascii", 4, 8) === "ftyp" && b[0] === 0;
  if (mime === "video/webm")
    return hex.startsWith("1a45dfa3") && b.includes("webm");
  if (mime === "image/png") return hex.startsWith("89504e470d0a1a0a");
  if (mime === "image/jpeg") return hex.startsWith("ffd8ff");
  if (mime === "application/pdf") return b.toString("latin1", 0, 5) === "%PDF-";
  return (
    mime === "text/plain" && !b.includes(0) && !b.toString().startsWith("MZ")
  );
}
async function handle(req: NextRequest) {
  if (!trusted(req)) return fail(403);
  const user = actor(req);
  if (!user) return fail(401, "Sign in to continue.");
  if (user.role !== "Lecturer") return fail(403);
  if (!limit("uploads:" + user.id, 250, 60))
    return fail(429, "Try again later.");
  if (req.method === "DELETE") {
    const id = req.nextUrl.searchParams.get("id");
    if (!id || !z.uuid().safeParse(id).success) return fail(400);
    const removed = db()
      .prepare(
        "DELETE FROM media WHERE owner=? AND id=? AND NOT EXISTS(SELECT 1 FROM authored WHERE owner=? AND (instr(draft,?)>0 OR instr(live,?)>0))",
      )
      .run(user.id, id, user.id, id, id);
    if (!removed.changes)
      return fail(
        409,
        "File unavailable or still used by a draft or published course.",
      );
    await unlink(/* turbopackIgnore: true */ path(id));
    return Response.json({ deleted: true }, { headers });
  }
  const name = req.nextUrl.searchParams.get("name") || "",
    mime = req.headers.get("content-type") || "",
    size = Number(req.headers.get("content-length")),
    seconds = Number(req.nextUrl.searchParams.get("seconds") || 0);
  if (
    !req.body ||
    !validFile(name, mime, size) ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 86400
  )
    return fail(400, "Unsupported file, duration or size.");
  await mkdir(/* turbopackIgnore: true */ dir, {
    recursive: true,
    mode: 0o700,
  });
  const id = randomUUID(),
    file = await open(/* turbopackIgnore: true */ path(id), "wx", 0o600);
  let saved = false;
  try {
    const hash = createHash("sha256"),
      reader = req.body.getReader();
    let count = 0,
      head = Buffer.alloc(0);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        count += value.length;
        if (count > size) return fail(413);
        if (head.length < 512)
          head = Buffer.concat([head, value.subarray(0, 512 - head.length)]);
        if (
          mime === "text/plain" &&
          (value.includes(0) ||
            decoder.decode(value, { stream: true }).includes("\u0000"))
        )
          return fail(400, "Invalid text.");
        hash.update(value);
        await file.writeFile(value);
      }
      decoder.decode();
    } finally {
      await file.close();
    }
    if (count !== size || !signature(mime, head))
      return fail(400, "File contents do not match the selected type.");
    if (actor(req)?.id !== user.id) return fail(401, "Session expired.");
    const fingerprint = hash.digest("hex");
    return db()
      .transaction(() => {
        const prior = db()
          .prepare(
            "SELECT id,name,mime,size,seconds,created FROM media WHERE owner=? AND hash=?",
          )
          .get(user.id, fingerprint) as MediaAsset | undefined;
        if (prior) {
          const { id, name, mime, size, seconds, created } = prior;
          return Response.json(
            { asset: { id, name, mime, size, seconds, created }, reused: true },
            { headers },
          );
        }
        const usage = db()
          .prepare(
            "SELECT coalesce(sum(size),0) AS bytes,count(*) AS files FROM media WHERE owner=?",
          )
          .get(user.id) as { bytes: number; files: number };
        if (usage.files >= 3000 || usage.bytes + size > 50 * 1024 ** 3)
          return fail(413, "Library quota exceeded.");
        const created = Date.now();
        db()
          .prepare("INSERT INTO media VALUES(?,?,?,?,?,?,?,?)")
          .run(id, user.id, name, mime, size, seconds, created, fingerprint);
        saved = true;
        return Response.json(
          { asset: { id, name, mime, size, seconds, created } },
          { headers },
        );
      })
      .immediate();
  } finally {
    if (!saved)
      await unlink(/* turbopackIgnore: true */ path(id)).catch(() => {});
  }
}
export async function POST(req: NextRequest) {
  return handle(req).catch(() => fail(400, "Could not process file."));
}
export const DELETE = POST;
