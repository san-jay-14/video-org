import type { Metadata } from "next";
import { LoginForm } from "@/components/shell/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg";
  return (
    <main className="grid min-h-screen place-items-center bg-subtle p-4">
      <div className="w-full max-w-[360px] rounded-lg border bg-background p-8">
        <h1 className="mb-6 text-2xl font-semibold">{appName}</h1>
        <LoginForm />
      </div>
    </main>
  );
}
