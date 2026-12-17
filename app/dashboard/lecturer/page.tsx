import { redirect } from "next/navigation";
import { current } from "@/lib/server/store";
import { teachingCourses } from "@/lib/server/teaching";
import { Dashboard } from "@/components/Dashboard";
export const metadata = {
  title: "Lecturer dashboard | OpenLearn",
  robots: { index: false, follow: false },
};
export default async function LecturerDashboard({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await current();
  if (!user || user.role === "Pending") redirect("/sign-in?role=lecturer");
  if (user.role !== "Lecturer") redirect("/dashboard");
  return (
    <Dashboard
      initialMine={(await searchParams).view === "courses"}
      role={user.role}
      accountId={user.id}
      name={user.name}
      teaching={teachingCourses(user)}
      courses={[]}
      records={[]}
    />
  );
}
