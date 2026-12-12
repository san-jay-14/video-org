import type { Metadata } from "next";
import { LoginForm } from "@/components/shell/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg";
  return (
    <main className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-[380px] rounded-3xl border bg-card p-9 shadow-popover backdrop-blur-2xl">
        <h1 className="mb-7 text-2xl font-semibold tracking-tight">{appName}</h1>
        <LoginForm />
      </div>
    </main>
  );
}
