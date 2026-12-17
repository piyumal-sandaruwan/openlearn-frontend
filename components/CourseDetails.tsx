import { FreePreview, Viewer, type Delivery } from "./builder/Viewer";
import { Modal } from "./builder/Fields";
import type { LessonSummary } from "@/lib/courses";
import { LockKeyhole, FileText, CirclePlay, ClipboardList } from "lucide-react";
import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { api } from "@/lib/api";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock,
  GraduationCap,
  Medal,
  MonitorPlay,
  Star,
} from "lucide-react";
import { Course } from "@/lib/courses";
import { price } from "./Catalog";
import { Button } from "./ui/button";

function Enrollment({
  course: c,
  access,
  student,
}: {
  course: Course;
  access: boolean;
  student: boolean;
}) {
  const [error, setError] = useState("");
  return (
    <aside className="lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24 self-start rounded-xl overflow-hidden border bg-panel">
      <Image
        priority
        src={"/" + c.photo + ".jpg"}
        alt=""
        width={800}
        height={450}
        sizes="(min-width:1024px) 400px, 90vw"
        className="w-full aspect-video object-cover"
      />
      <div className="p-6">
        <p className="text-3xl font-bold tracking-tight">{price(c)}</p>
        <div className="my-5">
          {access ? (
            <Button asChild className="w-full">
              <Link href="/dashboard">
                Open dashboard <ArrowRight size={18} />
              </Link>
            </Button>
          ) : c.price ? (
            <p className="text-secondary text-sm">
              Paid access requires confirmation by OpenLearn. Sign in to view
              courses granted to you.
            </p>
          ) : student ? (
            <Button
              className="w-full"
              onClick={async () => {
                try {
                  await api("enroll", { slug: c.slug });
                  window.location.assign("/dashboard");
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Enroll for free
            </Button>
          ) : (
            <Button className="w-full" asChild>
              <Link href="/sign-in">Sign in to enroll</Link>
            </Button>
          )}
          {student && c.previews && !access && <FreePreview slug={c.slug} />}
          {error && <p role="alert">{error}</p>}
        </div>
        <ul className="grid gap-4 text-sm text-secondary border-t pt-5">
          {[MonitorPlay, Clock, Medal].map((Icon, i) => (
            <li key={i} className="flex items-center gap-3">
              <Icon className="text-primary" size={19} />
              {
                [
                  c.lessons +
                    (c.lessons === 1
                      ? " on-demand lesson"
                      : " on-demand lessons"),
                  "Learn at your own pace",
                  c.certificate === false
                    ? "Practice course"
                    : "Certificate of completion",
                ][i]
              }
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
function LessonDialog({
  course,
  student,
  access,
  item,
  index,
  close,
}: {
  course: Course;
  student: boolean;
  access: boolean;
  item: LessonSummary;
  index: number;
  close: () => void;
}) {
  const [data, setData] = useState<Delivery & { assignments: string[] }>();
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const allowed = student && (access || !!item.preview);
  useEffect(() => {
    if (!allowed) return;
    let active = true;
    api<Delivery & { assignments: string[] }>(access ? "content" : "preview", {
      slug: course.slug,
    })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [allowed, access, course.slug]);
  const lesson = data?.units?.[index]?.find((l) => l.id === item.id);
  return (
    <Modal title={item.title} close={close}>
      <p className="text-primary text-sm">
        {course.modules[index].title} · {item.kind}
      </p>
      {error ? (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      ) : !allowed ? (
        <>
          <p>{course.modules[index].outcome}</p>
          {!student ? (
            <Button asChild>
              <Link href="/sign-in">Sign in as a student</Link>
            </Button>
          ) : course.price ? (
            <p className="text-secondary">
              This lesson requires confirmed paid access to the course.
            </p>
          ) : (
            <Button
              disabled={busy}
              onClick={async () => {
                wait(true);
                try {
                  await api("enroll", { slug: course.slug });
                  location.reload();
                } catch (e) {
                  warn(e instanceof Error ? e.message : "Enrollment failed.");
                } finally {
                  wait(false);
                }
              }}
            >
              Enroll for free
            </Button>
          )}
        </>
      ) : !data ? (
        <p role="status">Loading lesson…</p>
      ) : !item.id ? (
        <>
          <p>{course.modules[index].outcome}</p>
          <div className="rounded-xl border p-4 bg-band">
            <h3>Module practice assignment</h3>
            <p className="mt-2">{data.assignments[index]}</p>
          </div>
        </>
      ) : lesson ? (
        <Viewer units={[[lesson]]} slug={access ? course.slug : undefined} />
      ) : (
        <p>
          This lesson is locked. Check the release date or complete earlier
          lessons in your dashboard.
        </p>
      )}
      {access && (
        <Button variant="outline" asChild>
          <Link href="/dashboard">
            Continue in dashboard <ArrowRight size={16} />
          </Link>
        </Button>
      )}
    </Modal>
  );
}
function Curriculum({
  course: c,
  student,
  access,
}: {
  course: Course;
  student: boolean;
  access: boolean;
}) {
  const [open, setOpen] = useState<number[]>([]);
  const [selected, pick] = useState<{ item: LessonSummary; index: number }>();
  const all = open.length === c.modules.length;
  return (
    <section id="curriculum" className="mt-10 scroll-mt-5">
      <h2>Course curriculum</h2>
      <div className="flex justify-between items-center gap-2 my-4 text-sm text-secondary">
        <span>
          {c.modules.length} {c.modules.length === 1 ? "module" : "modules"} ·{" "}
          {c.lessons} {c.lessons === 1 ? "lesson" : "lessons"} · {c.duration}
        </span>
        <button
          className="text-primary font-semibold shrink-0"
          onClick={() => setOpen(all ? [] : c.modules.map((_, i) => i))}
        >
          {all ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <div className="rounded-xl border overflow-hidden divide-y">
        {c.modules.map((m, i) => {
          const expanded = open.includes(i);
          const count = m.items?.length ?? 0;
          return (
            <div key={i}>
              <h3>
                <button
                  aria-expanded={expanded}
                  aria-controls={"module-" + i}
                  onClick={() =>
                    setOpen(
                      expanded ? open.filter((t) => t !== i) : [...open, i],
                    )
                  }
                  className="flex items-center gap-3 w-full text-left text-base bg-panel hover:bg-raised p-4 focus-visible:outline-offset-[-3px]"
                >
                  <span className="text-primary text-sm">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {m.title}
                  <span className="ml-auto text-secondary font-normal text-sm whitespace-nowrap">
                    {count} {count === 1 ? "lesson" : "lessons"}
                  </span>
                  <ChevronDown
                    size={18}
                    className={"shrink-0 " + (expanded ? "rotate-180" : "")}
                  />
                </button>
              </h3>
              <div
                hidden={!expanded}
                id={"module-" + i}
                className="text-secondary"
              >
                <p className="px-5 py-3 text-sm">{m.outcome}</p>
                <ol className="divide-y border-y">
                  {m.items?.map((item, j) => {
                    const Icon =
                      item.kind === "Video Lesson"
                        ? CirclePlay
                        : item.kind === "Quiz" ||
                            item.kind === "Final Assessment"
                          ? ClipboardList
                          : FileText;
                    return (
                      <li key={item.id ?? j}>
                        <button
                          aria-haspopup="dialog"
                          className="flex items-center w-full gap-3 px-5 py-3 text-left text-sm text-white hover:bg-raised hover:text-primary focus-visible:outline-offset-[-3px]"
                          onClick={() => pick({ item, index: i })}
                        >
                          <Icon className="text-primary shrink-0" size={17} />
                          <span className="text-secondary tabular-nums">
                            {i + 1}.{j + 1}
                          </span>
                          <span className="flex-1 min-w-0 break-words">
                            {item.title}
                          </span>
                          {item.preview && (
                            <span className="text-primary text-xs">
                              Preview
                            </span>
                          )}
                          {item.minutes && (
                            <span className="text-secondary text-xs">
                              {item.minutes}m
                            </span>
                          )}
                          {!access && !item.preview ? (
                            <LockKeyhole
                              aria-label="Enrollment required"
                              size={15}
                              className="text-secondary shrink-0"
                            />
                          ) : (
                            <ChevronRight size={16} />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {!access && (
                  <p className="px-5 py-3 text-xs">
                    Practice assignments are available in your dashboard after
                    enrollment.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {selected && (
        <LessonDialog
          {...selected}
          course={c}
          student={student}
          access={access}
          close={() => pick(undefined)}
        />
      )}
    </section>
  );
}
export function CourseDetails({
  course: c,
  access,
  student,
}: {
  course: Course;
  access: boolean;
  student: boolean;
}) {
  return (
    <main className="border-b">
      <div className="wrap py-8 lg:pb-20">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-sm text-secondary mb-8 lg:mb-12 flex-wrap"
        >
          <Link href="/">Home</Link>
          <ChevronRight size={14} />
          <Link href="/#courses">Courses</Link>
          <ChevronRight size={14} />
          <Link
            className="text-primary"
            href={"/?category=" + encodeURIComponent(c.category) + "#courses"}
          >
            {c.category}
          </Link>
        </nav>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_34%] gap-y-9 lg:gap-x-[7%]">
          <section className="border-b pb-8">
            <h1 className="text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.1] tracking-[-0.04em] font-bold text-balance">
              {c.title}
            </h1>
            <p className="text-lg leading-relaxed mt-5 text-secondary max-w-[60ch]">
              {c.description}
            </p>
            <div className="flex flex-wrap gap-x-6 gap-y-3 my-6 text-sm font-medium">
              {c.reviews > 0 ? (
                <span className="inline-flex gap-1.5 items-center">
                  <Star size={17} className="fill-amber-400 text-amber-400" />
                  {c.rating}{" "}
                  <span className="text-secondary">({c.reviews} reviews)</span>
                </span>
              ) : (
                <span className="text-secondary">No reviews yet</span>
              )}
              <span className="inline-flex gap-2 items-center">
                <ChartNoAxesColumn size={18} className="text-primary" />
                {c.level}
              </span>
              <span className="inline-flex gap-2 items-center">
                <Clock size={17} className="text-primary" />
                {c.duration}
              </span>
              <span className="inline-flex gap-2 items-center">
                <BookOpen size={18} className="text-primary" />
                {c.lessons} {c.lessons === 1 ? "lesson" : "lessons"}
              </span>
            </div>
            <div className="flex gap-3 items-center">
              <span className="rounded-full bg-blue-500/15 text-primary grid place-items-center size-11 font-semibold">
                {c.lecturer
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </span>
              <div>
                <p className="text-xs text-secondary">Lecturer</p>
                <strong>{c.lecturer}</strong>
              </div>
            </div>
          </section>
          <Enrollment course={c} access={access} student={student} />
          <div>
            <h2>What you’ll learn</h2>
            <ul className="grid sm:grid-cols-2 gap-5 mt-6">
              {c.modules.map((m) => (
                <li
                  className="flex gap-3 text-slate-200 break-words min-w-0"
                  key={m.title}
                >
                  <CircleCheck
                    size={20}
                    className="text-primary shrink-0 mt-0.5"
                  />
                  {m.outcome}
                </li>
              ))}
            </ul>
            <Curriculum course={c} student={student} access={access} />
            <section className="mt-10">
              <h2>Before you start</h2>
              <p className="mt-4 text-secondary">{c.requirements}.</p>
              <div className="flex gap-4 border-t mt-8 pt-8">
                <GraduationCap className="text-primary shrink-0" size={30} />
                <div>
                  <h3>Completion certificate</h3>
                  <p className="mt-2 text-secondary">
                    Complete all {c.lessons}{" "}
                    {c.lessons === 1 ? "lesson" : "lessons"} and pass the
                    required assessments to earn your OpenLearn certificate.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
