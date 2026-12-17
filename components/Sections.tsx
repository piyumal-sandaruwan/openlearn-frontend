import Link from "next/link";
import {
  BookOpenCheck,
  Download,
  ShieldCheck,
  MonitorPlay,
  Medal,
  Compass,
  ArrowRight,
} from "lucide-react";
import { Logo } from "./Header";
import { Button } from "./ui/button";
export function HowItWorks() {
  return (
    <section className="bg-band py-16 text-center">
      <div className="wrap">
        <h2>How it works</h2>
        <div className="grid md:grid-cols-3 gap-10 mt-10">
          {[Compass, MonitorPlay, Medal].map((Icon, i) => (
            <div key={i}>
              <Icon size={32} className="mx-auto text-primary mb-4" />
              <h3>
                {
                  [
                    "Choose your course",
                    "Learn at your own pace",
                    "Earn your certificate",
                  ][i]
                }
              </h3>
              <p className="mt-2 text-secondary">
                {
                  [
                    "Find a topic and level that fit your goals.",
                    "Work through lessons on your schedule.",
                    "Complete the requirements and share your skills.",
                  ][i]
                }
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
export function CertificationSection() {
  return (
    <section className="wrap grid lg:grid-cols-2 items-center gap-12 py-20">
      <div className="bg-raised rounded-xl p-5 sm:p-10">
        <div className="bg-white text-slate-900 [--color-primary:#1d4ed8] [--color-secondary:#475569] p-6 text-center border-4 border-double border-blue-300! shadow-sm">
          <Logo />
          <p className="uppercase text-xs tracking-widest text-primary mt-6">
            Sample certificate
          </p>
          <p className="font-serif text-3xl my-4">Certificate of Completion</p>
          <p className="text-secondary">Awarded to</p>
          <p className="font-serif italic text-2xl my-2">Alex Perera</p>for
          completing UI/UX Design with Figma
          <Medal className="mx-auto mt-5 text-blue-600" size={40} />
        </div>
      </div>
      <div>
        <h2>Showcase your new skills</h2>
        {[BookOpenCheck, Download, ShieldCheck].map((Icon, i) => (
          <div key={i} className="flex gap-4 my-6">
            <Icon className="text-primary shrink-0" />
            <p>
              {
                [
                  "Finish every lesson and pass the required assessments to earn your course certificate.",
                  "Download a PDF copy for your portfolio or job applications.",
                  "Each certificate will have a unique ID that employers can use to verify it with OpenLearn.",
                ][i]
              }
            </p>
          </div>
        ))}
        <Button asChild>
          <Link href="/#courses">
            Explore Courses <ArrowRight size={16} />
          </Link>
        </Button>
      </div>
    </section>
  );
}
export function LecturerCTA() {
  return (
    <section
      id="teach"
      className="bg-band border-y text-white py-16 text-center px-5"
    >
      <h2>Become a Lecturer</h2>
      <p className="my-5">
        Turn your professional experience into practical courses for OpenLearn
        students.
      </p>
      <Button asChild>
        <Link href="/register?role=lecturer">Become a Lecturer</Link>
      </Button>
    </section>
  );
}
export const info = {
  "About Us":
    "OpenLearn is an online learning platform offering practical, self-paced courses and completion certificates.",
  Contact: "Contact channels will be published when OpenLearn launches.",
  "Privacy Policy":
    "OpenLearn stores your name, email, password hash, enrollment records and progress. Session cookies keep you signed in.",
  "Terms and Conditions":
    "Course materials are for enrolled students. Prices and sample certificates are illustrative. Payments are not processed here.",
  "Social media": "OpenLearn social profiles will be available at launch.",
};
export function Footer({ show }: { show: (key: keyof typeof info) => void }) {
  return (
    <footer className="wrap grid sm:grid-cols-2 lg:grid-cols-4 gap-8 py-14 text-sm">
      <div>
        <Logo />
        <p className="text-secondary mt-3">
          Self-paced courses and certificates for your next step.
        </p>
      </div>
      <div className="links">
        <Link href="/#courses">Explore Courses</Link>
        <Link href="/#categories">Categories</Link>
        <Link href="/#teach">Become a Lecturer</Link>
      </div>
      <div className="links">
        {(Object.keys(info) as (keyof typeof info)[]).slice(0, 4).map((k) => (
          <button key={k} onClick={() => show(k)}>
            {k}
          </button>
        ))}
      </div>
      <div>
        <strong>Follow OpenLearn</strong>
        <div className="flex gap-4 mt-4">
          {["Facebook", "LinkedIn", "YouTube"].map((s, i) => (
            <button key={s} aria-label={s} onClick={() => show("Social media")}>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d={
                    [
                      "M14 23V13h3l1-4h-4V7q0-2 2-2h2V1h-4q-5 0-5 6v2H6v4h3v10z",
                      "M2 8h4v14H2zM2 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 8h4v2Q22 3 22 14v8h-4v-8q-2-5-5 0v8H9z",
                      "M1 7Q1 4 5 4h14q4 0 4 4v8q0 4-4 4H5q-4 0-4-4zM10 8v8l6-4z",
                    ][i]
                  }
                />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}
