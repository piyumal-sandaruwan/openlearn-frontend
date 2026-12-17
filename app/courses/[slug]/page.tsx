import { notFound } from "next/navigation";
import { lessonOutline } from "@/lib/server/lessonOutline";
import Site from "@/components/Site";
import { current } from "@/lib/server/store";
import { catalog, enrolled } from "@/lib/server/catalog";
type Props = { params: Promise<{ slug: string }> };
async function getCourse({ params }: Props) {
  const { slug } = await params;
  return (
    catalog((await current())?.id).find((c) => c.slug === slug) ?? notFound()
  );
}
export async function generateMetadata(props: Props) {
  const course = await getCourse(props);
  return {
    title: course.title + " | OpenLearn",
    description: course.description,
  };
}
export default async function Details(props: Props) {
  const user = await current();
  const course = await getCourse(props);
  return (
    <Site
      course={lessonOutline(course)}
      signedIn={!!user}
      student={user?.role === "Student"}
      access={!!user && enrolled(user.id).some((r) => r.slug === course.slug)}
    />
  );
}
