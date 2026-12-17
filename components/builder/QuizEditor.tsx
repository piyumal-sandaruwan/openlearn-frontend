import { type Quiz, type Question, uid } from "@/lib/builder";
import { Numeric, Field, Select } from "./Fields";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Trash2, Plus, X } from "lucide-react";
export function QuizEditor({
  quiz,
  set,
}: {
  quiz: Quiz;
  set: (v: Quiz) => void;
}) {
  const qs = quiz.questions;
  const patch = (v: Partial<Quiz>) => set({ ...quiz, ...v });
  return (
    <div className="grid gap-4">
      <div className="grid sm:grid-cols-3 gap-3 items-end">
        <Numeric
          label="Pass (%)"
          value={quiz.pass}
          set={(pass) => patch({ pass })}
        />
        <Numeric
          label="Attempts"
          value={quiz.attempts}
          set={(attempts) => patch({ attempts })}
        />
        <Numeric
          label="Minutes (0 = off)"
          min={0}
          max={600}
          value={quiz.time}
          set={(time) => patch({ time })}
        />
      </div>
      {qs.map((q, i) => {
        const change = (v: Partial<Question>) =>
          patch({ questions: qs.map((x) => (x === q ? { ...q, ...v } : x)) });
        return (
          <div key={q.id} className="grid gap-3 p-4 bg-band border rounded-xl">
            <div className="flex items-center justify-between">
              <b>Question {i + 1}</b>
              <button
                aria-label="Delete question"
                onClick={() => {
                  if (confirm("Delete this question?"))
                    patch({ questions: qs.filter((x) => x !== q) });
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
            <Select
              label="Question type"
              value={q.type}
              options={["Single", "Multiple", "True or false"] as const}
              set={(type) =>
                change({
                  type,
                  correct: [],
                  options:
                    type === "True or false"
                      ? ["True", "False"]
                      : q.type === "True or false"
                        ? ["", ""]
                        : q.options,
                })
              }
            />
            <Field
              label="Question text"
              value={q.text}
              set={(text) => change({ text })}
              max={1000}
            />
            <p className="text-sm text-secondary">
              Select the correct {q.type === "Multiple" ? "answers" : "answer"}.
            </p>
            {q.options.map((o, j) => (
              <div key={j} className="flex items-center gap-3">
                <input
                  aria-label={"Correct " + (j + 1)}
                  className="size-4 accent-action"
                  type={q.type === "Multiple" ? "checkbox" : "radio"}
                  name={q.id}
                  checked={q.correct.includes(j)}
                  onChange={(e) =>
                    change({
                      correct:
                        q.type !== "Multiple"
                          ? [j]
                          : e.target.checked
                            ? [...q.correct, j]
                            : q.correct.filter((n) => n !== j),
                    })
                  }
                />
                <Input
                  aria-label={"Option " + (j + 1)}
                  maxLength={500}
                  readOnly={q.type === "True or false"}
                  value={o}
                  onChange={(e) =>
                    change({
                      options: q.options.map((x, k) =>
                        k === j ? e.target.value : x,
                      ),
                    })
                  }
                />
                {q.options.length > 2 && (
                  <button
                    aria-label="Remove option"
                    onClick={() =>
                      change({
                        options: q.options.filter((_, k) => j !== k),
                        correct: q.correct
                          .filter((n) => n !== j)
                          .map((n) => (n > j ? n - 1 : n)),
                      })
                    }
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            {q.type !== "True or false" && q.options.length < 10 && (
              <Button
                variant="ghost"
                onClick={() => change({ options: [...q.options, ""] })}
              >
                Add option
              </Button>
            )}
            <Numeric
              label="Marks"
              value={q.marks}
              set={(marks) => change({ marks })}
            />
            <Field
              label="Answer explanation (private)"
              value={q.explanation}
              max={1500}
              set={(explanation) => change({ explanation })}
            />
          </div>
        );
      })}
      <Button
        variant="outline"
        disabled={qs.length >= 100}
        onClick={() =>
          patch({
            questions: [
              ...qs,
              {
                id: uid(),
                text: "",
                options: ["", ""],
                correct: [],
                marks: 1,
                type: "Single",
                explanation: "",
              },
            ],
          })
        }
      >
        <Plus size={16} />
        Add question
      </Button>
    </div>
  );
}
