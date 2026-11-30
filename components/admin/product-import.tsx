"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { importProductsCsvAction, type ImportSummary } from "@/lib/actions/inventory";

const SAMPLE = `sku,name,category,price,mrp,costPrice,stock,requiresPrescription,expiryDate,batchNumber,barcode
BC-100,Baby Wipes 80pk,baby-care,320,399,220,50,no,2027-12-31,BW-100-01,8901234567890
PC-100,Fairness Cream 50g,personal-care,450,550,300,30,no,2027-06-30,FC-100-01,
`;

export function ProductImport() {
  const router = useRouter();
  const [csv, setCsv] = useState("");
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const readFile = async (file: File | null) => {
    if (!file) return;
    setCsv(await file.text());
  };

  const submit = async () => {
    if (!csv.trim()) {
      toast.error("Paste CSV or choose a file first");
      return;
    }
    setBusy(true);
    const result = await importProductsCsvAction(csv);
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setSummary(result.summary);
    toast.success(
      `${result.summary.created} created, ${result.summary.updated} updated`
    );
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <h2 className="text-sm font-semibold">Columns</h2>
        <p className="mt-1 text-xs text-[color:var(--color-muted)]">
          Required: <code>sku, name, category, price</code>. Optional:{" "}
          <code>mrp, costPrice, stock, requiresPrescription, expiryDate, batchNumber, barcode</code>.
          Category is the slug (for example <code>personal-care</code>). Rows are
          matched by SKU: existing products are updated, new ones created. A
          stock value sets the online warehouse count and is written to the stock
          ledger.
        </p>
        <pre className="mt-2 overflow-x-auto rounded bg-[color:var(--color-surface)] p-2 text-[10px]">
          {SAMPLE}
        </pre>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={() => setCsv(SAMPLE)}
        >
          Use sample rows
        </Button>
      </div>

      <div className="space-y-2 rounded-lg border border-[color:var(--color-border)] bg-white p-4">
        <label className="block text-xs font-medium">
          CSV file
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void readFile(e.target.files?.[0] ?? null)}
            className="mt-1 block text-xs"
          />
        </label>
        <label className="block text-xs font-medium">
          …or paste CSV
          <textarea
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={8}
            className="mt-1 w-full rounded-lg border border-[color:var(--color-border)] p-2 font-mono text-xs"
            placeholder={SAMPLE}
          />
        </label>
        <Button type="button" onClick={submit} disabled={busy}>
          {busy ? "Importing…" : "Import products"}
        </Button>
      </div>

      {summary && (
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4 text-sm">
          <p>
            <strong>{summary.created}</strong> created,{" "}
            <strong>{summary.updated}</strong> updated,{" "}
            <strong>{summary.errors.length}</strong> row error(s).
          </p>
          {summary.errors.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-600">
              {summary.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
