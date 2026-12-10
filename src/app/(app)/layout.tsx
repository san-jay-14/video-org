import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { getCollections, getVisibleAds } from "@/lib/library";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, collections, ads] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    getCollections(),
    getVisibleAds(),
  ]);

  return (
    <AppShell
      appName={process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg"}
      collections={collections}
      total={ads.length}
      user={{ name: profile?.display_name ?? user.email ?? "", email: user.email ?? "" }}
    >
      {children}
    </AppShell>
  );
}
