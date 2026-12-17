import { redirect } from "next/navigation";
import { current } from "@/lib/server/store";
import { catalog, enrolled } from "@/lib/server/catalog";
import { Dashboard } from "@/components/Dashboard";
export const metadata = {
  title: "Dashboard | OpenLearn",
  robots: { index: false, follow: false },
};
export default async function Page() {
  const user = await current();
  if (!user || user.role === "Pending") redirect("/sign-in");
  if (user.role === "Lecturer") redirect("/dashboard/lecturer");
  const student = user.role === "Student";
  return (
    <Dashboard
      accountId={user.id}
      name={user.name}
      role={user.role}
      courses={student ? catalog(user.id) : []}
      records={student ? enrolled(user.id) : []}
    />
  );
}
