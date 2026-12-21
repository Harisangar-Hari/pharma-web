"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { round2 } from "@/lib/settings";
import { expenseSchema, type ExpenseInput } from "@/lib/validators/expenses";

type ActionResult = { success: true } | { success: false; error: string };

function revalidateExpenses() {
  revalidatePath("/admin/expenses");
  revalidatePath("/admin/reports");
  revalidatePath("/admin");
}

export async function createExpenseAction(
  input: ExpenseInput
): Promise<{ success: true; expenseId: string } | { success: false; error: string }> {
  const session = await authorize("expenses.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = expenseSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  // Store the date at UTC midnight so it is inside every date-range filter
  // that uses the same YYYY-MM-DD value (including "today").
  const expenseDate = new Date(`${parsed.data.expenseDate}T00:00:00.000Z`);
  if (Number.isNaN(expenseDate.getTime())) {
    return { success: false, error: "Enter a valid expense date" };
  }

  const expense = await prisma.expense.create({
    data: {
      expenseDate,
      category: parsed.data.category,
      description: parsed.data.description,
      amount: round2(parsed.data.amount),
      paidTo: parsed.data.paidTo?.trim() || null,
      paymentMethod: parsed.data.paymentMethod ?? null,
      reference: parsed.data.reference?.trim() || null,
      createdById: session.id,
    },
    select: { id: true },
  });

  revalidateExpenses();
  return { success: true, expenseId: expense.id };
}

export async function deleteExpenseAction(expenseId: string): Promise<ActionResult> {
  const session = await authorize("expenses.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  if (!expenseId) return { success: false, error: "Expense not found" };

  const deleted = await prisma.expense.deleteMany({
    where: { id: expenseId },
  });
  if (deleted.count === 0) {
    return { success: false, error: "Expense not found" };
  }

  revalidateExpenses();
  return { success: true };
}
