export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-10">
      <div className="h-6 w-48 animate-pulse rounded bg-[color:var(--color-surface)]" />
      <div className="h-4 w-72 animate-pulse rounded bg-[color:var(--color-surface)]" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-28 animate-pulse rounded-lg bg-[color:var(--color-surface)]"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-lg bg-[color:var(--color-surface)]" />
    </div>
  );
}
