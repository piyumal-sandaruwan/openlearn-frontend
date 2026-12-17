"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Dialog } from "radix-ui";
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  LogOut,
  ArrowRight,
  CircleCheck,
  Layers,
  Play,
  GraduationCap,
  X,
  Clock,
} from "lucide-react";
import { LecturerPanel } from "./LecturerPanel";
import type { TeachingCourse } from "@/lib/server/teaching";
import { Logo } from "./Header";
import { AcademicArt } from "./AcademicArt";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Progress } from "./ui/progress";
import { api } from "@/lib/api";
import type { Course } from "@/lib/courses";
import type { Enrollment } from "@/lib/server/catalog";

import { Viewer, type Delivery } from "./builder/Viewer";
type Lesson = Partial<Delivery> & {
  course: Course;
  assignments: string[];
  progress: number;
};
export function Dashboard({
  initialMine = false,
  teaching = [],
  accountId,
  name,
  role,
  courses,
  records,
}: {
  initialMine?: boolean;
  teaching?: TeachingCourse[];
  accountId: string;
  name: string;
  role: string;
  courses: Course[];
  records: Enrollment[];
}) {
  const [mine, setMine] = useState(initialMine);
  const [lesson, setLesson] = useState<Lesson>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [entries, update] = useState(records);
  const list = entries.map((r) => ({
    course: courses.find((c) => c.slug === r.slug)!,
    count: r.progress,
  }));
  const completed = list.filter(
    (l) => l.count === l.course.modules.length,
  ).length;
  const available = courses.filter(
    (c) => !c.price && !entries.some((r) => r.slug === c.slug),
  );
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setMessage("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function open(course: Course) {
    return run(async () => {
      const data = await api<Omit<Lesson, "course">>("content", {
        slug: course.slug,
      });
      setLesson({ course, ...data });
    });
  }
  function complete(l: Lesson) {
    return run(async () => {
      const slug = l.course.slug;
      const { progress } = await api<{ progress: number }>("complete", {
        slug,
        index: l.progress,
      });
      update([
        { slug, progress, paid: l.course.price ? 1 : 0 },
        ...entries.filter((r) => r.slug !== slug),
      ]);
      if (l.units) {
        const data = await api<Omit<Lesson, "course">>("content", { slug });
        setLesson({ ...data, course: l.course });
      } else setLesson({ ...l, progress });
    });
  }
  function logout() {
    return run(async () => {
      await api("logout");
      window.location.replace("/sign-in");
    });
  }
  return (
    <div className="lg:grid lg:grid-cols-[238px_1fr] min-h-dvh">
      <aside className="lg:h-dvh bg-band border-b lg:border-r lg:sticky top-0 flex flex-col gap-5 lg:gap-10 p-5 lg:p-6">
        <div className="flex items-center justify-between">
          <Logo />
          <button
            aria-label="Sign out"
            className="lg:hidden p-2"
            onClick={logout}
          >
            <LogOut size={20} />
          </button>
        </div>
        <nav className="flex lg:flex-col gap-1 text-sm font-medium text-secondary justify-between">
          {(role === "Student" || role === "Lecturer") &&
            [LayoutDashboard, BookOpen].map((Icon, i) => (
              <button
                key={i}
                aria-pressed={mine === !!i}
                className="flex items-center gap-2 px-2 lg:px-3 py-3 rounded-[10px] hover:bg-panel aria-pressed:bg-blue-500/15 aria-pressed:text-primary"
                onClick={() => setMine(!!i)}
              >
                <Icon size={18} />
                {i ? "My courses" : "Overview"}
              </button>
            ))}
          <Link
            href="/#courses"
            className="flex items-center gap-2 px-2 lg:px-3 py-3"
          >
            <Compass size={18} />
            Explore
          </Link>
        </nav>
        <div className="mt-auto hidden lg:block border-t pt-5">
          <p className="font-semibold break-words">{name}</p>
          <p className="text-sm text-secondary mb-5">{role}</p>
          <button
            className="flex items-center gap-2 text-secondary hover:text-white text-sm"
            onClick={logout}
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 mx-auto w-full max-w-[1280px] p-5 sm:p-8 xl:p-12">
        {message && !lesson && (
          <p role="alert" className="text-destructive mb-4">
            {message}
          </p>
        )}
        {role === "Lecturer" ? (
          <LecturerPanel name={name} mine={mine} courses={teaching} />
        ) : role !== "Student" ? (
          <>
            <h1 className="text-3xl font-bold">{role} account</h1>
            <p className="text-secondary mt-3">
              Signed in as {name}. Course management is available through the
              authorized API.
            </p>
          </>
        ) : (
          <>
            {!mine && (
              <>
                <Card className="relative overflow-hidden bg-[#0c1a38] border-blue-900/60 px-6 sm:px-9 py-8 gap-3">
                  <div className="flex gap-2 text-primary text-sm items-center font-medium">
                    <GraduationCap size={20} />
                    Student dashboard
                  </div>
                  <h1 className="text-3xl sm:text-4xl tracking-tight font-bold break-words sm:max-w-[65%]">
                    Welcome, {name.split(" ")[0]}
                  </h1>
                  <p className="text-secondary sm:max-w-[65%]">
                    {list.length
                      ? "Pick up where you left off or explore a new subject."
                      : "Choose a free course below to start learning."}
                  </p>
                  <div className="absolute hidden sm:block w-[29%] max-w-[240px] right-[4%] top-1/2 -translate-y-1/2">
                    <AcademicArt />
                  </div>
                </Card>
                <div className="grid grid-cols-3 gap-2 sm:gap-5 mt-5">
                  {[BookOpen, Layers, CircleCheck].map((Icon, i) => (
                    <Card
                      key={i}
                      className="p-3 sm:p-5 gap-2 sm:gap-4 sm:flex-row sm:items-center"
                    >
                      <Icon
                        className={i === 2 ? "text-teal-400" : "text-primary"}
                        size={24}
                      />
                      <div>
                        <p className="text-2xl font-semibold">
                          {[list.length, list.length - completed, completed][i]}
                        </p>
                        <p className="text-xs sm:text-sm text-secondary">
                          {["Enrolled", "In progress", "Completed"][i]}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            )}
            {(mine || !!list.length) && (
              <section className="mt-8">
                <h2 className="text-2xl">
                  {mine
                    ? "My courses"
                    : completed === list.length
                      ? "Completed courses"
                      : "Continue learning"}
                </h2>
                {!list.length && (
                  <p className="text-secondary mt-3">
                    You haven’t enrolled in any courses yet.
                  </p>
                )}
                {list
                  .filter(
                    (l) =>
                      mine ||
                      completed === list.length ||
                      l.count < l.course.modules.length,
                  )
                  .map(({ course: c, count }) => (
                    <Card
                      key={c.slug}
                      className="mt-4 flex-col sm:flex-row sm:items-center gap-5 p-4"
                    >
                      <Image
                        alt=""
                        width={180}
                        height={102}
                        className="w-full sm:w-36 aspect-video object-cover rounded-lg"
                        src={"/" + c.photo + ".jpg"}
                      />
                      <div className="flex-1">
                        <Link
                          href={"/courses/" + c.slug}
                          className="font-semibold hover:text-primary"
                        >
                          {c.title}
                        </Link>
                        <p className="text-sm text-secondary my-2">
                          {count} of {c.modules.length} modules complete
                        </p>
                        <Progress
                          aria-label={c.title}
                          value={(100 * count) / c.modules.length}
                        />
                      </div>
                      <Button disabled={busy} onClick={() => open(c)}>
                        <Play size={16} />
                        {count === c.modules.length
                          ? "Review"
                          : count
                            ? "Continue"
                            : "Start"}
                      </Button>
                    </Card>
                  ))}
              </section>
            )}
            <section className="mt-9">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl">
                  {available.length ? "Free courses" : "Explore courses"}
                </h2>
                <Link
                  href="/#courses"
                  className="text-sm text-primary flex gap-2 items-center"
                >
                  View all <ArrowRight size={16} />
                </Link>
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5 mt-5">
                {(available.length
                  ? available
                  : courses
                      .filter((c) => !entries.some((r) => r.slug === c.slug))
                      .slice(0, 3)
                ).map((c) => (
                  <Card key={c.slug} className="py-0 gap-0 overflow-hidden">
                    <Link href={"/courses/" + c.slug}>
                      <Image
                        src={"/" + c.photo + ".jpg"}
                        width={440}
                        height={248}
                        alt=""
                        className="w-full aspect-video object-cover"
                      />
                      <div className="p-5">
                        <p className="text-primary text-xs font-medium mb-2">
                          {c.category}
                        </p>
                        <h3 className="text-lg leading-snug">{c.title}</h3>
                        <p className="text-secondary text-sm mt-2">
                          {c.lecturer}
                        </p>
                      </div>
                    </Link>
                    <div className="mx-5 border-t flex justify-between py-4 items-center mt-auto text-sm">
                      <span className="inline-flex items-center gap-2 text-secondary">
                        <Clock size={16} />
                        {c.duration}
                      </span>
                      {!c.price ? (
                        <Button
                          variant="ghost"
                          disabled={busy}
                          className="p-0 h-8 text-primary"
                          onClick={() =>
                            run(async () => {
                              await api("enroll", { slug: c.slug });
                              update([
                                { slug: c.slug, progress: 0, paid: 0 },
                                ...entries,
                              ]);
                              window.scrollTo(0, 0);
                            })
                          }
                        >
                          Enroll free <ArrowRight size={16} />
                        </Button>
                      ) : (
                        <Link href={"/courses/" + c.slug}>Details</Link>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>
            <Dialog.Root
              open={!!lesson}
              onOpenChange={(v) => {
                if (!v) {
                  setLesson(undefined);
                  setMessage("");
                }
              }}
            >
              {lesson && (
                <Dialog.Portal>
                  <Dialog.Overlay className="fixed inset-0 bg-black/70" />
                  <Dialog.Content className="fixed left-1/2 top-1/2 -translate-1/2 w-[min(92%,520px)] max-h-[85dvh] overflow-auto bg-panel rounded-xl border p-6">
                    <Dialog.Close
                      aria-label="Close"
                      className="absolute top-6 right-5"
                    >
                      <X />
                    </Dialog.Close>
                    <Dialog.Title className="font-bold text-xl pr-8">
                      {lesson.course.title}
                    </Dialog.Title>
                    <Dialog.Description className="my-4 text-secondary">
                      {lesson.progress === lesson.assignments.length
                        ? "All practice modules complete"
                        : "Practice module " +
                          (lesson.progress + 1) +
                          " of " +
                          lesson.assignments.length}
                    </Dialog.Description>
                    {lesson.units ? (
                      <div className="grid gap-4">
                        {lesson.certificateEligible && (
                          <span className="text-teal-300">
                            Eligible for a certificate
                          </span>
                        )}
                        <Viewer
                          key={lesson.progress + "-" + lesson.done?.length}
                          next={
                            lesson.progress < lesson.units.length
                              ? (id) =>
                                  run(async () => {
                                    const slug = lesson.course.slug;
                                    await api("lesson-complete", {
                                      slug,
                                      lesson: id,
                                    });
                                    const data = await api<
                                      Omit<Lesson, "course">
                                    >("content", { slug });
                                    setLesson({
                                      ...data,
                                      course: lesson.course,
                                    });
                                  })
                              : undefined
                          }
                          units={[
                            [...(lesson.units[lesson.progress] ?? [])].sort(
                              (a, b) =>
                                Number(lesson.done?.includes(a.id)) -
                                Number(lesson.done?.includes(b.id)),
                            ),
                            ...lesson.units.slice(lesson.progress + 1),
                            ...lesson.units.slice(0, lesson.progress),
                          ]}
                          slug={lesson.course.slug}
                        />
                        {lesson.progress < lesson.units.length && (
                          <Button
                            disabled={busy}
                            onClick={() => complete(lesson)}
                          >
                            Mark module complete
                          </Button>
                        )}
                      </div>
                    ) : lesson.progress === lesson.assignments.length ? (
                      <ol className="list-decimal pl-5 space-y-4">
                        {lesson.assignments.map((a, i) => (
                          <li
                            className="whitespace-pre-wrap break-words"
                            key={i}
                          >
                            {a}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <>
                        <h3 className="text-primary">
                          {lesson.course.modules[lesson.progress].title}
                        </h3>
                        <p className="my-5 whitespace-pre-wrap break-words">
                          {lesson.assignments[lesson.progress]}
                        </p>
                        <Button
                          disabled={busy}
                          onClick={() => complete(lesson)}
                        >
                          Mark complete <CircleCheck size={17} />
                        </Button>
                      </>
                    )}
                    {message && (
                      <p role="alert" className="text-destructive">
                        {message}
                      </p>
                    )}
                  </Dialog.Content>
                </Dialog.Portal>
              )}
            </Dialog.Root>
          </>
        )}
        <details className="mt-10 text-sm text-secondary">
          <summary>Account ID</summary>
          <code className="break-all">{accountId}</code>
        </details>
      </main>
    </div>
  );
}
