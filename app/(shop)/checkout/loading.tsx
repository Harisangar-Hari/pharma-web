export default function CheckoutLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="skeleton-shimmer mb-6 h-8 w-56 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-8">
        <div className="space-y-4">
          <div className="skeleton-shimmer h-40 rounded-2xl" />
          <div className="skeleton-shimmer h-28 rounded-2xl" />
          <div className="skeleton-shimmer h-28 rounded-2xl" />
        </div>
        <div className="skeleton-shimmer h-96 rounded-2xl" />
      </div>
    </div>
  );
}
