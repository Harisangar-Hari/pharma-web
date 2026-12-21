import { z } from "zod";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  type ExpenseCategoryValue,
  type ExpensePaymentMethodValue,
} from "@/lib/expenses";

const categoryValues = EXPENSE_CATEGORIES.map((row) => row.value) as [
  ExpenseCategoryValue,
  ...ExpenseCategoryValue[],
];

const paymentValues = EXPENSE_PAYMENT_METHODS.map((row) => row.value) as [
  ExpensePaymentMethodValue,
  ...ExpensePaymentMethodValue[],
];

export const expenseSchema = z.object({
  expenseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid expense date"),
  category: z.enum(categoryValues),
  description: z
    .string()
    .trim()
    .min(2, "Enter a short description")
    .max(200, "Description is too long"),
  amount: z
    .number()
    .positive("Amount must be more than zero")
    .max(99_999_999, "Amount is too large"),
  paidTo: z.string().trim().max(120).optional(),
  paymentMethod: z.enum(paymentValues).optional(),
  reference: z.string().trim().max(80).optional(),
});

export type ExpenseInput = z.infer<typeof expenseSchema>;
