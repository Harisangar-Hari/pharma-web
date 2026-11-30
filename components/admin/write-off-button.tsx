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
import { writeOffBatchAction } from "@/lib/actions/inventory";

export function WriteOffButton({
  batchId,
  label,
  maxQuantity,
}: {
  batchId: string;
  label: string;
  maxQuantity: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState(String(maxQuantity));
  const [reason, setReason] = useState("Expired");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await writeOffBatchAction({
      batchId,
      quantity: Number(quantity),
      reason: reason.trim() || "Expired",
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Batch written off");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="destructive" size="xs" />}>
        Write off
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs font-medium">
            Quantity (max {maxQuantity})
            <Input
              type="number"
              min={1}
              max={maxQuantity}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1"
            />
          </label>
          <label className="block text-xs font-medium">
            Reason
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1"
            />
          </label>
          <Button type="button" variant="destructive" onClick={submit} disabled={busy} className="w-full">
            {busy ? "Writing off…" : "Confirm write-off"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
