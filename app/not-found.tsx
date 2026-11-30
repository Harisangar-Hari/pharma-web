import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-5xl font-bold text-[color:var(--color-primary)]">404</p>
      <h1 className="text-xl font-bold">We couldn&apos;t find that page</h1>
      <p className="text-sm text-[color:var(--color-muted)]">
        The link may be out of date, or the product or order no longer exists.
      </p>
      <div className="mt-2 flex gap-2 text-sm">
        <Link href="/" className="rounded-md bg-[color:var(--color-primary)] px-3 py-2 text-white">
          Go home
        </Link>
        <Link href="/shop" className="rounded-md border border-[color:var(--color-border)] px-3 py-2">
          Browse shop
        </Link>
      </div>
    </div>
  );
}
