import Site from "@/components/Site";
import { categories } from "@/lib/courses";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { q, category } = await searchParams;
  return (
    <Site
      initialQuery={typeof q === "string" ? q : ""}
      initialCategory={categories.find((c) => c === category)}
    />
  );
}
