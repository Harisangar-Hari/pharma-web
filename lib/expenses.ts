export const EXPENSE_CATEGORIES = [
  { value: "RENT", label: "Rent" },
  { value: "SALARY", label: "Salary" },
  { value: "UTILITIES", label: "Utilities" },
  { value: "TRANSPORT", label: "Transport" },
  { value: "SUPPLIES", label: "Supplies" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "MARKETING", label: "Marketing" },
  { value: "OTHER", label: "Other" },
] as const;

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number]["value"];

export const EXPENSE_PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "OTHER", label: "Other" },
] as const;

export type ExpensePaymentMethodValue =
  (typeof EXPENSE_PAYMENT_METHODS)[number]["value"];

export function expenseCategoryLabel(value: string) {
  return EXPENSE_CATEGORIES.find((row) => row.value === value)?.label ?? value;
}

export function expensePaymentMethodLabel(value: string | null) {
  if (!value) return "—";
  return (
    EXPENSE_PAYMENT_METHODS.find((row) => row.value === value)?.label ?? value
  );
}
