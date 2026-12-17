import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock, BookOpen, Star, SearchX } from "lucide-react";
import { categories, Category, Course } from "@/lib/courses";
import { Button } from "./ui/button";
export function price(c: Course) {
  return c.price ? "LKR " + c.price.toLocaleString("en-US") : "Free";
}
export function CourseCard({ course: c }: { course: Course }) {
  return (
    <Link
      className="flex flex-col rounded-xl overflow-hidden bg-panel border text-left hover:border-blue-400 transition-colors"
      href={"/courses/" + c.slug}
    >
      <Image
        width={640}
        height={360}
        src={"/" + c.photo + ".jpg"}
        sizes="(min-width:1024px) 25vw,(min-width:640px) 50vw,100vw"
        className="w-full aspect-video object-cover"
        alt=""
      />
      <span className="flex flex-col grow w-full p-5 text-sm text-secondary">
        <span className="flex justify-between items-center text-xs font-medium">
          <span>{c.level}</span>
          {c.reviews > 0 ? (
            <span className="flex items-center gap-1">
              <Star size={15} className="fill-amber-400 text-amber-400" />
              <strong className="text-slate-50">{c.rating}</strong> ({c.reviews}
              )
            </span>
          ) : (
            <span className="text-secondary">No reviews yet</span>
          )}
        </span>
        <strong className="text-lg leading-snug tracking-tight text-slate-50 mt-3 mb-2">
          {c.title}
        </strong>
        <span>{c.lecturer}</span>
        <span className="flex gap-2 items-center mt-auto pt-5 text-[13px]">
          <Clock size={15} />
          {c.duration}
          <BookOpen size={15} className="ml-2" />
          {c.lessons} {c.lessons === 1 ? "lesson" : "lessons"}
        </span>
        <strong className="border-t mt-4 pt-4 text-primary text-base">
          {price(c)}
        </strong>
      </span>
    </Link>
  );
}
interface GridProps {
  list: Course[];
  active: Category | "All";
  filter: (c: Category | "All") => void;
  all: boolean;
  reset: () => void;

  query: string;
}
export function CourseGrid({
  list,
  active,
  filter,
  all,
  reset,

  query,
}: GridProps) {
  return (
    <section id="courses" className="wrap py-14">
      <div className="flex items-center justify-between gap-2">
        <h2>
          {query ? "Search Results" : all ? "All Courses" : "Featured Courses"}
        </h2>
        <button
          onClick={reset}
          className="text-primary text-sm font-semibold inline-flex gap-2 items-center"
        >
          {all && !query && active === "All"
            ? "Show Featured"
            : "View All Courses"}
          <ArrowRight size={17} />
        </button>
      </div>
      <div className="flex flex-wrap gap-1 sm:gap-2 my-6">
        {(["All", ...categories] as const).map((c) => (
          <button
            key={c}
            aria-pressed={active === c}
            onClick={() => filter(c)}
            className="rounded-lg px-3 py-2 text-sm font-medium text-secondary hover:bg-raised aria-pressed:bg-action aria-pressed:text-white"
          >
            {c}
          </button>
        ))}
      </div>
      <p role="status" className={query ? "mb-5 break-words" : "sr-only"}>
        {list.length} courses {query && "matching “" + query + "”"}
      </p>
      {list.length ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {list.map((c) => (
            <CourseCard key={c.title} course={c} />
          ))}
        </div>
      ) : (
        <div className="text-center py-10">
          <SearchX className="mx-auto mb-3 text-secondary" />
          <h3>No courses found</h3>
          <p className="my-4">Try another keyword or category.</p>
          <Button onClick={reset}>Clear filters</Button>
        </div>
      )}
    </section>
  );
}
