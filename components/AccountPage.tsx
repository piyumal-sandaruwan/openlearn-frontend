"use client";
import { api } from "@/lib/api";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  Presentation,
  Mail,
  LockKeyhole,
  UserRound,
  CircleCheck,
} from "lucide-react";
import { Logo } from "./Header";
import { AcademicArt } from "./AcademicArt";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Alert, AlertTitle, AlertDescription } from "./ui/alert";

const fields = {
  fullName: { label: "Full name", icon: UserRound, placeholder: "Alex Perera" },
  email: {
    label: "Email address",
    icon: Mail,
    placeholder: "alex@example.com",
  },
  password: {
    label: "Password",
    icon: LockKeyhole,
    placeholder: "Enter your password",
  },
  confirm: {
    label: "Confirm password",
    icon: LockKeyhole,
    placeholder: "Repeat your password",
  },
};
type Field = keyof typeof fields;
type Errors = Partial<Record<Field, string>>;
function AccountField({
  id,
  error,
  register,
}: {
  id: Field;
  error?: string;
  register: boolean;
}) {
  const [visible, toggle] = useState(false);
  const { label, icon: Icon, placeholder } = fields[id];
  const secret = id === "password" || id === "confirm";
  const hint = register && id === "password";
  return (
    <div className="grid gap-2.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative flex items-center">
        <Icon
          className="absolute left-3.5 text-muted-foreground pointer-events-none"
          size={18}
        />
        <Input
          id={id}
          required
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={
            error ? id + "-error" : hint ? "password-hint" : undefined
          }
          type={
            secret && !visible ? "password" : id === "email" ? "email" : "text"
          }
          placeholder={hint ? "Create a password" : placeholder}
          className="h-11 rounded-[10px] bg-panel pl-11 pr-11 placeholder:text-slate-400"
        />
        {secret && (
          <button
            type="button"
            aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
            onClick={() => toggle(!visible)}
            className="absolute right-0 p-3 text-secondary hover:text-white"
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {error ? (
        <p id={id + "-error"} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id="password-hint" className="text-xs text-secondary">
            Use at least 15 characters.
          </p>
        )
      )}
    </div>
  );
}
export function AccountPage({
  demo = false,
  register,
  lecturer,
}: {
  register: boolean;
  demo?: boolean;
  lecturer: boolean;
}) {
  const [role, setRole] = useState(lecturer ? "Lecturer" : "Student");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const teaching = role === "Lecturer";
  const other =
    (register ? "/sign-in" : "/register") + (teaching ? "?role=lecturer" : "");
  const action = register ? "Create account" : "Sign in";
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const input = (id: Field) =>
      form.querySelector<HTMLInputElement>("#" + id)!;
    const invalid: Errors = {};
    if (register && !input("fullName").value.trim())
      invalid.fullName = "Enter your full name.";
    if (!input("email").validity.valid)
      invalid.email = "Enter a valid email address.";
    const password = input("password").value;
    if (!password) invalid.password = "Enter your password.";
    else if (register && Array.from(password.trim()).length < 15)
      invalid.password = "Use at least 15 characters.";
    if (register && input("confirm").value !== password)
      invalid.confirm = "Passwords do not match.";
    setErrors(invalid);
    const first = Object.keys(invalid)[0] as Field | undefined;
    if (first) {
      input(first).focus();
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await api<{ pending?: boolean; accountId: string }>(
        register ? "register" : "login",
        {
          email: input("email").value,
          password,
          role,
          ...(register ? { name: input("fullName").value } : {}),
        },
      );
      form.reset();
      if (!result.pending) {
        window.location.assign("/dashboard");
        return;
      }
      setDone(result.accountId);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-dvh grid grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[46%_54%]">
      <section className="bg-band border-b lg:border-b-0 lg:border-r flex flex-col p-5 sm:px-10 lg:p-12">
        <div className="flex items-center justify-between">
          <Logo />
          <Link
            href="/"
            className="lg:hidden text-secondary text-sm flex gap-1.5 items-center"
          >
            <ArrowLeft size={16} />
            Home
          </Link>
        </div>
        <div className="hidden lg:flex flex-col items-center text-center my-auto pb-10">
          <AcademicArt />
          <p className="text-[clamp(32px,3vw,46px)] leading-[1.13] font-bold tracking-[-0.045em]">
            {teaching ? "Share your skills." : "Learn new skills."}
            <br />
            <span className="text-primary">
              {teaching ? "Teach what you know." : "Build your future."}
            </span>
          </p>
          <p className="max-w-sm mt-5 text-secondary leading-relaxed">
            {teaching
              ? "Turn your experience into practical lessons that students can follow at their own pace."
              : "Explore expert-led courses, learn at your own pace, and earn certificates."}
          </p>
        </div>
      </section>
      <section className="flex flex-col px-6 sm:px-10 py-8 lg:py-9 lg:px-12">
        <Link
          href="/"
          className="hidden lg:inline-flex gap-2 items-center self-end text-sm text-secondary hover:text-white mb-6"
        >
          <ArrowLeft size={16} />
          Back to home
        </Link>
        <div className="w-full max-w-[430px] mx-auto my-auto">
          <h1 className="font-bold text-[32px] sm:text-4xl tracking-[-.04em] leading-tight">
            {demo
              ? "Try OpenLearn"
              : register
                ? "Create your account"
                : "Welcome back"}
          </h1>
          <p className="mt-2 text-secondary">
            {register
              ? "Choose how you want to use OpenLearn."
              : demo
                ? "Choose a demo account. No password needed."
                : "Sign in to your OpenLearn account."}
          </p>
          <RadioGroup
            disabled={busy}
            aria-label="Account type"
            value={role}
            onValueChange={(r) => {
              setRole(r);
              setMessage("");
              setDone("");
              setErrors({});
            }}
            className="grid-cols-2 mt-6 mb-6 gap-3"
          >
            {(["Student", "Lecturer"] as const).map((r) => {
              const Icon = r === "Student" ? GraduationCap : Presentation;
              return (
                <Label
                  key={r}
                  className="gap-2 py-4 px-3 sm:px-4 cursor-pointer rounded-[10px] border border-input has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-blue-500/10 has-[[data-state=checked]]:text-primary hover:bg-panel"
                >
                  <Icon size={20} />
                  {r}
                  <RadioGroupItem
                    value={r}
                    aria-label={r}
                    className="ml-auto data-[state=checked]:border-primary"
                  />
                </Label>
              );
            })}
          </RadioGroup>
          {demo ? (
            <div className="grid gap-4">
              <Button
                disabled={busy}
                className="h-12 text-base"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api("demo", { role });
                    window.location.assign("/dashboard");
                  } catch (e) {
                    setMessage((e as Error).message);
                    setBusy(false);
                  }
                }}
              >
                Continue as {role}
                <ArrowRight size={18} />
              </Button>
              {message && (
                <p role="alert" className="text-destructive">
                  {message}
                </p>
              )}
              <p className="text-sm text-secondary">
                Local demo. Changes are shared between demo sessions and kept
                separate from real accounts.
              </p>
            </div>
          ) : done ? (
            <Alert role="status">
              <CircleCheck />
              <AlertTitle>Lecturer request received</AlertTitle>
              <AlertDescription>
                An administrator must approve your account before you can sign
                in. Keep this request ID for verification.{" "}
                <code className="break-all">{done}</code>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => setDone("")}
                >
                  Back to form
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <form
              noValidate
              autoComplete="off"
              onSubmit={submit}
              onInput={(e) => {
                const id = (e.target as HTMLInputElement).id as Field;
                setErrors((old) => ({
                  ...old,
                  [id]: undefined,
                  ...(id === "password" ? { confirm: undefined } : {}),
                }));
              }}
              className="grid gap-5"
            >
              {(Object.keys(fields) as Field[])
                .filter((id) => register || id === "email" || id === "password")
                .map((id) => (
                  <AccountField
                    key={id}
                    id={id}
                    register={register}
                    error={errors[id]}
                  />
                ))}
              {message && (
                <p className="text-destructive text-sm" role="alert">
                  {message}
                </p>
              )}
              {register && teaching && (
                <p className="text-secondary text-sm">
                  Lecturer accounts require approval.
                </p>
              )}
              <Button
                disabled={busy}
                type="submit"
                className="w-full mt-1 h-12 text-base"
              >
                {action}
                <ArrowRight size={18} />
              </Button>
            </form>
          )}
          <p hidden={demo} className="text-center mt-5 text-sm text-secondary">
            {register ? "Already have an account?" : "New to OpenLearn?"}{" "}
            <Link
              className="font-semibold text-primary hover:underline"
              href={other}
            >
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
