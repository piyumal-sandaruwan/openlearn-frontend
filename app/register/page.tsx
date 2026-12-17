import { AccountPage } from "@/components/AccountPage";
export const metadata = { title: "Create an account | OpenLearn" };
export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  return (
    <AccountPage lecturer={(await searchParams).role === "lecturer"} register />
  );
}
