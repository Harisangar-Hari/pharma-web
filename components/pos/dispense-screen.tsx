"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Barcode } from "@/components/pos/barcode";
import { ProductSearch } from "@/components/pos/product-search";
import { VoucherCart, type VoucherLine } from "@/components/pos/voucher-cart";
import {
  createVoucherAction,
  searchProductsForPosAction,
  uploadWalkInPrescriptionAction,
} from "@/lib/actions/pos";
import type {
  CreatedVoucher,
  PosPrescriptionOption,
  PosProduct,
} from "@/lib/pos-types";

export function DispenseScreen({
  staffName,
  locationId,
  locations,
  prescriptions,
  initialProducts,
}: {
  staffName: string;
  locationId: string;
  locations: { id: string; name: string }[];
  prescriptions: PosPrescriptionOption[];
  initialProducts: PosProduct[];
}) {
  const [activeLocationId, setActiveLocationId] = useState(locationId);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PosProduct[]>(initialProducts);
  const [searching, setSearching] = useState(false);
  const [lines, setLines] = useState<VoucherLine[]>([]);
  const [prescriptionId, setPrescriptionId] = useState("");
  const [uploadedRx, setUploadedRx] = useState<{ id: string; status: string } | null>(null);
  const [rxFile, setRxFile] = useState<File | null>(null);
  const [rxName, setRxName] = useState("");
  const [rxPhone, setRxPhone] = useState("");
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState("");
  const [creating, setCreating] = useState(false);
  const [voucher, setVoucher] = useState<CreatedVoucher | null>(null);

  const search = async (value: string, branch = activeLocationId) => {
    setSearching(true);
    const result = await searchProductsForPosAction(value, branch);
    setSearching(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setResults(result.products);
  };

  const switchBranch = async (branch: string) => {
    setActiveLocationId(branch);
    setLines([]);
    await search(query, branch);
  };

  const addProduct = (product: PosProduct) => {
    if (product.expired) {
      toast.error(`${product.name} has expired and cannot be dispensed`);
      return;
    }
    setLines((prev) => {
      const existing = prev.find((line) => line.product.id === product.id);
      if (existing) {
        return prev.map((line) =>
          line.product.id === product.id
            ? {
                ...line,
                quantity: Math.min(
                  Math.max(1, product.storeQuantity),
                  line.quantity + 1
                ),
              }
            : line
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const changeQuantity = (productId: string, quantity: number) => {
    setLines((prev) =>
      prev.map((line) =>
        line.product.id === productId ? { ...line, quantity } : line
      )
    );
  };

  const removeLine = (productId: string) => {
    setLines((prev) => prev.filter((line) => line.product.id !== productId));
  };

  const subtotal = lines.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0
  );

  const uploadPrescription = async () => {
    if (!rxFile) {
      toast.error("Choose a prescription photo or PDF");
      return;
    }
    const formData = new FormData();
    formData.set("file", rxFile);
    formData.set("customerName", rxName);
    formData.set("customerPhone", rxPhone);

    setUploading(true);
    const result = await uploadWalkInPrescriptionAction(formData);
    setUploading(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    setUploadedRx({ id: result.prescriptionId, status: result.status });
    setPrescriptionId(result.prescriptionId);
    setRxFile(null);
    toast.success(
      result.status === "APPROVED"
        ? "Prescription attached and approved"
        : "Prescription attached (pending review)"
    );
  };

  const createVoucher = async () => {
    if (lines.length === 0) {
      toast.error("Add at least one item");
      return;
    }

    setCreating(true);
    const result = await createVoucherAction({
      items: lines.map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
      })),
      prescriptionId: prescriptionId || null,
      locationId: activeLocationId,
      notes: notes.trim() || undefined,
    });
    setCreating(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    setVoucher(result.voucher);
    setLines([]);
    setNotes("");
    setPrescriptionId("");
    setUploadedRx(null);
    setRxName("");
    setRxPhone("");
    toast.success(`Voucher ${result.voucher.voucherNumber} created`);
  };

  if (voucher) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-6 text-center">
          <p className="text-sm text-[color:var(--color-muted)]">
            Voucher created for {staffName} · {voucher.locationName}
          </p>
          <p className="mt-1 text-lg font-bold">Hand this slip to the customer</p>

          <div className="my-4 border-y border-dashed border-[color:var(--color-border)] py-4">
            <Barcode value={voucher.barcode} />
            <p className="mt-2 font-mono text-xl font-bold tracking-wider">
              {voucher.voucherNumber}
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Link
              href={`/pos/dispense/${voucher.voucherId}/print`}
              target="_blank"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[color:var(--color-primary)] px-3 text-sm font-medium text-white hover:bg-[color:var(--color-primary-hover)]"
            >
              Open printable slip
            </Link>
            <Button type="button" variant="outline" onClick={() => setVoucher(null)}>
              New voucher
            </Button>
          </div>
        </div>

        <p className="text-center text-xs text-[color:var(--color-muted)]">
          The customer now walks to the cash counter. Stock is untouched until
          the cashier bills this voucher.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        {locations.length > 1 && (
          <label className="block text-xs font-medium">
            Counter branch
            <select
              value={activeLocationId}
              onChange={(e) => void switchBranch(e.target.value)}
              className="mt-1 block h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
            >
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <ProductSearch
          query={query}
          onQueryChange={setQuery}
          onSubmit={() => void search(query)}
          products={results}
          searching={searching}
          onAdd={addProduct}
        />

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <h2 className="text-sm font-semibold">Counter prescription</h2>
          <p className="text-xs text-[color:var(--color-muted)]">
            Upload a prescription for a walk-in customer and attach it to this
            voucher. Pharmacists approve instantly; dispensers send it for review.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-medium sm:col-span-2">
              File (JPG, PNG, WEBP or PDF, max 5 MB)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setRxFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs"
              />
            </label>
            <label className="text-xs font-medium">
              Customer name
              <Input
                value={rxName}
                onChange={(e) => setRxName(e.target.value)}
                className="mt-1"
              />
            </label>
            <label className="text-xs font-medium">
              Phone
              <Input
                value={rxPhone}
                onChange={(e) => setRxPhone(e.target.value)}
                className="mt-1"
              />
            </label>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={uploadPrescription}
            disabled={uploading}
          >
            {uploading ? "Uploading…" : "Upload & attach"}
          </Button>
          {uploadedRx && (
            <p className="mt-2 text-xs text-green-700">
              Attached · {uploadedRx.status}
            </p>
          )}
        </section>
      </div>

      <VoucherCart
        lines={lines}
        onQuantityChange={changeQuantity}
        onRemove={removeLine}
        subtotal={subtotal}
        prescriptions={
          uploadedRx
            ? [
                {
                  id: uploadedRx.id,
                  status: uploadedRx.status,
                  createdAt: new Date().toISOString(),
                  customerName: rxName || "Walk-in customer",
                },
                ...prescriptions,
              ]
            : prescriptions
        }
        prescriptionId={prescriptionId}
        onPrescriptionChange={setPrescriptionId}
        notes={notes}
        onNotesChange={setNotes}
        onCreate={createVoucher}
        creating={creating}
      />
    </div>
  );
}
