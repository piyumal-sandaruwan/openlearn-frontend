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
import { Category, Course } from "@/lib/courses";
export default function Site({
  signedIn = false,
  student = false,
  access = false,
  courses = [],
  course,
  initialQuery = "",
  initialCategory = "All",
}: {
  signedIn?: boolean;
  student?: boolean;
  access?: boolean;
  courses?: Course[];
  course?: Course;
  initialQuery?: string;
  initialCategory?: Category | "All";
}) {
  const [active, filter] = useState<Category | "All">(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [all, setAll] = useState(false);
  const [modal, show] = useState<keyof typeof info | null>(null);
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
        signedIn={signedIn}
        {...{ query, search, select }}
        submit={
          course
            ? () =>
                window.location.assign(
                  "/?q=" + encodeURIComponent(query) + "#courses",
                )
            : undefined
        }
      />
      {course ? (
        <CourseDetails course={course} access={access} student={student} />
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
          <LecturerCTA />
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
                {modal}
              </Dialog.Title>
              {info[modal]}
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </Dialog.Root>
    </div>
  );
}
