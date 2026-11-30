"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { round2 } from "@/lib/settings";
import {
  creditAdjustSchema,
  customerUpdateSchema,
  type CreditAdjustInput,
  type CustomerUpdateInput,
} from "@/lib/validators/operations";

type ActionResult = { success: true } | { success: false; error: string };

export async function adjustCreditAction(
  input: CreditAdjustInput
): Promise<ActionResult> {
  const session = await authorize("customers.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = creditAdjustSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const amount = round2(parsed.data.amount);

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: parsed.data.userId },
        select: { id: true, creditBalance: true },
      });
      if (!user) throw new Error("Customer not found");

      const next = round2(Number(user.creditBalance) + amount);
      if (next < 0) {
        throw new Error(
          `Only ${Number(user.creditBalance).toFixed(2)} credit is available`
        );
      }

      await tx.user.update({
        where: { id: user.id },
        data: { creditBalance: next },
      });
      await tx.creditTransaction.create({
        data: {
          userId: user.id,
          type: amount > 0 ? "TOPUP" : "ADJUSTMENT",
          amount,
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
      error: e instanceof Error ? e.message : "Could not update credit",
    };
  }

  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${parsed.data.userId}`);
  return { success: true };
}

export async function updateCustomerAction(
  input: CustomerUpdateInput
): Promise<ActionResult> {
  const session = await authorize("customers.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = customerUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  await prisma.user.update({
    where: { id: parsed.data.userId },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone?.trim() || null,
    },
  });

  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${parsed.data.userId}`);
  return { success: true };
}
