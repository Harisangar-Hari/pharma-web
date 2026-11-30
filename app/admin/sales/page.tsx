import Link from "next/link";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { OrderStatusBadge } from "@/components/account/order-status-badge";
import { SaleRowActions } from "@/components/admin/sale-row-actions";
import type {
  OrderStatus,
  PaymentStatus,
  Prisma,
} from "@/prisma/generated/prisma/client";

const PAGE_SIZE = 25;

const STATUSES = [
  "ALL",
  "PENDING",
  "PENDING_APPROVAL",
  "CONFIRMED",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
] as const;

const PAYMENTS = ["ALL", "UNPAID", "PAID", "REFUNDED", "FAILED"] as const;

const CHANNELS = [
  { value: "ALL", label: "All channels" },
  { value: "COUNTER", label: "Counter (POS)" },
  { value: "ONLINE", label: "Online" },
] as const;

type Search = {
  q?: string;
  from?: string;
  to?: string;
  status?: string;
  channel?: string;
  payment?: string;
  page?: string;
};

function parseDate(value: string | undefined, endOfDay = false) {
  if (!value) return null;
  const d = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00"}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export default async function AdminSalesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const session = await requirePage("sales.view");
  const sp = await searchParams;
  const canEditSales = can(session.role, "sales.edit");
  const canCancelSales = can(session.role, "sales.cancel");

  const q = sp.q?.trim() ?? "";
  const from = sp.from ?? "";
  const to = sp.to ?? "";

  const statusParam = sp.status ?? "ALL";
  const status = (STATUSES as readonly string[]).includes(statusParam)
    ? statusParam
    : "ALL";
  const paymentParam = sp.payment ?? "ALL";
  const payment = (PAYMENTS as readonly string[]).includes(paymentParam)
    ? paymentParam
    : "ALL";
  const channelParam = sp.channel ?? "ALL";
  const channel = CHANNELS.some((c) => c.value === channelParam)
    ? channelParam
    : "ALL";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const and: Prisma.OrderWhereInput[] = [];
  if (q) {
    and.push({
      OR: [
        { orderNumber: { contains: q, mode: "insensitive" } },
        { customerName: { contains: q, mode: "insensitive" } },
        { customerPhone: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  const fromDate = parseDate(from);
  if (fromDate) and.push({ createdAt: { gte: fromDate } });
  const toDate = parseDate(to, true);
  if (toDate) and.push({ createdAt: { lte: toDate } });
  if (status !== "ALL") and.push({ status: status as OrderStatus });
  if (payment !== "ALL") and.push({ paymentStatus: payment as PaymentStatus });
  if (channel === "COUNTER") and.push({ location: { type: "STORE" } });
  if (channel === "ONLINE") {
    and.push({ OR: [{ location: { type: "ONLINE" } }, { locationId: null }] });
  }

  const where: Prisma.OrderWhereInput = and.length ? { AND: and } : {};
  const grossWhere: Prisma.OrderWhereInput = {
    AND: [...and, { status: { not: "CANCELLED" } }],
  };
  const returnWhere: Prisma.ReturnWhereInput = {};
  if (fromDate || toDate) {
    returnWhere.createdAt = {
      ...(fromDate ? { gte: fromDate } : {}),
      ...(toDate ? { lte: toDate } : {}),
    };
  }

  const [orders, totalCount, gross, refunds] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: { select: { name: true, email: true } },
        items: { select: { name: true, quantity: true } },
        location: { select: { name: true, type: true } },
        returns: { select: { id: true } },
      },
    }),
    prisma.order.count({ where }),
    prisma.order.aggregate({ where: grossWhere, _sum: { total: true } }),
    prisma.return.aggregate({
      where: returnWhere,
      _sum: { refundAmount: true },
      _count: { _all: true },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const hrefFor = (nextPage: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (status !== "ALL") params.set("status", status);
    if (payment !== "ALL") params.set("payment", payment);
    if (channel !== "ALL") params.set("channel", channel);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    return qs ? `/admin/sales?${qs}` : "/admin/sales";
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Sales</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Every counter bill and online order. Reprint, correct, cancel or
            take a return.
          </p>
        </div>
        <Link
          href="/admin/returns/new"
          className="rounded-md bg-[color:var(--color-primary)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          + New return
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">
            Sales found
          </p>
          <p className="text-xl font-bold">{totalCount}</p>
        </div>
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">
            Gross (excl. cancelled)
          </p>
          <p className="text-xl font-bold">
            {formatLKR(Number(gross._sum.total ?? 0))}
          </p>
        </div>
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">
            Returns
          </p>
          <p className="text-xl font-bold">{refunds._count._all}</p>
        </div>
        <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <p className="text-xs uppercase text-[color:var(--color-muted)]">
            Refunded
          </p>
          <p className="text-xl font-bold">
            {formatLKR(Number(refunds._sum.refundAmount ?? 0))}
          </p>
        </div>
      </div>

      <form
        action="/admin/sales"
        className="grid gap-2 rounded-lg border border-[color:var(--color-border)] bg-white p-3 sm:grid-cols-2 lg:grid-cols-7"
      >
        <input
          name="q"
          defaultValue={q}
          placeholder="Bill no, customer, phone"
          className="h-8 rounded-lg border border-[color:var(--color-border)] px-2.5 text-sm lg:col-span-2"
        />
        <input
          type="date"
          name="from"
          defaultValue={from}
          className="h-8 rounded-lg border border-[color:var(--color-border)] px-2.5 text-sm"
        />
        <input
          type="date"
          name="to"
          defaultValue={to}
          className="h-8 rounded-lg border border-[color:var(--color-border)] px-2.5 text-sm"
        />
        <select
          name="status"
          defaultValue={status}
          className="h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === "ALL" ? "All statuses" : s}
            </option>
          ))}
        </select>
        <select
          name="channel"
          defaultValue={channel}
          className="h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
        >
          {CHANNELS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          name="payment"
          defaultValue={payment}
          className="h-8 rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
        >
          {PAYMENTS.map((p) => (
            <option key={p} value={p}>
              {p === "ALL" ? "All payments" : p}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2 lg:col-span-7">
          <button
            type="submit"
            className="h-8 rounded-md bg-[color:var(--color-primary)] px-3 text-sm font-medium text-white hover:opacity-90"
          >
            Apply filters
          </button>
          <Link
            href="/admin/sales"
            className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
          >
            Reset
          </Link>
        </div>
      </form>

      {orders.length === 0 ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-8 text-center text-sm text-[color:var(--color-muted)]">
          No sales match these filters.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Bill</th>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Channel</th>
                <th className="px-4 py-2">Items</th>
                <th className="px-4 py-2">Payment</th>
                <th className="px-4 py-2 text-right">Total</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const units = o.items.reduce((sum, i) => sum + i.quantity, 0);
                return (
                  <tr
                    key={o.id}
                    className="border-b border-[color:var(--color-border)] last:border-0"
                  >
                    <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                      {o.createdAt.toLocaleDateString()}
                      <span className="block">
                        {o.createdAt.toLocaleTimeString()}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs font-medium">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-2">
                      <p>
                        {o.user?.name ?? o.customerName ?? "Walk-in customer"}
                      </p>
                      <p className="text-xs text-[color:var(--color-muted)]">
                        {o.user?.email ?? o.customerPhone ?? "Counter sale"}
                      </p>
                    </td>
                    <td className="px-4 py-2 text-xs">
                      {o.location?.type === "STORE"
                        ? `Counter · ${o.location.name}`
                        : "Online"}
                    </td>
                    <td className="px-4 py-2 text-xs">
                      {units} item{units === 1 ? "" : "s"}
                    </td>
                    <td className="px-4 py-2 text-xs">
                      {o.paymentMethod ?? "—"}
                      <span className="block text-[color:var(--color-muted)]">
                        {o.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right font-medium">
                      {formatLKR(Number(o.total))}
                    </td>
                    <td className="px-4 py-2">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-2">
                      <SaleRowActions
                        orderId={o.id}
                        status={o.status}
                        hasReturns={o.returns.length > 0}
                        canEdit={canEditSales}
                        canCancel={canCancelSales}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-[color:var(--color-muted)]">
            Page {page} of {totalPages} · {totalCount} sales
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={hrefFor(page - 1)}
                className="rounded border border-[color:var(--color-border)] bg-white px-3 py-1 hover:border-[color:var(--color-primary)]"
              >
                ← Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={hrefFor(page + 1)}
                className="rounded border border-[color:var(--color-border)] bg-white px-3 py-1 hover:border-[color:var(--color-primary)]"
              >
                Next →
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
