"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { closeShiftAction, openShiftAction } from "@/lib/actions/shifts";

export function OpenShiftForm({
  locations,
}: {
  locations: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [openingFloat, setOpeningFloat] = useState("0");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await openShiftAction({
      locationId,
      openingFloat: Number(openingFloat) || 0,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Shift opened");
    router.refresh();
  };

  return (
    <div className="flex flex-wrap items-end gap-2 rounded-lg border border-[color:var(--color-border)] bg-white p-3">
      <label className="text-xs font-medium">
        Counter
        <select
          value={locationId}
          onChange={(e) => setLocationId(e.target.value)}
          className="mt-1 block h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
        >
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs font-medium">
        Opening float
        <Input
          type="number"
          min={0}
          step="0.01"
          value={openingFloat}
          onChange={(e) => setOpeningFloat(e.target.value)}
          className="mt-1 w-32"
        />
      </label>
      <Button type="button" onClick={submit} disabled={busy || !locationId}>
        {busy ? "Opening…" : "Open shift"}
      </Button>
    </div>
  );
}

export function CloseShiftForm({
  shiftId,
  expectedCash,
}: {
  shiftId: string;
  expectedCash: number;
}) {
  const router = useRouter();
  const [countedCash, setCountedCash] = useState(
    expectedCash ? expectedCash.toFixed(2) : "0"
  );
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await closeShiftAction({
      shiftId,
      countedCash: Number(countedCash) || 0,
      notes: notes.trim() || undefined,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Shift closed and reconciled");
    router.refresh();
  };

  const difference = (Number(countedCash) || 0) - expectedCash;

  return (
    <div className="space-y-3 rounded-lg border border-[color:var(--color-border)] bg-white p-4">
      <h2 className="text-sm font-semibold">Close shift</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium">
          Cash counted in drawer
          <Input
            type="number"
            min={0}
            step="0.01"
            value={countedCash}
            onChange={(e) => setCountedCash(e.target.value)}
            className="mt-1"
          />
        </label>
        <div className="text-xs">
          <p className="text-[color:var(--color-muted)]">Expected</p>
          <p className="text-lg font-bold">{expectedCash.toFixed(2)}</p>
          <p className={difference === 0 ? "text-green-700" : "text-red-600"}>
            Difference {difference >= 0 ? "+" : ""}
            {difference.toFixed(2)}
          </p>
        </div>
      </div>
      <label className="block text-xs font-medium">
        Notes
        <Input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Shortage, handover, bank drop…"
          className="mt-1"
        />
      </label>
      <Button type="button" onClick={submit} disabled={busy}>
        {busy ? "Closing…" : "Close & reconcile shift"}
      </Button>
    </div>
  );
}
