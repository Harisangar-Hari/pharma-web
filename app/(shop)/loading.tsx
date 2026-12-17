export default function ShopLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <div className="space-y-3">
        <div className="skeleton-shimmer h-3 w-32 rounded-full" />
        <div className="skeleton-shimmer h-9 w-72 max-w-full rounded-xl" />
        <div className="skeleton-shimmer h-4 w-96 max-w-full rounded-lg" />
      </div>
      <div className="skeleton-shimmer h-14 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="skeleton-shimmer aspect-[3/4] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
