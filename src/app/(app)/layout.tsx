import { redirect } from "next/navigation";
import { UploadProvider } from "@/components/upload/upload-provider";
import { AppShell } from "@/components/shell/app-shell";
import { getCollections, getVisibleAds } from "@/lib/library";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;
  if (!user) redirect("/login");

  const [{ data: profile }, collections, ads] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.sub).single(),
    getCollections(),
    getVisibleAds(),
  ]);

  return (
    <UploadProvider
      collections={collections}
      ads={ads.map(({ id, title }) => ({ id, title }))}
      maxMb={Number(process.env.MAX_UPLOAD_MB)}
    >
      <AppShell
        appName={process.env.NEXT_PUBLIC_APP_NAME ?? "Videorg"}
        collections={collections}
        total={ads.length}
        user={{ name: profile?.display_name ?? user.email ?? "", email: user.email ?? "" }}
      >
        {children}
      </AppShell>
    </UploadProvider>
  );
}
