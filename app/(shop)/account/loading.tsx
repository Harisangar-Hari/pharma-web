export default function AccountLoading() {
  return (
    <div className="space-y-4">
      <div className="skeleton-shimmer h-28 rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton-shimmer h-28 rounded-2xl" />
        ))}
      </div>
      <div className="skeleton-shimmer h-64 rounded-2xl" />
    </div>
  );
}
