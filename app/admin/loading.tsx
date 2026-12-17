export default function AdminLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="skeleton-shimmer h-3 w-24 rounded-full" />
          <div className="skeleton-shimmer h-8 w-56 max-w-full rounded-xl" />
          <div className="skeleton-shimmer h-4 w-72 max-w-full rounded-lg" />
        </div>
        <div className="skeleton-shimmer h-10 w-28 rounded-xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton-shimmer h-28 rounded-2xl" />
        ))}
      </div>
      <div className="rounded-2xl border border-[color:var(--color-border)] bg-white p-4">
        <div className="skeleton-shimmer mb-4 h-5 w-40 rounded-lg" />
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="skeleton-shimmer h-11 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
