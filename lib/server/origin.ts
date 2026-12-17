import "server-only";
export function trusted(req: Request) {
  const origin = req.headers.get("origin") || "";
  const expected = process.env.OPENLEARN_ORIGIN;
  const local = /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/.test(origin);
  if (
    (expected ? origin !== expected : !local) ||
    (!local && !origin.startsWith("https://")) ||
    new URL(origin).host !== req.headers.get("host") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return false;
  return true;
}
