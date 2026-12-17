"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { safeLink, mediaUrl, type Lesson, type Question } from "@/lib/builder";
import { Button } from "../ui/button";
import { Asset } from "./Media";
import { Formatted, Modal } from "./Fields";
type StudentLesson = Omit<Lesson, "quiz"> & {
  quiz?: {
    pass: number;
    time: number;
    attempts: number;
    questions: Omit<Question, "correct" | "explanation">[];
  };
};
export type Delivery = {
  done: string[];
  units: StudentLesson[][];
  details: string;
  outcomes: string;
  certificateEligible: boolean;
};
function Assessment({
  lesson,
  slug,
}: {
  lesson: StudentLesson;
  slug?: string;
}) {
  const [answers, set] = useState<Record<string, number[]>>({}),
    [started, start] = useState(!slug),
    [notice, tell] = useState(""),
    [busy, wait] = useState(false);
  const q = lesson.quiz!;
  async function attempt() {
    wait(true);
    try {
      const res = await api<{
        passed?: boolean;
        score?: number;
        started?: number;
        pass?: number;
      }>("assess", {
        slug,
        lesson: lesson.id,
        answers: started
          ? q.questions.map((x) => answers[x.id] ?? [])
          : undefined,
      });
      start(!!res.started);
      tell(
        res.started
          ? "Pass mark " +
              res.pass +
              "%" +
              (q.time
                ? " · Ends " +
                  new Date(res.started + q.time * 60000).toLocaleTimeString()
                : "")
          : (res.score === undefined ? "" : res.score + "% · ") +
              (res.passed ? "Passed" : "Try again"),
      );
    } catch (e) {
      tell((e as Error).message);
      start(false);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="grid gap-4">
      <span className="text-sm text-secondary">
        {q.attempts} attempts · {q.time ? q.time + " min" : "Untimed"}
      </span>
      {started &&
        q.questions.map((item) => (
          <fieldset key={item.id} className="grid gap-2">
            <legend className="mb-2 font-semibold">
              {item.text} ({item.marks})
            </legend>
            {item.options.map((x, j) => (
              <label key={j} className="flex items-center gap-2">
                <input
                  type={item.type === "Multiple" ? "checkbox" : "radio"}
                  name={item.id}
                  checked={answers[item.id]?.includes(j) ?? false}
                  onChange={(e) => {
                    const prior = answers[item.id] ?? [];
                    set({
                      ...answers,
                      [item.id]:
                        item.type !== "Multiple"
                          ? [j]
                          : e.target.checked
                            ? [...prior, j]
                            : prior.filter((x) => x !== j),
                    });
                  }}
                />
                {x}
              </label>
            ))}
          </fieldset>
        ))}
      {slug && (
        <Button disabled={busy} onClick={attempt}>
          {started ? "Submit answers" : "Start attempt"}
        </Button>
      )}
      <p role="status">{notice}</p>
    </div>
  );
}
export function Viewer({
  units,
  slug,
  next,
}: {
  units: StudentLesson[][];
  slug?: string;
  next?: (id: string) => void;
}) {
  const list = units.flat();
  const [id, pick] = useState(list[0]?.id);
  const l = list.find((x) => x.id === id) ?? list[0];
  if (!l) return <p className="text-secondary">No lessons available yet.</p>;
  return (
    <div className="grid gap-4 min-w-0 break-words">
      <select
        className="w-full bg-band border rounded-lg p-3 min-w-0"
        aria-label="Choose lesson"
        value={l.id}
        onChange={(e) => pick(e.target.value)}
      >
        {list.map((x) => (
          <option key={x.id} value={x.id}>
            {x.title || x.kind} · {x.minutes} min
          </option>
        ))}
      </select>
      <h3>{l.title}</h3>
      {l.file && <Asset asset={l.file} />}
      <Formatted text={l.body} />
      {l.assignment && (
        <p className="whitespace-pre-wrap">{l.assignment.instructions}</p>
      )}
      {safeLink(l.url) && (
        <a
          className="underline text-primary"
          target="_blank"
          rel="noopener noreferrer"
          href={l.url}
        >
          Open link
        </a>
      )}
      {l.quiz && <Assessment key={l.id} lesson={l} slug={slug} />}
      {l.resources.map((r) => (
        <a
          key={r.id}
          href={mediaUrl(r.id) + "&download"}
          className="underline text-primary"
        >
          {r.name}
        </a>
      ))}
      {next && (
        <Button variant="outline" onClick={() => next(l.id)}>
          Mark lesson complete
        </Button>
      )}
    </div>
  );
}
export function FreePreview({ slug }: { slug: string }) {
  const [units, set] = useState<Delivery["units"]>(),
    [error, warn] = useState("");
  return (
    <>
      <Button
        variant="outline"
        onClick={async () => {
          try {
            set((await api<Delivery>("preview", { slug })).units);
          } catch (e) {
            warn((e as Error).message);
          }
        }}
      >
        Free preview
      </Button>
      {error && <p role="alert">{error}</p>}
      {units && (
        <Modal title="Free preview" close={() => set(undefined)}>
          <Viewer units={units} />
        </Modal>
      )}
    </>
  );
}
