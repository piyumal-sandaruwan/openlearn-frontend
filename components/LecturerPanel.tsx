"use client";
import { statuses, type CourseRevision } from "@/lib/builder";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "radix-ui";
import {
  BookOpen,
  Users,
  CheckCircle2,
  Presentation,
  Search,
  Pencil,
  Plus,
  X,
  ArrowUpRight,
  BookOpenText,
} from "lucide-react";
import { AcademicArt } from "./AcademicArt";
import { Card } from "./ui/card";
import { Progress } from "./ui/progress";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { api } from "@/lib/api";
import type { TeachingCourse } from "@/lib/server/teaching";

function CourseEditor({
  course,
  onSaved,
}: {
  course: TeachingCourse;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [original, setOriginal] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = value.trim().length >= 10 && value.length <= 600;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    try {
      await api("edit", {
        slug: course.slug,
        description: value.trim(),
        expected: original,
      });
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your changes.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (next) {
          setValue(course.description);
          setOriginal(course.description);
          setError("");
        }
        setOpen(next);
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="outline"
          className="h-10 px-4"
          aria-label={"Edit " + course.title}
        >
          <Pencil size={15} />
          Edit
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70" />
        <Dialog.Content className="fixed w-[min(94%,520px)] max-h-[90dvh] overflow-auto z-50 left-1/2 top-1/2 -translate-1/2 border rounded-xl bg-panel p-6 shadow-xl">
          <Dialog.Close
            disabled={busy}
            aria-label="Close"
            className="absolute right-5 top-6"
          >
            <X size={20} />
          </Dialog.Close>
          <Dialog.Title className="text-xl font-semibold mr-8">
            Edit course description
          </Dialog.Title>
          <Dialog.Description className="text-secondary mt-2 text-sm">
            {course.title}
          </Dialog.Description>
          <form onSubmit={save} className="mt-6 grid gap-3">
            <Label htmlFor="description">Public description</Label>
            <Textarea
              id="description"
              value={value}
              required
              minLength={10}
              maxLength={600}
              disabled={busy}
              onChange={(e) => setValue(e.target.value)}
              aria-describedby="description-help"
              aria-invalid={!valid}
            />
            <div
              id="description-help"
              className="flex justify-between gap-3 text-xs text-secondary"
            >
              <span>
                {valid
                  ? "Changes appear immediately on the public course page."
                  : "Enter at least 10 characters."}
              </span>
              <span>{value.length}/600</span>
            </div>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2 mt-4">
              <Dialog.Close asChild>
                <Button variant="ghost" type="button" disabled={busy}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button disabled={!valid || busy || value.trim() === original}>
                {busy ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function LecturerPanel({
  name,
  mine,
  courses,
}: {
  name: string;
  mine: boolean;
  courses: TeachingCourse[];
}) {
  const router = useRouter();
  const [query, search] = useState("");
  const [saved, setSaved] = useState("");
  const [filter, choose] = useState("All statuses"),
    [error, warn] = useState("");
  async function mutate(c: TeachingCourse, action: string) {
    if (
      action === "archive" &&
      !confirm("Archive " + c.title + "? Existing students retain access.")
    )
      return;
    try {
      const result = await api<CourseRevision>(action, {
        slug: c.slug,
        version: c.version,
      });
      if (action === "duplicate")
        location.assign("/dashboard/lecturer/builder/" + result.slug);
      else router.refresh();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  const filtered = courses.filter(
    (c) =>
      (filter === "All statuses" || (c.status ?? "Published") === filter) &&
      (c.title + " " + c.category)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const total = courses.reduce((sum, c) => sum + c.enrollments, 0);
  const completed = courses.reduce((sum, c) => sum + c.completed, 0);
  return (
    <>
      {!mine && (
        <>
          <Card className="relative overflow-hidden bg-[#0c1a38] border-blue-900/60 px-6 sm:px-9 py-8 gap-3">
            <div className="flex gap-2 text-primary text-sm items-center font-medium">
              <Presentation size={20} />
              Lecturer dashboard
            </div>
            <h1 className="text-3xl sm:text-4xl tracking-tight font-bold break-words sm:max-w-[65%]">
              Welcome, {name.split(" ")[0]}
            </h1>
            <p className="text-secondary sm:max-w-[65%]">
              Track student progress and update your courses.
            </p>
            <div className="absolute hidden sm:block w-[29%] max-w-[240px] right-[4%] top-1/2 -translate-y-1/2">
              <AcademicArt />
            </div>
          </Card>
          <div className="grid grid-cols-3 gap-2 sm:gap-5 mt-5">
            {[BookOpen, Users, CheckCircle2].map((Icon, i) => (
              <Card
                key={i}
                className="p-2.5 sm:p-5 gap-2 sm:gap-4 sm:flex-row sm:items-center"
              >
                <Icon
                  className={i === 2 ? "text-teal-400" : "text-primary"}
                  size={24}
                />
                <div>
                  <p className="text-2xl font-semibold">
                    {[courses.length, total, completed][i]}
                  </p>
                  <p className="text-xs sm:text-sm text-secondary">
                    {["Courses", "Enrollments", "Completed"][i]}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
      <section className={mine ? "" : "mt-9"}>
        <div className="flex flex-wrap gap-4 justify-between items-center mb-5">
          {mine ? (
            <h1 className="text-3xl font-bold tracking-tight">My courses</h1>
          ) : (
            <h2 className="text-2xl">My courses</h2>
          )}
          <div className="flex gap-3 items-center flex-wrap">
            {!!courses.length && (
              <select
                aria-label="Filter status"
                className="bg-panel rounded-lg p-2 text-sm border"
                value={filter}
                onChange={(e) => choose(e.target.value)}
              >
                {["All statuses", ...statuses].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
            {!!courses.length && (
              <div className="relative w-full sm:w-72">
                <Search
                  className="absolute top-3 left-3 text-secondary"
                  size={17}
                />
                <Input
                  className="pl-10 h-10 bg-panel rounded-[10px]"
                  type="search"
                  aria-label="Search my courses"
                  placeholder="Search my courses"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </div>
            )}
          </div>
          <Button asChild>
            <Link href="/dashboard/lecturer/builder/new">
              <Plus size={17} />
              Create course
            </Link>
          </Button>
        </div>
        {error && <p role="alert">{error}</p>}
        {saved && (
          <p
            role="status"
            className="mb-4 text-sm text-teal-300 flex gap-2 items-center"
          >
            <CheckCircle2 size={18} />
            Description updated for {saved}.
          </p>
        )}
        {!courses.length ? (
          <Card className="p-9 items-center text-center gap-3">
            <BookOpenText size={36} className="text-primary" />
            <h3>No assigned courses yet</h3>
            <p className="max-w-md text-secondary">
              Create your first course or ask an administrator to assign one to
              your lecturer account. Share the account ID below when requesting
              an assignment.
            </p>
            <Button asChild className="mt-3">
              <Link href="/#courses">Explore courses</Link>
            </Button>
          </Card>
        ) : !filtered.length ? (
          <div className="py-10 text-center">
            <p>No matching courses</p>
            <Button
              variant="ghost"
              className="text-primary"
              onClick={() => {
                search("");
                choose("All statuses");
              }}
            >
              Clear search
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {filtered.map((c) => {
              const percent = c.enrollments
                ? Math.round((100 * c.progress) / (c.enrollments * c.modules))
                : 0;
              return (
                <Card
                  key={c.slug}
                  className="p-4 sm:p-5 gap-5 xl:gap-7 grid sm:grid-cols-[140px_1fr] xl:grid-cols-[140px_minmax(0,1fr)_135px_auto] items-center"
                >
                  <Image
                    alt=""
                    width={320}
                    height={180}
                    className="aspect-video w-full object-cover rounded-[10px]"
                    src={"/" + c.photo + ".jpg"}
                  />
                  <div>
                    <p className="text-primary text-xs font-medium mb-1.5">
                      {c.category}{" "}
                      {c.status && (
                        <span className="ml-2 text-secondary">
                          · {c.status}
                          {c.unpublished ? " · Draft changes" : ""}
                        </span>
                      )}
                    </p>
                    <h3 className="text-lg leading-snug break-words">
                      <Link
                        className="hover:text-primary"
                        href={
                          (c.status && c.status !== "Published"
                            ? "/dashboard/lecturer/builder/"
                            : "/courses/") + c.slug
                        }
                      >
                        {c.title || "Untitled course"}
                        <ArrowUpRight
                          aria-hidden
                          className="inline ml-1 text-secondary"
                          size={16}
                        />
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm text-secondary">
                      {c.moduleCount ?? c.modules} modules · {c.lessons} lessons{" "}
                      {c.updated &&
                        " · " + new Date(c.updated).toLocaleDateString()}
                      <br />
                      {c.enrollments} enrolled · {c.completed} completed
                    </p>
                  </div>
                  <div className="sm:col-span-2 sm:col-start-1 xl:col-span-1 xl:col-start-auto row-start-auto sm:row-start-2 xl:row-start-auto sm:mr-44 xl:mr-0">
                    <div className="flex items-center justify-between gap-2 text-sm mb-2">
                      <span className="text-secondary">Avg. progress</span>
                      <span>{c.enrollments ? percent + "%" : "—"}</span>
                    </div>
                    <Progress
                      value={percent}
                      aria-label={"Average progress for " + c.title}
                    />
                  </div>
                  <div className="sm:col-start-2 sm:row-start-2 sm:justify-self-end xl:col-start-auto xl:row-start-auto">
                    {c.status ? (
                      <div className="grid grid-cols-2 gap-2 text-sm text-primary">
                        <Link href={"/dashboard/lecturer/builder/" + c.slug}>
                          Edit
                        </Link>
                        <Link
                          href={
                            "/dashboard/lecturer/builder/" +
                            c.slug +
                            "?preview=1"
                          }
                        >
                          Preview
                        </Link>
                        <button
                          className="text-left"
                          onClick={() => mutate(c, "duplicate")}
                        >
                          Duplicate
                        </button>
                        {c.live &&
                          c.status !== "Archived" &&
                          c.status !== "Pending Review" && (
                            <button onClick={() => mutate(c, "archive")}>
                              Archive
                            </button>
                          )}
                      </div>
                    ) : (
                      <CourseEditor
                        course={c}
                        onSaved={() => {
                          setSaved(c.title);
                          router.refresh();
                        }}
                      />
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        {courses.length > 0 && (
          <p className="text-sm text-secondary mt-5">
            Progress is based on practice modules students mark complete.
            Completing every module counts as one completed enrollment.
          </p>
        )}
      </section>
    </>
  );
}
