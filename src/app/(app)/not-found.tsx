import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid place-items-center gap-2 py-24 text-center">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="text-muted-foreground">This page does not exist, or it was deleted.</p>
      <Link href="/" className="text-brand-ink hover:underline">
        Back to all ads
      </Link>
    </div>
  );
}
