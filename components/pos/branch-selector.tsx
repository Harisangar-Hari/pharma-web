"use client";

import { useRouter } from "next/navigation";

export function BranchSelector({
  locations,
  current,
}: {
  locations: { id: string; name: string }[];
  current: string;
}) {
  const router = useRouter();

  if (locations.length <= 1) return null;

  return (
    <label className="flex items-center gap-1 text-xs text-[color:var(--color-muted)]">
      Branch
      <select
        value={current}
        onChange={(event) => {
          document.cookie = `pos_branch=${event.target.value}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
        className="h-7 rounded-md border border-[color:var(--color-border)] bg-white px-1.5 text-xs"
      >
        {locations.map((location) => (
          <option key={location.id} value={location.id}>
            {location.name}
          </option>
        ))}
      </select>
    </label>
  );
}
