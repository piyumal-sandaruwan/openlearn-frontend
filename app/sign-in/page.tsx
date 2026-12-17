import { localDemo } from "@/lib/server/store";
import { AccountPage } from "@/components/AccountPage";
export const metadata = { title: "Sign in | OpenLearn" };
export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  return (
    <AccountPage
      lecturer={(await searchParams).role === "lecturer"}
      register={false}
      demo={localDemo}
    />
  );
}
