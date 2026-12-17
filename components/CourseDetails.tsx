import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Dialog } from "radix-ui";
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
  X,
} from "lucide-react";
import { Course } from "@/lib/courses";
import { price } from "./Catalog";
import { Button } from "./ui/button";

function Enrollment({ course: c }: { course: Course }) {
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
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <Button className="w-full my-5 text-base h-12">
              {c.price ? "Enroll now" : "Enroll for free"}
              <ArrowRight size={18} />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-slate-950/80 z-40" />
            <Dialog.Content className="fixed left-1/2 top-1/2 -translate-1/2 z-50 bg-panel border rounded-xl p-7 w-[min(92%,450px)]">
              <Dialog.Title className="text-xl font-bold">
                Enrollment preview
              </Dialog.Title>
              <Dialog.Close
                className="absolute right-5 top-7"
                aria-label="Close"
              >
                <X />
              </Dialog.Close>
              <p className="my-4">
                {c.title} · {price(c)}
              </p>
              <Dialog.Description className="text-secondary">
                Enrollment is unavailable in this preview. No account or payment
                is required to explore the syllabus.
              </Dialog.Description>
              <Dialog.Close asChild>
                <Button asChild className="mt-6">
                  <Link href="#curriculum">View curriculum</Link>
                </Button>
              </Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <ul className="grid gap-4 text-sm text-secondary border-t pt-5">
          {[MonitorPlay, Clock, Medal].map((Icon, i) => (
            <li key={i} className="flex items-center gap-3">
              <Icon className="text-primary" size={19} />
              {
                [
                  c.lessons + " on-demand lessons",
                  "Learn at your own pace",
                  "Certificate of completion",
                ][i]
              }
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
function Curriculum({ course: c }: { course: Course }) {
  const [open, setOpen] = useState<string[]>([]);
  const all = open.length === c.modules.length;
  return (
    <section id="curriculum" className="mt-10 scroll-mt-5">
      <h2>Course curriculum</h2>
      <div className="flex justify-between items-center gap-2 my-4 text-sm text-secondary">
        <span>
          {c.modules.length} modules · {c.lessons} lessons · {c.duration}
        </span>
        <button
          className="text-primary font-semibold shrink-0"
          onClick={() => setOpen(all ? [] : c.modules.map((m) => m.title))}
        >
          {all ? "Collapse all" : "Expand all"}
        </button>
      </div>
      <div className="rounded-xl border overflow-hidden divide-y">
        {c.modules.map((m, i) => {
          const expanded = open.includes(m.title);
          const count =
            Math.floor(c.lessons / c.modules.length) +
            Number(i < c.lessons % c.modules.length);
          return (
            <div key={m.title}>
              <h3>
                <button
                  aria-expanded={expanded}
                  aria-controls={"module-" + i}
                  onClick={() =>
                    setOpen(
                      expanded
                        ? open.filter((t) => t !== m.title)
                        : [...open, m.title],
                    )
                  }
                  className="flex items-center gap-3 w-full text-left text-base bg-panel hover:bg-raised p-4 focus-visible:outline-offset-[-3px]"
                >
                  <span className="text-primary text-sm">0{i + 1}</span>
                  {m.title}
                  <span className="ml-auto text-secondary font-normal text-sm whitespace-nowrap">
                    {count} lessons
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
                className="p-5 text-secondary"
              >
                <p className="font-medium text-white mb-2">{m.outcome}</p>
                Practice assignment — {m.exercise}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
export function CourseDetails({ course: c }: { course: Course }) {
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
              <span className="inline-flex gap-1.5 items-center">
                <Star size={17} className="fill-amber-400 text-amber-400" />
                {c.rating}{" "}
                <span className="text-secondary">({c.reviews} reviews)</span>
              </span>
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
                {c.lessons} lessons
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
          <Enrollment course={c} />
          <div>
            <h2>What you’ll learn</h2>
            <ul className="grid sm:grid-cols-2 gap-5 mt-6">
              {c.modules.map((m) => (
                <li className="flex gap-3 text-slate-200" key={m.title}>
                  <CircleCheck
                    size={20}
                    className="text-primary shrink-0 mt-0.5"
                  />
                  {m.outcome}
                </li>
              ))}
            </ul>
            <Curriculum course={c} />
            <section className="mt-10">
              <h2>Before you start</h2>
              <p className="mt-4 text-secondary">{c.requirements}.</p>
              <div className="flex gap-4 border-t mt-8 pt-8">
                <GraduationCap className="text-primary shrink-0" size={30} />
                <div>
                  <h3>Completion certificate</h3>
                  <p className="mt-2 text-secondary">
                    Complete all {c.lessons} lessons and pass the required
                    assessments to earn your OpenLearn certificate.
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
