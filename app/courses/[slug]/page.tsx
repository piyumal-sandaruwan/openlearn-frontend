import { notFound } from "next/navigation";
import Site from "@/components/Site";
import { courses } from "@/lib/courses";
type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return courses.map(({ slug }) => ({ slug }));
}
async function getCourse({ params }: Props) {
  const { slug } = await params;
  return courses.find((c) => c.slug === slug) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const course = await getCourse(props);
  return {
    title: course.title + " | OpenLearn",
    description: course.description,
  };
}
export default async function Details(props: Props) {
  return <Site course={await getCourse(props)} />;
}
