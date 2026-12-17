import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import type { Prisma } from "@/prisma/generated/prisma/client";
import { PageHeader } from "@/components/ui/page-header";
import { Users } from "lucide-react";

const PAGE_SIZE = 25;

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requirePage("customers.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const where: Prisma.UserWhereInput = {
    role: "CUSTOMER",
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [customers, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        creditBalance: true,
        createdAt: true,
        _count: { select: { orders: true, prescriptions: true } },
        orders: {
          where: { paymentStatus: "PAID" },
          select: { total: true },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title="Customers"
        description="Accounts, order history, prescriptions and store credit."
        icon={Users}
      />

      <form action="/admin/customers" className="flex items-end gap-2 rounded-lg border border-[color:var(--color-border)] bg-white p-3">
        <label className="text-xs font-medium">
          Search
          <input
            name="q"
            defaultValue={q}
            placeholder="Name, email or phone"
            className="mt-1 block h-8 w-64 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
          />
        </label>
        <button type="submit" className="h-8 rounded-md bg-[color:var(--color-primary)] px-3 text-xs font-medium text-white">
          Search
        </button>
        {q && (
          <Link href="/admin/customers" className="pb-1 text-xs text-[color:var(--color-muted)] underline">
            Clear
          </Link>
        )}
      </form>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Customer</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Joined</th>
              <th className="px-4 py-2 text-right">Orders</th>
              <th className="px-4 py-2 text-right">Paid</th>
              <th className="px-4 py-2 text-right">Rx</th>
              <th className="px-4 py-2 text-right">Credit</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => {
              const paid = customer.orders.reduce(
                (sum, order) => sum + Number(order.total),
                0
              );
              return (
                <tr key={customer.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2">
                    <p className="font-medium">{customer.name}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">{customer.email}</p>
                  </td>
                  <td className="px-4 py-2 text-xs">{customer.phone ?? "—"}</td>
                  <td className="px-4 py-2 text-xs">
                    {customer.createdAt.toLocaleDateString("en-GB")}
                  </td>
                  <td className="px-4 py-2 text-right">{customer._count.orders}</td>
                  <td className="px-4 py-2 text-right">{formatLKR(paid)}</td>
                  <td className="px-4 py-2 text-right">{customer._count.prescriptions}</td>
                  <td className="px-4 py-2 text-right">
                    {Number(customer.creditBalance) > 0
                      ? formatLKR(Number(customer.creditBalance))
                      : "—"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link
                      href={`/admin/customers/${customer.id}`}
                      className="text-xs text-[color:var(--color-primary)] hover:underline"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {customers.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No customers match this search.
          </p>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[color:var(--color-muted)]">
            Page {page} of {totalPages} · {total} customers
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}
                className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
                className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
