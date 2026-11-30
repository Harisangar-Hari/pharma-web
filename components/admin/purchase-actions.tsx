"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  cancelPurchaseAction,
  receivePurchaseAction,
} from "@/lib/actions/purchases";

export function PurchaseActions({
  purchaseId,
  status,
}: {
  purchaseId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (status !== "ORDERED") return null;

  const run = async (action: "receive" | "cancel") => {
    setBusy(true);
    const result =
      action === "receive"
        ? await receivePurchaseAction(purchaseId)
        : await cancelPurchaseAction(purchaseId);
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(action === "receive" ? "Stock received" : "Purchase cancelled");
    router.refresh();
  };

  return (
    <div className="flex gap-2">
      <Button type="button" size="sm" onClick={() => run("receive")} disabled={busy}>
        {busy ? "Working…" : "Mark received"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => run("cancel")}
        disabled={busy}
      >
        Cancel purchase
      </Button>
    </div>
  );
}
