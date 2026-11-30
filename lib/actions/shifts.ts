"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { computeShiftTotals } from "@/lib/shifts";
import { round2 } from "@/lib/settings";
import {
  shiftCloseSchema,
  shiftOpenSchema,
  type ShiftCloseInput,
  type ShiftOpenInput,
} from "@/lib/validators/operations";

type ActionResult = { success: true } | { success: false; error: string };

function shiftPrefix(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `SH-${y}${m}${d}-`;
}

export async function openShiftAction(
  input: ShiftOpenInput
): Promise<{ success: true; shiftId: string } | { success: false; error: string }> {
  const session = await authorize("shifts.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = shiftOpenSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const location = await prisma.location.findFirst({
    where: { id: parsed.data.locationId, type: "STORE", isActive: true },
  });
  if (!location) return { success: false, error: "Counter not found" };

  const open = await prisma.shift.findFirst({
    where: { locationId: location.id, status: "OPEN" },
  });
  if (open) {
    return {
      success: false,
      error: `${location.name} already has an open shift (${open.shiftNumber})`,
    };
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    const prefix = shiftPrefix();
    const last = await prisma.shift.findFirst({
      where: { shiftNumber: { startsWith: prefix } },
      orderBy: { shiftNumber: "desc" },
      select: { shiftNumber: true },
    });
    const lastSeq = last
      ? Number.parseInt(last.shiftNumber.slice(prefix.length), 10)
      : 0;
    const shiftNumber = `${prefix}${String(
      Number.isFinite(lastSeq) ? lastSeq + 1 : 1
    ).padStart(4, "0")}`;

    try {
      const shift = await prisma.shift.create({
        data: {
          shiftNumber,
          locationId: location.id,
          openedById: session.id,
          openingFloat: round2(parsed.data.openingFloat),
        },
      });
      revalidatePath("/admin/shifts");
      revalidatePath("/pos");
      return { success: true, shiftId: shift.id };
    } catch (e) {
      if (
        typeof e === "object" &&
        e !== null &&
        (e as { code?: string }).code === "P2002"
      ) {
        continue;
      }
      throw e;
    }
  }

  return { success: false, error: "Could not open a shift. Please try again." };
}

export async function closeShiftAction(
  input: ShiftCloseInput
): Promise<ActionResult> {
  const session = await authorize("shifts.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = shiftCloseSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const shift = await prisma.shift.findUnique({
    where: { id: parsed.data.shiftId },
  });
  if (!shift) return { success: false, error: "Shift not found" };
  if (shift.status !== "OPEN") {
    return { success: false, error: "This shift is already closed" };
  }

  const totals = await computeShiftTotals(shift);
  const counted = round2(parsed.data.countedCash);
  const difference = round2(counted - totals.expectedCash);

  const closed = await prisma.shift.updateMany({
    where: { id: shift.id, status: "OPEN" },
    data: {
      status: "CLOSED",
      closedById: session.id,
      closedAt: new Date(),
      countedCash: counted,
      expectedCash: totals.expectedCash,
      difference,
      notes: parsed.data.notes?.trim() || null,
    },
  });
  if (closed.count === 0) {
    return { success: false, error: "This shift was already closed" };
  }

  revalidatePath("/admin/shifts");
  revalidatePath(`/admin/shifts/${shift.id}`);
  return { success: true };
}
