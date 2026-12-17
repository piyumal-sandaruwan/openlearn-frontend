import { notFound, redirect } from "next/navigation";
import { current } from "@/lib/server/store";
import { editor } from "@/lib/server/builder";
import { CourseBuilder } from "@/components/CourseBuilder";
export const metadata = {
  title: "Course builder | OpenLearn",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const actor = await current();
  if (!actor || actor.role === "Pending") redirect("/sign-in?role=lecturer");
  if (actor.role !== "Lecturer") redirect("/dashboard");
  const { slug } = await params;
  const initial =
    slug === "new" ? undefined : (editor(actor, slug) ?? notFound());
  return <CourseBuilder key={slug} initial={initial} lecturer={actor.name} />;
}
