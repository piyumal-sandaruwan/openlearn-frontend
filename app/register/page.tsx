import { localDemo } from "@/lib/server/store";
import { redirect } from "next/navigation";
import { AccountPage } from "@/components/AccountPage";
export const metadata = { title: "Create an account | OpenLearn" };
export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  if (localDemo)
    redirect(
      (await searchParams).role === "lecturer"
        ? "/sign-in?role=lecturer"
        : "/sign-in",
    );
  return (
    <AccountPage lecturer={(await searchParams).role === "lecturer"} register />
  );
}
