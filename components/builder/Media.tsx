import { useState, useEffect, useRef } from "react";
import {
  CloudUpload,
  FolderOpen,
  LayoutGrid,
  List,
  Trash2,
  Film,
  FileText,
  Eye,
} from "lucide-react";
import Image from "next/image";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { Modal, selectClass } from "./Fields";
import {
  mediaUrl,
  type MediaAsset,
  type UploadTask,
  type CourseModule,
  type Resource,
} from "@/lib/builder";
import { tasks, imported, upload } from "@/lib/uploads";
const size = (n: number) =>
  n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
export function Asset({ asset }: { asset: Resource }) {
  const url = mediaUrl(asset.id);
  return (
    <div className="grid gap-2 break-all">
      {/\.(mp4|webm)$/i.test(asset.name) ? (
        <video
          className="w-full max-h-80 rounded-lg bg-black"
          controls
          preload="metadata"
          src={url}
        />
      ) : /\.(png|jpe?g)$/i.test(asset.name) ? (
        <Image
          unoptimized
          src={url}
          alt={asset.name}
          width={640}
          height={360}
          className="object-contain max-h-72"
        />
      ) : /\.pdf$/i.test(asset.name) ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline"
        >
          Preview PDF in a new tab
        </a>
      ) : null}
      <a href={url + "&download"} className="text-primary text-sm underline">
        Download {asset.name}
      </a>
    </div>
  );
}
export function Media({
  close,
  select,
  insert,
  accept = "",
}: {
  close: () => void;
  select?: (asset: MediaAsset) => void;
  insert?: (modules: CourseModule[]) => void;
  accept?: string;
}) {
  const [items, list] = useState<MediaAsset[]>(),
    [error, warn] = useState(""),
    [query, search] = useState(""),
    [filter, filterBy] = useState("All files"),
    [grid, toggle] = useState(true),
    [preview, view] = useState<MediaAsset>();
  const [queue, update] = useState<UploadTask[]>([]),
    active = useRef(new Map<string, AbortController>()),
    files = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const controllers = active.current;
    const c = new AbortController();
    fetch("/api/media", { signal: c.signal })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data))
          list((prev) => [
            ...(prev ?? []),
            ...data.filter((a) => !prev?.some((x) => x.id === a.id)),
          ]);
        else warn(data.error);
      })
      .catch(() => {
        if (!c.signal.aborted) warn("Could not load media.");
      });
    return () => {
      c.abort();
      controllers.forEach((x) => x.abort());
      controllers.clear();
    };
  }, []);
  function patch(id: string, v: Partial<UploadTask>) {
    update((q) => q.map((t) => (t.id === id ? { ...t, ...v } : t)));
  }
  const busy = queue.some(
    (t) => t.state === "Uploading" || t.state === "Queued",
  );
  useEffect(() => {
    if (!busy) return;
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", leave);
    const timer = setTimeout(() => {
      for (const t of queue) {
        if (active.current.size >= 2) break;
        if (t.state !== "Queued" || active.current.has(t.id)) continue;
        const c = new AbortController();
        active.current.set(t.id, c);
        patch(t.id, { state: "Uploading" });
        upload(t.file, c.signal, (progress) => patch(t.id, { progress }))
          .then(({ asset, reused }) => {
            if (c.signal.aborted) return;
            list((prev) => [
              asset,
              ...(prev ?? []).filter((x) => x.id !== asset.id),
            ]);
            patch(t.id, {
              state: reused ? "Reused" : "Ready",
              asset,
              progress: 100,
            });
          })
          .catch((e) => {
            if (!c.signal.aborted)
              patch(t.id, { state: "Failed", error: e.message });
          })
          .finally(() => {
            if (active.current.get(t.id) === c) active.current.delete(t.id);
          });
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeunload", leave);
    };
  }, [busy, queue]);
  function add(batch: File[]) {
    if (queue.length + batch.length > 500)
      return warn("Select up to 500 files at a time.");
    warn("");
    update((q) => [...q, ...tasks(batch)]);
  }
  function exit() {
    if (!busy || confirm("Cancel unfinished uploads and close?")) close();
  }
  async function remove(a: MediaAsset) {
    if (
      !confirm(
        "Delete " +
          a.name +
          " from your library? Saved course references block deletion. Unsaved selections may break.",
      )
    )
      return;
    try {
      const r = await fetch(mediaUrl(a.id), { method: "DELETE" });
      if (!r.ok) throw Error((await r.json()).error);
      list((prev) => prev?.filter((x) => x.id !== a.id));
      update((q) => q.filter((t) => t.asset?.id !== a.id));
      view(undefined);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const ready = queue.filter((t) => t.asset),
    total = queue.reduce((sum, t) => sum + t.file.size, 0);
  const percent = Math.floor(
    queue.reduce((sum, t) => sum + t.file.size * t.progress, 0) / (total || 1),
  );
  const shown = items?.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) &&
      (filter === "All files" ||
        a.mime.startsWith(
          {
            Videos: "video/",
            Images: "image/",
            Documents: "application/pdf",
            Downloads: "text/",
          }[filter] || "",
        )),
  );
  return (
    <Modal title="Media library" close={exit}>
      <div
        className="rounded-xl border border-dashed border-slate-500 p-5 bg-band text-center grid gap-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(Array.from(e.dataTransfer.files));
        }}
      >
        <input
          hidden
          type="file"
          multiple
          ref={files}
          aria-label="Files"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <input
          hidden
          type="file"
          multiple
          ref={folder}
          {...{ webkitdirectory: "" }}
          aria-label="Folder"
          onChange={(e) => {
            add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={() => files.current?.click()}>
            <CloudUpload size={18} />
            Upload files
          </Button>
          <Button variant="outline" onClick={() => folder.current?.click()}>
            <FolderOpen size={18} />
            Upload folder
          </Button>
        </div>
        <p className="text-xs text-secondary">
          Drop files here · MP4 or WebM up to 1 GB · PDF, JPG, PNG or TXT up to
          25 MB
        </p>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {!!queue.length && (
        <div className="grid gap-3 min-w-0">
          <b>
            {insert ? "Import preview" : "Uploads"} · {ready.length} /{" "}
            {queue.length} · {percent}%
          </b>
          <Progress aria-label="Total upload" value={percent} />
          {busy && (
            <p className="text-sm text-secondary">
              Keep this window open until uploads finish.
            </p>
          )}
          <div className="max-h-64 overflow-auto space-y-2">
            {queue.map((t) => {
              const videos = ready.filter(
                (x) =>
                  x.module === t.module && x.asset?.mime.startsWith("video/"),
              );
              return (
                <div
                  key={t.id}
                  className="grid gap-2 border rounded-lg p-3 bg-band text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="truncate flex-1">{t.file.name}</span>
                    {t.state} {t.progress}%{" "}
                    {t.error && (
                      <span className="text-destructive">{t.error}</span>
                    )}
                    {!t.asset &&
                      (t.error || t.state === "Canceled" ? (
                        <button
                          onClick={() =>
                            patch(t.id, {
                              state: "Queued",
                              progress: 0,
                              error: "",
                            })
                          }
                        >
                          Retry
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            active.current.get(t.id)?.abort();
                            active.current.delete(t.id);
                            patch(t.id, { state: "Canceled" });
                          }}
                        >
                          Cancel
                        </button>
                      ))}
                    {(t.asset || t.error || t.state === "Canceled") && (
                      <button
                        className="text-primary"
                        onClick={() => update(queue.filter((x) => x !== t))}
                      >
                        Exclude
                      </button>
                    )}
                  </div>
                  {insert && (
                    <div className="grid sm:grid-cols-2 gap-2">
                      <Input
                        aria-label="Import module"
                        value={t.module}
                        maxLength={100}
                        onChange={(e) =>
                          patch(t.id, {
                            module: e.target.value,
                            target: undefined,
                          })
                        }
                      />
                      {videos.length && !t.file.type.startsWith("video/") ? (
                        <select
                          className={selectClass}
                          aria-label="Attach to lesson"
                          value={t.target ?? videos[0].id}
                          onChange={(e) =>
                            patch(t.id, { target: e.target.value })
                          }
                        >
                          {videos.map((x) => (
                            <option key={x.id} value={x.id}>
                              Attach to {x.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          aria-label="Import lesson title"
                          maxLength={150}
                          value={t.title}
                          onChange={(e) =>
                            patch(t.id, { title: e.target.value })
                          }
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {insert && (
            <Button
              disabled={
                busy ||
                !ready.length ||
                ready.some(
                  (t) =>
                    !t.module.trim() ||
                    !t.title.trim() ||
                    (t.target &&
                      !ready.some(
                        (x) => x.id === t.target && x.module === t.module,
                      )),
                )
              }
              onClick={() => insert(imported(ready))}
            >
              Import {ready.length} files
            </Button>
          )}
        </div>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        <Input
          className="flex-1 min-w-36"
          type="search"
          aria-label="Search library"
          placeholder="Search library"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="File type"
          className="bg-band p-2 rounded-lg text-sm"
          value={filter}
          onChange={(e) => filterBy(e.target.value)}
        >
          {["All files", "Videos", "Documents", "Images", "Downloads"].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </select>
        <button
          aria-label={grid ? "List view" : "Grid view"}
          onClick={() => toggle(!grid)}
        >
          {grid ? <List /> : <LayoutGrid />}
        </button>
      </div>
      {preview && <Asset asset={preview} />}
      <div
        className={
          grid ? "grid gap-3 sm:grid-cols-2 md:grid-cols-3" : "grid gap-2"
        }
      >
        {shown?.map((a) => (
          <div
            key={a.id}
            className={
              "bg-band p-3 rounded-xl border min-w-0 gap-3 " +
              (grid ? "grid" : "flex flex-wrap items-center")
            }
          >
            {a.mime.startsWith("video") ? (
              <Film className="text-primary" />
            ) : (
              <FileText className="text-primary" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{a.name}</p>
              <p className="text-xs text-secondary">
                {size(a.size)} · {new Date(a.created).toLocaleDateString()}
                {a.seconds ? " · " + a.seconds + "s" : ""}
              </p>
            </div>
            <div className="flex gap-4 items-center text-sm">
              <button
                aria-label={"Preview " + a.name}
                onClick={() => view(preview === a ? undefined : a)}
              >
                <Eye size={16} />
              </button>
              <button
                aria-label={"Delete " + a.name}
                disabled={busy}
                onClick={() => remove(a)}
              >
                <Trash2 size={16} />
              </button>
              {a.mime.startsWith(accept) && (
                <button
                  className="text-primary ml-auto"
                  disabled={busy}
                  onClick={() => {
                    if (select) select(a);
                    else
                      insert?.(
                        imported([
                          {
                            id: a.id,
                            module: "Imported lessons",
                            title: a.name.replace(/\.[^.]+$/, "").slice(0, 150),
                            asset: a,
                            progress: 100,
                            state: "Ready",
                            file: new File([], a.name),
                          },
                        ]),
                      );
                  }}
                >
                  Select
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {!shown?.length && !error && (
        <p className="text-secondary">
          {items ? "No matching files." : "Loading library…"}
        </p>
      )}
    </Modal>
  );
}
