import { current } from "@/lib/server/store";
import { catalog } from "@/lib/server/catalog";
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
      courses={catalog()}
      signedIn={!!(await current())}
      initialQuery={typeof q === "string" ? q : ""}
      initialCategory={categories.find((c) => c === category)}
    />
  );
}
