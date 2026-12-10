import { notFound } from "next/navigation";
import { LibraryPage } from "@/components/library/library-page";
import { getCollections } from "@/lib/library";

export default async function CollectionPage(props: PageProps<"/collections/[id]">) {
  const { id } = await props.params;
  const collection = (await getCollections()).find((c) => c.id === id);
  if (!collection) notFound();
  return <LibraryPage collection={collection} searchParams={await props.searchParams} />;
}
