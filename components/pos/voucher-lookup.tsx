"use client";

import { ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function VoucherLookup({
  code,
  onCodeChange,
  onLookup,
  looking,
  error,
}: {
  code: string;
  onCodeChange: (value: string) => void;
  onLookup: () => void;
  looking: boolean;
  error: string | null;
}) {
  return (
    <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <ScanBarcode className="h-4 w-4" />
        Scan voucher
      </h2>
      <p className="mb-3 text-xs text-[color:var(--color-muted)]">
        Scan the barcode on the dispenser slip, or type the voucher number and
        press Enter.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onLookup();
        }}
        className="flex gap-2"
      >
        <Input
          value={code}
          onChange={(e) => onCodeChange(e.target.value)}
          placeholder="V-20251127-0001"
          className="font-mono"
          autoFocus
          autoComplete="off"
          aria-label="Voucher barcode or number"
        />
        <Button type="submit" disabled={looking}>
          {looking ? "Looking up…" : "Look up"}
        </Button>
      </form>

      {error && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-[color:var(--color-danger)]">
          {error}
        </p>
      )}
    </section>
  );
}
