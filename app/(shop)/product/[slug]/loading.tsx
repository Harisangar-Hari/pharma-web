export default function ProductLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <div className="skeleton-shimmer mb-6 h-7 w-64 max-w-full rounded-full" />
      <div className="grid gap-6 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10">
        <div className="skeleton-shimmer aspect-square rounded-3xl" />
        <div className="space-y-4">
          <div className="skeleton-shimmer h-4 w-24 rounded-lg" />
          <div className="skeleton-shimmer h-9 w-3/4 rounded-xl" />
          <div className="skeleton-shimmer h-5 w-40 rounded-lg" />
          <div className="skeleton-shimmer h-9 w-48 rounded-xl" />
          <div className="skeleton-shimmer h-24 rounded-2xl" />
          <div className="skeleton-shimmer h-12 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
