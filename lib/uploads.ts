import {
  makeLesson,
  makeModule,
  uid,
  validFile,
  type UploadTask,
  type MediaAsset,
  type Resource,
} from "./builder";
const clean = (name: string) =>
  name
    .replace(/^\d+[\s._-]+/, "")
    .replace(/[\p{Cf}\p{Cc}]/gu, "")
    .trim();
export function tasks(files: File[]) {
  const sorter = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  });
  return files
    .sort((a, b) =>
      sorter.compare(
        a.webkitRelativePath || a.name,
        b.webkitRelativePath || b.name,
      ),
    )
    .map((file): UploadTask => {
      const parts = file.webkitRelativePath.split("/").slice(0, -1);
      const title = clean(file.name.replace(/\.[^.]+$/, ""));
      return {
        file,
        id: uid(),
        title: title.slice(0, 150),
        module:
          (parts.length > 1 ? parts.slice(1) : parts)
            .map(clean)
            .join(" / ")
            .slice(0, 100) || "Imported lessons",
        progress: 0,
        state: "Queued",
      };
    });
}
export const resource = ({ id, name }: MediaAsset): Resource => ({ id, name });
export function imported(items: UploadTask[]) {
  const groups = new Map<string, UploadTask[]>();
  for (const t of items)
    if (t.asset) groups.set(t.module, [...(groups.get(t.module) ?? []), t]);
  return Array.from(groups, ([title, group]) => {
    const unit = makeModule(title);
    const videos = group.filter((t) => t.asset!.mime.startsWith("video/"));
    for (const t of videos.length ? videos : group) {
      const a = t.asset!;
      const l = makeLesson(
        videos.length
          ? "Video Lesson"
          : a.mime === "application/pdf"
            ? "PDF Document"
            : "Downloadable Resource",
        t.title,
      );
      l.file = resource(a);
      if (a.seconds) l.minutes = Math.ceil(a.seconds / 60);
      if (videos.length)
        l.resources = group
          .filter(
            (x) =>
              !videos.includes(x) &&
              (x.target ? x.target === t.id : t === videos[0]),
          )
          .map((x) => resource(x.asset!));
      unit.lessons.push(l);
    }
    return unit;
  });
}
function duration(file: File, signal: AbortSignal) {
  return new Promise<number>((resolve) => {
    if (!file.type.startsWith("video/")) return resolve(0);
    const v = document.createElement("video"),
      url = URL.createObjectURL(file);
    const timer = setTimeout(finish, 7000);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      const n = v.duration;
      v.onloadedmetadata = v.onerror = null;
      v.removeAttribute("src");
      v.load();
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(n) ? Math.ceil(n) : 0);
    }
    signal.addEventListener("abort", finish, { once: true });
    v.preload = "metadata";
    v.onloadedmetadata = v.onerror = finish;
    v.src = url;
  });
}
export async function upload(
  file: File,
  signal: AbortSignal,
  progress: (v: number) => void,
) {
  if (!validFile(file.name, file.type, file.size))
    throw Error("Unsupported type, name or size");
  const seconds = await duration(file, signal);
  signal.throwIfAborted();
  return new Promise<{ asset: MediaAsset; reused?: boolean }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(
        "POST",
        "/api/media?" +
          new URLSearchParams({ name: file.name, seconds: String(seconds) }),
      );
      xhr.setRequestHeader("Content-Type", file.type);
      xhr.responseType = "json";
      xhr.upload.onprogress = (e) =>
        progress(Math.min(99, Math.floor((e.loaded * 100) / file.size)));
      xhr.onload = () =>
        xhr.status === 200 && xhr.response?.asset
          ? resolve(xhr.response)
          : reject(Error(xhr.response?.error || "Upload failed"));
      xhr.onerror = xhr.onabort = () => reject(Error("Upload interrupted"));
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
      xhr.send(file);
    },
  );
}
