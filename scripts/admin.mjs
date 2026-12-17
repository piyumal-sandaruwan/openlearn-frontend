import Database from "libsql";
import { resolve } from "node:path";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { z } from "zod";
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email()
  .parse(process.argv[2]);
if (process.stdin.isTTY)
  throw Error(
    "Supply the password via a secure stdin pipe, never a command argument.",
  );
let input = "";
for await (const chunk of process.stdin) input += chunk;
const password = input.replace(/\r?\n$/, "");
if (
  password.length > 128 ||
  Array.from(password.trim()).length < 15 ||
  /[\r\n]/.test(password)
)
  throw Error("Supply a single line with 15 to 128 characters.");
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64, {
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
});
const db = new Database(
  resolve(process.env.OPENLEARN_DATA_DIR || ".data", "openlearn.sqlite"),
  { fileMustExist: true },
);
const result = db
  .prepare("INSERT INTO users VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING")
  .run(
    randomUUID(),
    email,
    "Administrator",
    ["scrypt-v1", salt, hash.toString("hex")].join("$"),
    "Admin",
  );
if (!result.changes) throw Error("Existing accounts cannot be promoted.");
db.close();
console.log("Administrator provisioned.");
