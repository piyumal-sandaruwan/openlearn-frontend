"use client";
import { useState, useEffect, useRef, useEffectEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Save,
  Send,
  Undo2,
  Redo2,
  CloudCheck,
  Check,
} from "lucide-react";
import { Logo } from "./Header";
import { Button } from "./ui/button";
import { api } from "@/lib/api";
import {
  emptyDraft,
  checklist,
  type Draft,
  type EditorState,
  type CourseModule,
  type CourseRevision,
  type ReviewFeedback,
} from "@/lib/builder";
import { Curriculum } from "./builder/Curriculum";
import { Basics, Options, Review } from "./builder/Steps";
import { Formatted, Modal } from "./builder/Fields";
import { Viewer } from "./builder/Viewer";
const steps = [
  "Basic information",
  "Curriculum",
  "Pricing",
  "Course settings",
  "Review & submit",
];
const home = "/dashboard/lecturer?view=courses";
export function CourseBuilder({
  initial,
  lecturer,
}: {
  initial?: EditorState;
  lecturer: string;
}) {
  const [revision, setRevision] = useState<CourseRevision & ReviewFeedback>(
    initial ?? {
      slug: "",
      version: 0,
      status: "Draft",
      live: false,
      feedback: "",
    },
  );
  const [d, set] = useState<Draft>(initial?.draft ?? emptyDraft()),
    [saved, remember] = useState(d),
    [error, warn] = useState(""),
    [busy, wait] = useState(""),
    [step, go] = useState(0),
    [preview, view] = useState(false);
  const [past, undo] = useState<CourseModule[][]>([]),
    [future, redo] = useState<CourseModule[][]>([]);
  const pending = revision.status === "Pending Review",
    archived = revision.status === "Archived",
    readonly = pending || archived,
    locked = !!initial?.locked;
  const dirty = d !== saved,
    working = useRef(false);
  function change(patch: Partial<Draft>) {
    warn("");
    set({ ...d, ...patch });
  }
  async function perform(action: string) {
    if (working.current) return;
    working.current = true;
    wait(action);
    warn("");
    try {
      const result = await api<CourseRevision & ReviewFeedback>(action, {
        slug: revision.slug,
        version: revision.version,
        ...(["save-draft", "submit"].includes(action) ? { draft: d } : {}),
      });
      if (action === "delete-draft") {
        location.replace(home);
        return;
      }
      if (!revision.slug)
        history.replaceState(
          null,
          "",
          "/dashboard/lecturer/builder/" + result.slug,
        );
      setRevision(result);
      remember(d);
      if (action === "restore") location.reload();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      working.current = false;
      wait("");
    }
  }
  const autosave = useEffectEvent(() => {
    void perform("save-draft");
  });
  useEffect(() => {
    if (!dirty || readonly || busy || error) return;
    const timer = setTimeout(autosave, 1400);
    return () => clearTimeout(timer);
  }, [dirty, readonly, busy, error, d]);
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty || busy === "submit") e.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty, busy]);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("preview"))
      requestAnimationFrame(() => view(true));
  }, []);
  function navigate(n: number) {
    go(n);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const valid = checklist(d).every((x) => x.ready);
  return (
    <div className="[&_button:disabled]:opacity-50 [&_button:disabled]:cursor-not-allowed pb-12">
      <header className="border-b bg-band">
        <div className="wrap py-5 flex flex-wrap items-center gap-4">
          <div
            onClickCapture={(e) => {
              if (dirty && !confirm("Leave with unsaved changes?")) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            <Logo />
          </div>
          <div className="sm:border-l sm:pl-5 min-w-0 flex-1">
            <p className="truncate font-semibold">
              {d.title || "Untitled course"}
            </p>
            <div className="text-xs text-secondary flex gap-2 items-center">
              {revision.status}
              <span role="status" className="flex gap-1 items-center">
                {busy ? (
                  "Saving…"
                ) : error ? (
                  "Save failed"
                ) : dirty ? (
                  "Unsaved"
                ) : revision.slug ? (
                  <>
                    <CloudCheck size={14} />
                    Saved
                  </>
                ) : (
                  ""
                )}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {!readonly && (
              <Button
                variant="ghost"
                disabled={!!busy}
                className="px-2"
                onClick={() => perform("save-draft")}
              >
                <Save size={16} />
                Save draft
              </Button>
            )}
            <Button
              variant="outline"
              className="px-3"
              onClick={() => view(true)}
            >
              <Eye size={16} />
              Preview as student
            </Button>
            {!readonly && (
              <Button
                disabled={!!busy}
                className="px-4"
                onClick={() => navigate(4)}
              >
                <Send size={15} />
                Submit for review
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="flex flex-wrap items-center justify-between my-6 gap-3">
          <a
            href={home}
            className="inline-flex gap-2 text-sm items-center text-secondary hover:text-primary"
          >
            <ArrowLeft size={16} />
            My courses
          </a>
          <span className="text-sm text-secondary">
            Course builder · {lecturer}
          </span>
        </div>
        <nav
          aria-label="Course steps"
          className="grid grid-cols-5 border-b mb-7"
        >
          {steps.map((name, i) => (
            <button
              key={name}
              aria-current={step === i ? "step" : undefined}
              aria-label={name}
              onClick={() => navigate(i)}
              className={
                "flex items-center justify-center gap-2 pb-4 text-sm font-medium border-b-2 " +
                (step === i
                  ? "border-primary text-primary"
                  : "border-transparent text-secondary hover:text-white")
              }
            >
              <span
                className={
                  "size-7 rounded-full grid place-items-center text-xs " +
                  (step === i ? "bg-action text-white" : "bg-raised")
                }
              >
                {i < step ? <Check size={15} /> : i + 1}
              </span>
              <span className="hidden lg:block">{name}</span>
            </button>
          ))}
        </nav>
        {error && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-xl bg-panel text-destructive"
          >
            {error}{" "}
            <button className="underline" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        )}
        {revision.feedback && (
          <p className="mb-5 bg-panel p-4 rounded-xl text-amber-200 break-words">
            Admin feedback · {revision.feedback}
          </p>
        )}
        {locked && (
          <p className="text-secondary mb-4">
            Students are enrolled. The price and module sequence are locked.
          </p>
        )}
        {revision.live && !archived && (
          <p className="mb-4 text-primary text-sm">
            Students see the approved version until a revision is approved.
          </p>
        )}
        {readonly && (
          <div className="mb-4 flex items-center flex-wrap gap-3">
            {pending
              ? "This submission is with an administrator."
              : "This course is archived."}
            <Button
              variant="outline"
              disabled={!!busy}
              onClick={() => {
                if (
                  confirm(
                    pending
                      ? "Withdraw this submission?"
                      : "Restore the last approved version and discard draft edits?",
                  )
                )
                  perform(pending ? "withdraw" : "restore");
              }}
            >
              {pending ? "Withdraw submission" : "Restore course"}
            </Button>
          </div>
        )}
        <div className="flex justify-between items-center mb-5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {steps[step]}
          </h1>
          {step === 1 && !readonly && (
            <div className="flex gap-3">
              <button
                aria-label="Undo"
                disabled={!past.length || !!busy}
                onClick={() => {
                  redo([...future, d.modules]);
                  change({ modules: past.at(-1) });
                  undo(past.slice(0, -1));
                }}
              >
                <Undo2 size={19} />
              </button>
              <button
                aria-label="Redo"
                disabled={!future.length || !!busy}
                onClick={() => {
                  undo([...past, d.modules]);
                  change({ modules: future.at(-1) });
                  redo(future.slice(0, -1));
                }}
              >
                <Redo2 size={19} />
              </button>
            </div>
          )}
        </div>
        <fieldset
          className="min-w-0"
          disabled={
            (readonly && step !== 1) || (!!busy && busy !== "save-draft")
          }
        >
          {step === 0 ? (
            <Basics d={d} change={change} />
          ) : step === 1 ? (
            readonly ? (
              <Viewer units={d.modules.map((m) => m.lessons)} />
            ) : (
              <Curriculum
                modules={d.modules}
                set={(modules) => {
                  undo([...past.slice(-39), d.modules]);
                  redo([]);
                  change({ modules });
                }}
                locked={locked}
              />
            )
          ) : step === 4 ? (
            <Review d={d} />
          ) : (
            <Options d={d} change={change} step={step} locked={locked} />
          )}
        </fieldset>
        <div className="flex items-center justify-between flex-wrap gap-4 pt-6 mt-7 border-t">
          <Button
            disabled={!step}
            variant="outline"
            onClick={() => navigate(step - 1)}
          >
            <ArrowLeft size={15} />
            Back
          </Button>
          {step < 4 ? (
            <Button onClick={() => navigate(step + 1)}>
              Continue
              <ArrowRight size={16} />
            </Button>
          ) : (
            !readonly && (
              <Button
                disabled={!valid || !!busy}
                onClick={() => {
                  if (
                    confirm("Submit this revision for administrator approval?")
                  )
                    perform("submit");
                }}
              >
                Submit for approval
              </Button>
            )
          )}
        </div>
        {revision.slug && !readonly && (
          <div className="flex gap-5 mt-6 text-sm text-secondary">
            {revision.live ? (
              <>
                <button
                  disabled={!!busy || dirty}
                  onClick={() => {
                    if (confirm("Archive this course?")) perform("archive");
                  }}
                >
                  Archive course
                </button>
                {revision.status !== "Published" && (
                  <button
                    disabled={!!busy || dirty}
                    onClick={() => {
                      if (
                        confirm("Discard edits and restore approved content?")
                      )
                        perform("restore");
                    }}
                  >
                    Discard revision
                  </button>
                )}
              </>
            ) : (
              <button
                disabled={!!busy || dirty}
                className="text-destructive"
                onClick={() => {
                  if (confirm("Delete this draft permanently?"))
                    perform("delete-draft");
                }}
              >
                Delete draft
              </button>
            )}
          </div>
        )}
      </main>
      {preview && (
        <Modal title="Student preview" close={() => view(false)}>
          <h3>{d.title}</h3>
          <p>{d.description}</p>
          <Formatted text={d.details} />
          <p className="whitespace-pre-wrap">{d.outcomes}</p>
          <Viewer
            units={d.modules.map((m) => m.lessons.filter((l) => l.visible))}
          />
        </Modal>
      )}
    </div>
  );
}
