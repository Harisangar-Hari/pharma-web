import Link from "next/link";
import { Wallet } from "lucide-react";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { ExpenseManager, type ExpenseRow } from "@/components/admin/expense-manager";
import { PageHeader } from "@/components/ui/page-header";
import { EXPENSE_CATEGORIES, expenseCategoryLabel } from "@/lib/expenses";

function parseDate(value: string | undefined, fallback: Date, endOfDay = false) {
  if (!value) return fallback;
  const date = new Date(endOfDay ? `${value}T23:59:59` : value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requirePage("expenses.view");
  const sp = await searchParams;

  const defaultFrom = new Date();
  defaultFrom.setDate(defaultFrom.getDate() - 30);
  defaultFrom.setHours(0, 0, 0, 0);
  const from = parseDate(sp.from, defaultFrom);
  const to = parseDate(sp.to, new Date(), true);

  const expenses = await prisma.expense.findMany({
    where: { expenseDate: { gte: from, lte: to } },
    orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
    include: { createdBy: { select: { name: true } } },
    take: 1000,
  });

  const total = expenses.reduce((sum, row) => sum + Number(row.amount), 0);
  const byCategory = new Map<string, { count: number; total: number }>();
  for (const row of expenses) {
    const entry = byCategory.get(row.category) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += Number(row.amount);
    byCategory.set(row.category, entry);
  }
  const categoryRows = [...byCategory.entries()].sort(
    (a, b) => b[1].total - a[1].total
  );
  const range = `from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`;

  const rows: ExpenseRow[] = expenses.map((row) => ({
    id: row.id,
    date: row.expenseDate.toLocaleDateString("en-GB"),
    category: row.category,
    description: row.description,
    amount: Number(row.amount),
    paidTo: row.paidTo,
    paymentMethod: row.paymentMethod,
    reference: row.reference,
    createdBy: row.createdBy?.name ?? null,
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Finance"
        title="Expenses"
        description="Track shop running costs. Reports subtract these expenses from gross profit to show net profit."
        icon={Wallet}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <form
          action="/admin/expenses"
          className="flex flex-wrap items-end gap-2 rounded-lg border border-[color:var(--color-border)] bg-white p-3"
        >
          <label className="text-xs font-medium">
            From
            <input
              type="date"
              name="from"
              defaultValue={from.toISOString().slice(0, 10)}
              className="mt-1 block h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
            />
          </label>
          <label className="text-xs font-medium">
            To
            <input
              type="date"
              name="to"
              defaultValue={to.toISOString().slice(0, 10)}
              className="mt-1 block h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
            />
          </label>
          <button
            type="submit"
            className="h-8 rounded-md bg-[color:var(--color-primary)] px-3 text-xs font-medium text-white"
          >
            Apply
          </button>
        </form>
        <Link
          href={`/api/admin/export?type=expenses&${range}`}
          className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5 text-xs"
        >
          Export expenses CSV
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <p className="text-xs text-[color:var(--color-muted)]">
            Total expenses in range
          </p>
          <p className="text-xl font-bold">{formatLKR(total)}</p>
        </div>
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <p className="text-xs text-[color:var(--color-muted)]">Entries</p>
          <p className="text-xl font-bold">{expenses.length}</p>
        </div>
        {categoryRows.slice(0, 2).map(([category, row]) => (
          <div
            key={category}
            className="rounded-lg border border-[color:var(--color-border)] bg-white p-3"
          >
            <p className="text-xs text-[color:var(--color-muted)]">
              {expenseCategoryLabel(category)}
            </p>
            <p className="text-xl font-bold">{formatLKR(row.total)}</p>
          </div>
        ))}
      </div>

      {EXPENSE_CATEGORIES.length > 0 && categoryRows.length > 0 && (
        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold">By category</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {categoryRows.map(([category, row]) => (
              <div
                key={category}
                className="flex items-center justify-between gap-2 rounded-md bg-[color:var(--color-surface)] px-3 py-2 text-sm"
              >
                <span>{expenseCategoryLabel(category)}</span>
                <span className="font-semibold">{formatLKR(row.total)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <ExpenseManager expenses={rows} />

      <p className="text-xs text-[color:var(--color-muted)]">
        Expense tracking is for shop running costs only. Stock purchases are
        recorded in{" "}
        <Link href="/admin/purchases" className="underline">
          Purchases
        </Link>{" "}
        and counted as cost of goods when items are sold.
      </p>
    </div>
  );
}
