export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
      <div className="space-y-3">
        <div className="skeleton-shimmer h-3 w-28 rounded-full" />
        <div className="skeleton-shimmer h-8 w-64 rounded-xl" />
        <div className="skeleton-shimmer h-4 w-80 max-w-full rounded-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton-shimmer h-32 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton-shimmer h-72 rounded-2xl" />
    </div>
  );
}
