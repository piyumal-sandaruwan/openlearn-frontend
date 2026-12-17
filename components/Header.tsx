import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Menu,
  Search,
  X,
  GraduationCap,
  CodeXml,
  BrainCircuit,
  BriefcaseBusiness,
  PenTool,
  ChartNoAxesColumn,
  Megaphone,
} from "lucide-react";
import { DropdownMenu as Drop } from "radix-ui";
import { categories, Category } from "@/lib/courses";
import { Button } from "./ui/button";
import BlurText from "./BlurText";
export function Logo() {
  return (
    <Link
      href="/#home"
      className="inline-flex items-center gap-2 text-[25px] font-bold tracking-[-1px]"
    >
      <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden>
        <path
          fill="#3081ff"
          d="M1 8q8 0 16 6v20Q10 28 1 28zM19 14Q27 8 35 8v20q-9 0-16 6z"
        />
        <path fill="#60a5fa" d="M7 2q7 1 11 5 5-4 11-5v5q-6 1-11 5Q13 8 7 7z" />
      </svg>
      OpenLearn
    </Link>
  );
}
interface FilterProps {
  select: (cat: Category | "All") => void;
}
interface SearchProps {
  query: string;
  search: (q: string) => void;
  submit?: () => void;
}
export function CourseSearch({ query, search, submit }: SearchProps) {
  return (
    <form
      role="search"
      className="flex h-10 items-center gap-2 border bg-panel rounded-[10px] px-3 text-secondary"
      onSubmit={(e) => {
        e.preventDefault();
        submit?.();
        search(query);
      }}
    >
      <button aria-label="Search courses">
        <Search size={18} />
      </button>
      <input
        aria-label="Search courses"
        className="min-w-0 w-full text-sm outline-none! text-slate-50"
        value={query}
        placeholder="Search courses..."
        onChange={(e) => search(e.target.value)}
      />
      {query && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => search("")}
        >
          <X size={16} />
        </button>
      )}
    </form>
  );
}
export function Navbar({
  signedIn,
  select,

  query,
  search,
  submit,
}: FilterProps & SearchProps & { signedIn: boolean }) {
  const [open, set] = useState(false);
  return (
    <header className="sticky top-0 z-30 bg-canvas border-b">
      <div className="wrap flex h-[76px] items-center justify-between gap-5">
        <Logo />
        <nav className="hidden xl:flex gap-7 items-center text-sm font-medium">
          <Link href="/#home" className={submit ? undefined : "text-primary"}>
            Home
          </Link>
          <Link href="/#courses">Explore Courses</Link>
          <Drop.Root>
            <Drop.Trigger className="flex items-center gap-1 hover:text-primary">
              Categories
              <ChevronDown size={15} />
            </Drop.Trigger>
            <Drop.Portal>
              <Drop.Content
                sideOffset={14}
                className="bg-panel border shadow-lg rounded-xl p-2 z-50"
              >
                {categories.map((c) => (
                  <Drop.Item
                    key={c}
                    onSelect={() => select(c)}
                    className="p-3 text-sm cursor-pointer rounded-lg focus:bg-raised outline-none"
                  >
                    {c}
                  </Drop.Item>
                ))}
              </Drop.Content>
            </Drop.Portal>
          </Drop.Root>
          <Link href="/#teach">Become a Lecturer</Link>
        </nav>
        <div className="hidden sm:block flex-1 max-w-[240px]">
          <CourseSearch {...{ query, search, submit }} />
        </div>
        <div className="flex items-center gap-3">
          {signedIn ? (
            <Button asChild className="px-3 h-10">
              <Link href="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" className="hidden sm:flex px-2" asChild>
                {!signedIn && <Link href="/sign-in">Sign In</Link>}
              </Button>
              <Button className="h-10 px-4" asChild>
                <Link href="/register">Get Started</Link>
              </Button>
            </>
          )}
          <button
            className="xl:hidden"
            aria-expanded={open}
            aria-label="Toggle navigation"
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="xl:hidden border-t p-5 grid gap-4 max-h-[75dvh] overflow-auto text-sm">
          <div className="sm:hidden">
            <CourseSearch
              submit={() => {
                set(false);
                submit?.();
              }}
              query={query}
              search={search}
            />
          </div>
          <Link onClick={() => set(false)} href="/#home">
            Home
          </Link>
          <Link onClick={() => set(false)} href="/#courses">
            Explore Courses
          </Link>
          <details>
            <summary>Categories</summary>
            {categories.map((c) => (
              <button
                className="block p-2"
                key={c}
                onClick={() => {
                  set(false);
                  select(c);
                }}
              >
                {c}
              </button>
            ))}
          </details>
          <Link onClick={() => set(false)} href="/#teach">
            Become a Lecturer
          </Link>
          {!signedIn && <Link href="/sign-in">Sign In</Link>}
        </nav>
      )}
    </header>
  );
}
export function HeroSection() {
  return (
    <section className="wrap hero text-center py-10 lg:py-14">
      <div>
        <div className="flex justify-center gap-2 items-center text-primary font-semibold text-sm">
          <GraduationCap size={22} />
          <BlurText
            text="Online learning & certification"
            delay={28}
            stepDuration={0.14}
          />
        </div>
        <h1 className="my-5 font-bold leading-[1.08] tracking-[-0.055em]">
          Learn new skills.
          <br />
          <span className="text-primary">Build your future.</span>
        </h1>
        <p className="text-secondary text-lg leading-relaxed max-w-[500px] mx-auto">
          Explore expert-led courses, learn at your own pace, and earn
          certificates that showcase your skills.
        </p>
        <div className="flex justify-center gap-3 mt-8 flex-wrap">
          <Button asChild className="h-12 text-base">
            <Link href="/#courses">
              Explore Courses <ArrowRight size={18} />
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-12 text-base">
            <Link href="/#teach">Become a Lecturer</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
const icons = [
  CodeXml,
  BrainCircuit,
  BriefcaseBusiness,
  PenTool,
  ChartNoAxesColumn,
  Megaphone,
];

export function CategorySection({ select }: FilterProps) {
  return (
    <section aria-label="Course categories" className="bg-band border-y py-7">
      <div className="wrap grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {categories.map((c, i) => {
          const Icon = icons[i];
          return (
            <button
              key={c}
              onClick={() => select(c)}
              className="flex items-center justify-center gap-3 bg-panel border rounded-xl py-4 px-2 hover:border-blue-400 text-left font-semibold text-sm leading-snug"
            >
              <span className="p-2.5 rounded-[10px] bg-blue-500/15 text-primary">
                <Icon size={22} />
              </span>
              <span className="max-w-[100px]">{c}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
