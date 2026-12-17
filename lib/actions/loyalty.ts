"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { saveStoreSettings } from "@/lib/settings";
import {
  loyaltyAdjustSchema,
  loyaltySettingsSchema,
  type LoyaltyAdjustInput,
  type LoyaltySettingsInput,
} from "@/lib/validators/operations";

type ActionResult = { success: true } | { success: false; error: string };

export async function updateLoyaltySettingsAction(
  input: LoyaltySettingsInput
): Promise<ActionResult> {
  const session = await authorize("loyalty.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = loyaltySettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  await saveStoreSettings({
    loyaltyEnabled: parsed.data.enabled,
    loyaltyEarnPointsPer100: parsed.data.earnPointsPer100,
    loyaltyPointValue: parsed.data.pointValue,
    loyaltyMinRedeem: parsed.data.minRedeem,
  });

  revalidatePath("/admin/loyalty");
  revalidatePath("/admin/customers");
  revalidatePath("/account");
  revalidatePath("/account/loyalty");
  revalidatePath("/checkout");
  return { success: true };
}

export async function adjustLoyaltyPointsAction(
  input: LoyaltyAdjustInput
): Promise<ActionResult> {
  const session = await authorize("loyalty.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = loyaltyAdjustSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: parsed.data.userId },
        select: { id: true, role: true, loyaltyPoints: true },
      });
      if (!user || user.role !== "CUSTOMER") {
        throw new Error("Customer not found");
      }

      const next = user.loyaltyPoints + parsed.data.points;
      if (next < 0) {
        throw new Error(`Only ${user.loyaltyPoints} points are available`);
      }

      await tx.user.update({
        where: { id: user.id },
        data: { loyaltyPoints: next },
      });
      await tx.loyaltyTransaction.create({
        data: {
          userId: user.id,
          type: "ADJUSTMENT",
          points: parsed.data.points,
          balanceAfter: next,
          reference: "ADMIN",
          note: parsed.data.note.trim(),
          createdById: session.id,
        },
      });
    });
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Could not update points",
    };
  }

  revalidatePath("/admin/loyalty");
  revalidatePath(`/admin/customers/${parsed.data.userId}`);
  return { success: true };
}
