import { LibraryPage } from "@/components/library/library-page";

export default async function Home(props: PageProps<"/">) {
  return <LibraryPage searchParams={await props.searchParams} />;
}
