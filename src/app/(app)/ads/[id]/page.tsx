import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Placeholder until the review page is built in Phase 5.
export default async function AdPage(props: PageProps<"/ads/[id]">) {
  const { id } = await props.params;
  const { v } = await props.searchParams;
  const supabase = await createClient();
  const { data: ad } = await supabase
    .from("ads")
    .select("title, versions(number, ready_at)")
    .eq("id", id)
    .not("versions.ready_at", "is", null)
    .maybeSingle();
  if (!ad || !ad.versions.length) notFound();

  const numbers = ad.versions.map((version) => version.number);
  const current = numbers.includes(Number(v)) ? Number(v) : Math.max(...numbers);
  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">{ad.title}</h1>
      <p className="text-muted-foreground">Version {current}</p>
    </div>
  );
}
