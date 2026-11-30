"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { clearErrorLogsAction } from "@/lib/actions/system";

export function ClearErrorsButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const result = await clearErrorLogsAction();
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Error log cleared");
    router.refresh();
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={run} disabled={busy}>
      {busy ? "Clearing…" : "Clear log"}
    </Button>
  );
}
