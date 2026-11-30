"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { adjustStockAction, transferStockAction } from "@/lib/actions/inventory";

type Location = { id: string; name: string; type: string };

export function StockAdjust({
  productId,
  productName,
  locations,
  quantities,
  canAdjust,
}: {
  productId: string;
  productName: string;
  locations: Location[];
  quantities: Record<string, number>;
  canAdjust: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [locationId, setLocationId] = useState(
    locations.find((l) => l.type === "STORE")?.id ?? locations[0]?.id ?? ""
  );
  const [mode, setMode] = useState<"SET" | "ADD" | "REMOVE">("SET");
  const [quantity, setQuantity] = useState("0");
  const [note, setNote] = useState("");
  const [toLocationId, setToLocationId] = useState(
    locations.find((l) => l.type === "ONLINE")?.id ?? ""
  );
  const [transferQty, setTransferQty] = useState("0");
  const [busy, setBusy] = useState(false);

  if (!canAdjust) return null;

  const submitAdjust = async () => {
    setBusy(true);
    const result = await adjustStockAction({
      productId,
      locationId,
      mode,
      quantity: Number(quantity),
      note: note.trim() || undefined,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`Stock updated for ${productName}`);
    setOpen(false);
    router.refresh();
  };

  const submitTransfer = async () => {
    setBusy(true);
    const result = await transferStockAction({
      productId,
      fromLocationId: locationId,
      toLocationId,
      quantity: Number(transferQty),
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Stock transferred");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="xs" />}>
        Adjust
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{productName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block text-xs font-medium">
            Location
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="mt-1 h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
            >
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name} ({quantities[location.id] ?? 0} on hand)
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs font-medium">
              Action
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as "SET" | "ADD" | "REMOVE")}
                className="mt-1 h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
              >
                <option value="SET">Set exact count</option>
                <option value="ADD">Add stock</option>
                <option value="REMOVE">Remove stock</option>
              </select>
            </label>
            <label className="block text-xs font-medium">
              Quantity
              <Input
                type="number"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1"
              />
            </label>
          </div>

          <label className="block text-xs font-medium">
            Reason / note
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Stock take, damaged pack, expired…"
              className="mt-1"
            />
          </label>

          <Button type="button" onClick={submitAdjust} disabled={busy} className="w-full">
            {busy ? "Saving…" : "Apply stock adjustment"}
          </Button>

          <div className="border-t border-[color:var(--color-border)] pt-3">
            <p className="mb-2 text-xs font-semibold">Move stock to another location</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium">
                To
                <select
                  value={toLocationId}
                  onChange={(e) => setToLocationId(e.target.value)}
                  className="mt-1 h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
                >
                  {locations
                    .filter((location) => location.id !== locationId)
                    .map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block text-xs font-medium">
                Quantity
                <Input
                  type="number"
                  min={1}
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="mt-1"
                />
              </label>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={submitTransfer}
              disabled={busy}
              className="mt-2 w-full"
            >
              Transfer
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
