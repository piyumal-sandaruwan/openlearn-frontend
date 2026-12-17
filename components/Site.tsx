"use client";
import { useState } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { Navbar, HeroSection, CategorySection } from "@/components/Header";
import { CourseDetails } from "./CourseDetails";
import { CourseGrid } from "@/components/Catalog";
import {
  HowItWorks,
  CertificationSection,
  LecturerCTA,
  Footer,
  info,
} from "@/components/Sections";
import { Button } from "@/components/ui/button";
import { Category, Course, courses } from "@/lib/courses";
type Role = "Student" | "Lecturer" | "Sign In";
function AuthDialog({ initial }: { initial: Role }) {
  const [role, setRole] = useState(initial);
  const [done, setDone] = useState(false);
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(true);
      }}
    >
      <p>Preview only. Use sample details. Nothing is submitted or saved.</p>
      {role !== "Sign In" && (
        <fieldset>
          <legend>Choose a role</legend>
          {(["Student", "Lecturer"] as const).map((r) => (
            <label key={r} className="mr-6 inline-flex gap-2 py-2">
              <input
                type="radio"
                checked={role === r}
                onChange={() => setRole(r)}
              />
              {r}
            </label>
          ))}
        </fieldset>
      )}
      <label>
        Email
        <input
          type="email"
          autoComplete="off"
          required
          className="block border rounded-lg p-3 w-full"
        />
      </label>
      <label>
        Password
        <input
          type="password"
          autoComplete="new-password"
          required
          className="block border rounded-lg p-3 w-full"
        />
      </label>
      <Button>{role === "Sign In" ? role : "Create Account"}</Button>
      {done && (
        <p role="status">
          Preview complete. Accounts are unavailable in this demo.
        </p>
      )}
    </form>
  );
}
export default function Site({
  course,
  initialQuery = "",
  initialCategory = "All",
}: {
  course?: Course;
  initialQuery?: string;
  initialCategory?: Category | "All";
}) {
  const [active, filter] = useState<Category | "All">(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [all, setAll] = useState(false);
  const [modal, show] = useState<Role | keyof typeof info | null>(null);
  function scroll() {
    document.getElementById("courses")?.scrollIntoView();
  }
  function select(c: Category | "All") {
    if (course) {
      window.location.assign(
        "/?category=" + encodeURIComponent(c) + "#courses",
      );
      return;
    }
    filter(c);
    setQuery("");
    scroll();
  }
  function search(q: string) {
    setQuery(q);
    if (course) return;
    scroll();
  }
  const list = courses
    .filter(
      (c) =>
        (active === "All" || active === c.category) &&
        [c.title, c.lecturer, c.category, c.description]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .slice(0, all || query ? courses.length : 8);
  return (
    <div id="home">
      <Navbar
        {...{ query, search, select }}
        submit={
          course
            ? () =>
                window.location.assign(
                  "/?q=" + encodeURIComponent(query) + "#courses",
                )
            : undefined
        }
        auth={show}
      />
      {course ? (
        <CourseDetails course={course} />
      ) : (
        <main>
          <HeroSection />
          <div id="categories">
            <CategorySection select={select} />
          </div>
          <CourseGrid
            {...{ active, filter, list, query, all }}
            reset={() => {
              setAll(!(all && !query && active === "All"));
              filter("All");
              setQuery("");
            }}
          />
          <HowItWorks />
          <CertificationSection />
          <LecturerCTA join={() => show("Lecturer")} />
        </main>
      )}
      <Footer show={show} />
      <Dialog.Root
        open={!!modal}
        onOpenChange={(open) => {
          if (!open) show(null);
        }}
      >
        {modal && (
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-slate-950/80 z-40" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed top-1/2 left-1/2 -translate-1/2 w-[min(92%,500px)] max-h-[88dvh] overflow-auto rounded-xl bg-panel z-50 p-7"
            >
              <Dialog.Close
                aria-label="Close"
                className="absolute right-5 top-6"
              >
                <X />
              </Dialog.Close>
              <Dialog.Title className="text-2xl font-bold mb-5 pr-7">
                {modal === "Student" || modal === "Lecturer"
                  ? "Get Started"
                  : modal}
              </Dialog.Title>
              {modal === "Student" ||
              modal === "Lecturer" ||
              modal === "Sign In" ? (
                <AuthDialog initial={modal} />
              ) : (
                info[modal]
              )}
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </div>
  );
}
