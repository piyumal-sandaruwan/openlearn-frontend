"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  BookOpen,
  Layers,
  Send,
  Clock,
  CheckCircle2,
  Circle,
  Save,
  ExternalLink,
  Archive,
  ChevronDown,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { Logo } from "./Header";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { categories } from "@/lib/courses";
import { api } from "@/lib/api";
import {
  duration,
  emptyDraft,
  checklist,
  covers,
  levels,
  type Draft,
  type Unit,
  type EditorState,
} from "@/lib/builder";

const home = "/dashboard/lecturer";
const styles =
  "bg-canvas rounded-[10px] h-11 px-3 border border-input text-sm w-full min-w-0";
const steps = ["Course details", "Curriculum", "Review"];
type Action = "restore" | "save-draft" | "publish" | "archive" | "delete-draft";
export function CourseBuilder({
  initial,
  lecturer,
}: {
  initial?: EditorState;
  lecturer: string;
}) {
  const [draft, change] = useState<Draft>(initial?.draft ?? emptyDraft);
  const [meta, setMeta] = useState({
    slug: initial?.slug ?? "",
    version: initial?.version ?? 0,
    status: initial?.status ?? "Draft",
  });
  const [dirty, mark] = useState(false);
  const [busy, wait] = useState(false);
  const [notice, notify] = useState("");
  const [error, fail] = useState("");
  const [step, go] = useState(0);
  const [expanded, expand] = useState("");
  const [confirm, ask] = useState<Action>();
  const locked = initial?.locked;
  const checks = checklist(draft);
  const ready = checks.every((c) => c.ready);
  const modules = draft.modules;
  function update(p: Partial<Draft>) {
    change({ ...draft, ...p });
    mark(true);
    notify("");
    fail("");
  }
  function navigate(index: number) {
    go(index);
    window.scrollTo(0, 0);
  }
  function replace(i: number, patch: Partial<Unit>) {
    update({
      modules: modules.map((m, n) => (i === n ? { ...m, ...patch } : m)),
    });
  }
  function move(i: number, offset: number) {
    const next = [...modules];
    next.splice(i + offset, 0, ...next.splice(i, 1));
    update({ modules: next });
  }
  function add() {
    const id = crypto.randomUUID();
    update({
      modules: [
        ...modules,
        { id, title: "", outcome: "", minutes: 15, body: "", exercise: "" },
      ],
    });
    expand(id);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save(action: Action) {
    if (busy) return;
    ask(undefined);
    wait(true);
    fail("");
    notify("");
    try {
      const result = await api<typeof meta>(action, {
        slug: meta.slug,
        version: meta.version,
        ...(action === "save-draft" || action === "publish" ? { draft } : {}),
      });
      if (action === "restore") {
        window.location.reload();
        return;
      }
      if (action === "delete-draft") {
        window.location.replace(home);
        return;
      }
      if (!meta.slug)
        window.history.replaceState(null, "", home + "/builder/" + result.slug);
      setMeta(result);
      window.scrollTo(0, 0);
      mark(false);
      notify(
        action === "publish"
          ? "Course published."
          : action === "archive"
            ? "Course archived."
            : "Draft saved.",
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save changes.");
      window.scrollTo(0, 0);
    } finally {
      wait(false);
    }
  }
  return (
    <div>
      <header className="border-b bg-band">
        <div className="wrap flex items-center justify-between h-[76px]">
          <Logo />
          <a
            className="text-secondary text-sm flex gap-2 items-center hover:text-white"
            href={home}
          >
            <ArrowLeft size={16} />
            My courses
          </a>
        </div>
      </header>
      <main className="wrap py-8 lg:py-10">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex gap-3 items-center">
            <h1 className="font-bold text-[28px] sm:text-4xl tracking-tight">
              Course builder
            </h1>
            <span className="rounded-md text-xs font-medium px-2 py-1 bg-blue-500/15 text-primary">
              {meta.status}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <span role="status" className="text-sm text-secondary">
              {busy ? "Saving…" : dirty ? "Unsaved changes" : notice}
            </span>
            {meta.status === "Published" && (
              <Link
                className="text-primary flex items-center gap-1 text-sm"
                href={"/courses/" + meta.slug}
                target="_blank"
                rel="noopener"
              >
                View course
                <ExternalLink size={15} />
              </Link>
            )}
            <Button
              variant="outline"
              disabled={busy || !dirty || draft.title.trim().length < 3}
              onClick={() => save("save-draft")}
            >
              <Save size={16} />
              Save draft
            </Button>
          </div>
        </div>
        {error && (
          <p role="alert" className="mt-5 text-destructive">
            {error}
          </p>
        )}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_32%] gap-7 mt-7">
          <div className="min-w-0">
            <nav
              aria-label="Builder steps"
              className="grid grid-cols-3 border-b mb-6"
            >
              {[BookOpen, Layers, Send].map((Icon, i) => (
                <button
                  key={i}
                  onClick={() => navigate(i)}
                  aria-current={step === i ? "step" : undefined}
                  className="flex items-center justify-center gap-2 font-medium text-xs sm:text-sm py-4 text-secondary aria-[current=step]:text-primary aria-[current=step]:border-b-2 aria-[current=step]:border-primary"
                >
                  <Icon size={18} className="hidden sm:block" />
                  {steps[i]}
                </button>
              ))}
            </nav>
            <fieldset disabled={busy} className="min-w-0">
              {step === 0 && (
                <Card className="p-5 sm:p-7 gap-5">
                  <h2 className="text-2xl">Course details</h2>
                  <div className="grid gap-2">
                    <Label htmlFor="title">Course title</Label>
                    <Input
                      id="title"
                      className={styles}
                      placeholder="e.g. Introduction to Python"
                      value={draft.title}
                      maxLength={120}
                      onChange={(e) => update({ title: e.target.value })}
                    />
                    <small className="text-secondary">
                      Enter at least 3 characters to save your draft.
                    </small>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="What will students be able to do by the end of this course?"
                      value={draft.description}
                      maxLength={600}
                      onChange={(e) => update({ description: e.target.value })}
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="grid gap-2">
                      <Label htmlFor="category">Category</Label>
                      <select
                        id="category"
                        className={styles}
                        value={draft.category}
                        onChange={(e) =>
                          update({
                            category: e.target.value as Draft["category"],
                          })
                        }
                      >
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="level">Difficulty level</Label>
                      <select
                        id="level"
                        className={styles}
                        value={draft.level}
                        onChange={(e) =>
                          update({ level: e.target.value as Draft["level"] })
                        }
                      >
                        {levels.map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="requirements">
                      Prerequisites (optional)
                    </Label>
                    <Input
                      id="requirements"
                      className={styles}
                      value={draft.requirements}
                      placeholder="Prior knowledge or tools students need"
                      maxLength={400}
                      onChange={(e) => update({ requirements: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="price">Price (LKR)</Label>
                    <Input
                      id="price"
                      disabled={locked}
                      className={styles}
                      type="number"
                      min={0}
                      max={1000000}
                      step={1}
                      value={draft.price || ""}
                      placeholder="0"
                      onChange={(e) =>
                        update({ price: Number(e.target.value) })
                      }
                    />
                    <small className="text-secondary">
                      {locked
                        ? "Price is locked because students are enrolled."
                        : "Leave blank for free access. Paid courses require an administrator grant."}
                    </small>
                  </div>
                </Card>
              )}
              {step === 1 && (
                <div className="grid gap-4">
                  <h2 className="text-2xl">Curriculum</h2>
                  <p className="text-secondary text-sm">
                    Each module includes one text lesson and a practice
                    assignment. Only enrolled students see these materials.
                    {locked &&
                      " Module order and count are locked while students are enrolled."}
                  </p>
                  {modules.map((m, i) => (
                    <Card key={m.id} className="p-5 gap-4">
                      <button
                        aria-expanded={expanded === m.id}
                        className="flex gap-3 items-center text-left font-semibold"
                        onClick={() => expand(expanded === m.id ? "" : m.id)}
                      >
                        <span className="text-primary text-sm">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {m.title || "Untitled module"}
                        <ChevronDown className="ml-auto shrink-0" size={18} />
                      </button>
                      {expanded === m.id && (
                        <>
                          <Label htmlFor={m.id}>Module title</Label>
                          <Input
                            className={styles}
                            id={m.id}
                            maxLength={100}
                            value={m.title}
                            onChange={(e) =>
                              replace(i, { title: e.target.value })
                            }
                          />
                          <Label htmlFor="outcome">Learning outcome</Label>
                          <Input
                            className={styles}
                            id="outcome"
                            maxLength={240}
                            placeholder="Describe one skill students will learn"
                            value={m.outcome}
                            onChange={(e) =>
                              replace(i, { outcome: e.target.value })
                            }
                          />
                          <Label htmlFor="minutes">Duration in minutes</Label>
                          <Input
                            className={styles}
                            id="minutes"
                            type="number"
                            min={1}
                            max={600}
                            value={m.minutes || ""}
                            onChange={(e) =>
                              replace(i, { minutes: Number(e.target.value) })
                            }
                          />
                          <Label htmlFor="lesson">Lesson text</Label>
                          <Textarea
                            id="lesson"
                            className="min-h-52"
                            value={m.body}
                            maxLength={5000}
                            onChange={(e) =>
                              replace(i, { body: e.target.value })
                            }
                          />
                          <Label htmlFor="exercise">Practice assignment</Label>
                          <Textarea
                            id="exercise"
                            value={m.exercise}
                            maxLength={800}
                            onChange={(e) =>
                              replace(i, { exercise: e.target.value })
                            }
                          />
                          {!locked && (
                            <div className="flex gap-3">
                              <Button
                                variant="outline"
                                aria-label="Move up"
                                disabled={!i}
                                onClick={() => move(i, -1)}
                              >
                                <ArrowUp size={16} />
                              </Button>
                              <Button
                                variant="outline"
                                aria-label="Move down"
                                disabled={i === modules.length - 1}
                                onClick={() => move(i, 1)}
                              >
                                <ArrowDown size={16} />
                              </Button>
                              <Button
                                className="ml-auto text-destructive px-2"
                                variant="ghost"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "Remove this module from the draft?",
                                    )
                                  )
                                    update({
                                      modules: modules.filter(
                                        (n) => n.id !== m.id,
                                      ),
                                    });
                                }}
                              >
                                <Trash2 size={15} />
                                Remove
                              </Button>
                            </div>
                          )}
                        </>
                      )}
                    </Card>
                  ))}
                  {!locked && (
                    <Button
                      variant="outline"
                      disabled={modules.length >= 20}
                      onClick={add}
                    >
                      <Plus size={17} />
                      Add module
                    </Button>
                  )}
                </div>
              )}
              {step === 2 && (
                <Card className="p-6 gap-5">
                  <h2 className="text-2xl">Ready to publish?</h2>
                  <ul className="grid gap-3">
                    {checks.map((c) => (
                      <li
                        className="flex items-center gap-3 text-sm"
                        key={c.label}
                      >
                        {c.ready ? (
                          <CheckCircle2 size={18} className="text-teal-400" />
                        ) : (
                          <Circle size={18} className="text-secondary" />
                        )}
                        {c.label}
                      </li>
                    ))}
                  </ul>
                  <div className="border-t pt-5">
                    <h3>{draft.title || "Untitled course"}</h3>
                    <p className="text-secondary mt-2 whitespace-pre-wrap">
                      {draft.description}
                    </p>
                  </div>
                  {modules.map((m) => (
                    <details key={m.id} className="border-t pt-4">
                      <summary className="font-semibold break-words">
                        {m.title || "Untitled module"} · {m.minutes} min
                      </summary>
                      <p className="text-primary mt-3">{m.outcome}</p>
                      <p className="whitespace-pre-wrap mt-4">{m.body}</p>
                      <p className="text-secondary mt-4 whitespace-pre-wrap">
                        {m.exercise}
                      </p>
                    </details>
                  ))}
                </Card>
              )}
              <div className="flex gap-3 flex-wrap justify-between mt-5">
                {step > 0 && (
                  <Button variant="outline" onClick={() => navigate(step - 1)}>
                    Back
                  </Button>
                )}
                {step < 2 ? (
                  <Button
                    className="ml-auto"
                    onClick={() => navigate(step + 1)}
                  >
                    Continue <ArrowRight size={17} />
                  </Button>
                ) : (
                  <Button
                    disabled={!ready}
                    className="ml-auto"
                    onClick={() => ask("publish")}
                  >
                    <Send size={16} />
                    {meta.status === "Published"
                      ? "Publish changes"
                      : "Publish course"}
                  </Button>
                )}
              </div>
            </fieldset>
          </div>
          <aside className="grid gap-5 self-start min-w-0">
            <Card className="overflow-hidden py-0 gap-0">
              <Image
                alt=""
                priority
                width={560}
                height={315}
                src={"/" + draft.photo + ".jpg"}
                className="w-full aspect-video object-cover"
              />
              <div className="p-5 grid gap-2">
                <p className="text-primary text-sm">{draft.category}</p>
                <h3>{draft.title || "Your course title"}</h3>
                <p className="text-secondary text-sm">{lecturer}</p>
                <div className="flex gap-2 text-secondary text-sm items-center mt-1">
                  <Clock size={16} />
                  {duration(draft)} · {modules.length}{" "}
                  {modules.length === 1 ? "module" : "modules"}
                </div>
                <p className="border-t mt-2 pt-3 font-bold text-primary">
                  {draft.price
                    ? "LKR " + draft.price.toLocaleString("en-US")
                    : "Free"}
                </p>
              </div>
            </Card>
            {step === 0 && (
              <Card className="gap-4 p-5">
                <h3 className="text-base">Course cover</h3>
                <div className="grid grid-cols-3 gap-2">
                  {covers.map((photo, i) => (
                    <button
                      disabled={busy}
                      key={photo}
                      className="rounded-md overflow-hidden aria-pressed:ring-2 aria-pressed:ring-primary"
                      aria-label={"Cover " + (i + 1)}
                      aria-pressed={draft.photo === photo}
                      onClick={() => update({ photo })}
                    >
                      <Image
                        width={150}
                        height={86}
                        alt=""
                        src={"/" + photo + ".jpg"}
                        className="w-full aspect-video object-cover"
                      />
                    </button>
                  ))}
                </div>
              </Card>
            )}
            {meta.status !== "Draft" && (
              <Button
                variant="ghost"
                disabled={busy || dirty}
                onClick={() => {
                  if (
                    window.confirm(
                      "Discard all draft changes and reload the last published version?",
                    )
                  ) {
                    save("restore");
                  }
                }}
              >
                Restore published version
              </Button>
            )}
            {meta.slug && meta.status !== "Archived" && (
              <Button
                variant="ghost"
                disabled={busy || dirty}
                className="text-secondary"
                onClick={() =>
                  ask(meta.status === "Draft" ? "delete-draft" : "archive")
                }
              >
                {meta.status === "Draft" ? (
                  <>
                    <Trash2 size={16} />
                    Delete draft
                  </>
                ) : (
                  <>
                    <Archive size={16} />
                    Archive course
                  </>
                )}
              </Button>
            )}
          </aside>
        </div>
        <Dialog.Root
          open={!!confirm}
          onOpenChange={(v) => {
            if (!v) ask(undefined);
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/70" />
            <Dialog.Content className="fixed left-1/2 top-1/2 -translate-1/2 w-[min(92%,440px)] bg-panel border rounded-xl p-6">
              <Dialog.Title className="font-bold text-xl">
                {confirm === "publish"
                  ? "Publish to the catalog?"
                  : confirm === "archive"
                    ? "Archive course?"
                    : "Delete draft?"}
              </Dialog.Title>
              <Dialog.Description className="my-5 text-secondary">
                {confirm === "publish"
                  ? "The course outline will be public. Students with access will see your lessons and assignments."
                  : confirm === "archive"
                    ? "New enrollments will stop. Existing students keep access. You can publish again later."
                    : "This permanently deletes your unpublished course and all its modules."}
              </Dialog.Description>
              <div className="flex justify-end gap-3">
                <Dialog.Close asChild>
                  <Button variant="outline">Cancel</Button>
                </Dialog.Close>
                <Button onClick={() => confirm && save(confirm)}>
                  {confirm === "publish"
                    ? "Publish"
                    : confirm === "archive"
                      ? "Archive"
                      : "Delete"}
                </Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </main>
    </div>
  );
}
