import type { Metadata } from "next";
import { LoginForm } from "@/components/shell/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg";
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-[400px] rounded-2xl border bg-card p-9 shadow-popover">
        <span aria-hidden className="mb-6 grid size-11 place-items-center rounded-xl bg-(image:--grad-brand) shadow-[0_8px_24px_-8px_rgba(217,139,166,0.7)]">
          <span className="size-0 translate-x-0.5 border-y-[8px] border-l-[13px] border-y-transparent border-l-primary-foreground" />
        </span>
        <h1 className="text-2xl font-semibold">{appName}</h1>
        <p className="mt-1 mb-7 text-sm text-muted-foreground">Private video review for ad creatives.</p>
        <LoginForm />
      </div>
    </main>
  );
}
