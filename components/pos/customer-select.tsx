"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { searchCustomersForPosAction } from "@/lib/actions/pos";
import { formatLKR } from "@/lib/currency";
import type { PosCustomer } from "@/lib/pos-types";

export function CustomerSelect({
  selected,
  onSelect,
  required = false,
}: {
  selected: PosCustomer | null;
  onSelect: (customer: PosCustomer | null) => void;
  required?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PosCustomer[]>([]);
  const [searching, setSearching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (selected) return;
    if (timer.current) clearTimeout(timer.current);
    setSearching(true);
    timer.current = setTimeout(async () => {
      const id = ++seq.current;
      const result = await searchCustomersForPosAction(query.trim());
      if (id !== seq.current) return;
      setSearching(false);
      setResults(result.success ? result.customers : []);
    }, 200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, selected]);

  if (selected) {
    return (
      <div className="rounded-lg border border-[color:var(--color-primary)]/30 bg-[color:var(--color-surface)] p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{selected.name}</p>
            <p className="text-xs text-[color:var(--color-muted)]">
              {selected.phone ?? selected.email ?? "No phone"}
            </p>
            <p className="mt-0.5 text-xs">
              Store credit:{" "}
              <span className="font-semibold">
                {formatLKR(selected.creditBalance)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="shrink-0 rounded-md border border-[color:var(--color-border)] bg-white px-2 py-1 text-xs font-medium hover:text-[color:var(--color-primary)]"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor="customer-search" className="block text-xs font-medium">
        Customer {required ? "(required)" : "(optional)"}
      </label>
      <Input
        id="customer-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search name, phone or email"
        autoComplete="off"
      />
      <div className="max-h-44 overflow-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        {results.map((customer) => (
          <button
            key={customer.id}
            type="button"
            onClick={() => onSelect(customer)}
            className="flex w-full items-center justify-between gap-2 border-b border-[color:var(--color-border)] px-3 py-2 text-left text-xs last:border-0 hover:bg-[color:var(--color-surface)]"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {customer.name}
              </span>
              <span className="block truncate text-[color:var(--color-muted)]">
                {customer.phone ?? customer.email ?? "No phone"}
              </span>
            </span>
            <span className="shrink-0 text-right text-[color:var(--color-muted)]">
              Credit
              <span className="block font-semibold text-[color:var(--color-foreground)]">
                {formatLKR(customer.creditBalance)}
              </span>
            </span>
          </button>
        ))}
        {!searching && results.length === 0 && (
          <p className="px-3 py-2 text-xs text-[color:var(--color-muted)]">
            No customer found. Leave empty for a walk-in sale, or add the
            customer in Admin → Customers.
          </p>
        )}
        {searching && results.length === 0 && (
          <p className="px-3 py-2 text-xs text-[color:var(--color-muted)]">
            Searching…
          </p>
        )}
      </div>
      <p className="text-[11px] text-[color:var(--color-muted)]">
        Pick a customer to link this bill, use store credit and award loyalty
        points. Leave empty for a walk-in.
      </p>
    </div>
  );
}
