"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelVoucherAction } from "@/lib/actions/pos";

export function CancelVoucherButton({ voucherId }: { voucherId: string }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);

  const cancel = async () => {
    if (!window.confirm("Cancel this draft voucher? No stock is affected.")) {
      return;
    }

    setCancelling(true);
    const result = await cancelVoucherAction(voucherId);
    setCancelling(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success("Voucher cancelled");
    router.refresh();
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={cancel}
      disabled={cancelling}
      className="text-[color:var(--color-danger)]"
    >
      {cancelling ? "Cancelling…" : "Cancel"}
    </Button>
  );
}
