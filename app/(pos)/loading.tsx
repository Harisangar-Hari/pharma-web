export default function PosLoading() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="skeleton-shimmer h-3 w-24 rounded-full" />
          <div className="skeleton-shimmer h-8 w-52 max-w-full rounded-xl" />
          <div className="skeleton-shimmer h-4 w-80 max-w-full rounded-lg" />
        </div>
        <div className="skeleton-shimmer h-10 w-32 rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="skeleton-shimmer h-96 rounded-2xl" />
        <div className="skeleton-shimmer h-96 rounded-2xl" />
      </div>
    </div>
  );
}
