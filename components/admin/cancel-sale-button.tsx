"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cancelSaleAction } from "@/lib/actions/sales";

export function CancelSaleButton({
  orderId,
  size = "sm",
  variant = "destructive",
  label = "Cancel sale",
}: {
  orderId: string;
  size?: "xs" | "sm";
  variant?: "destructive" | "ghost";
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const cancel = async () => {
    if (reason.trim().length < 3) {
      toast.error("Give a short reason for cancelling");
      return;
    }
    setBusy(true);
    const result = await cancelSaleAction({ orderId, reason: reason.trim() });
    setBusy(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Sale cancelled and stock restored");
    setOpen(false);
    setReason("");
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            className={variant === "ghost" ? "text-[color:var(--color-danger)]" : undefined}
          />
        }
      >
        {label}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this sale?</DialogTitle>
          <DialogDescription>
            Every unit goes back into stock and a paid sale is marked refunded.
            This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <label className="block text-xs font-medium">
          Reason
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={300}
            placeholder="e.g. Customer changed mind, duplicate bill"
            className="mt-1 w-full rounded-lg border border-[color:var(--color-border)] p-2 text-sm"
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} disabled={busy}>
            Keep sale
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={cancel} disabled={busy}>
            {busy ? "Cancelling…" : "Cancel sale"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
