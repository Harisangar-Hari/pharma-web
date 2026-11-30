import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { round2 } from "@/lib/settings";

function parseDate(value: string | undefined, fallback: Date, endOfDay = false) {
  if (!value) return fallback;
  const date = new Date(endOfDay ? `${value}T23:59:59` : value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requirePage("reports.view");
  const sp = await searchParams;

  const defaultFrom = new Date();
  defaultFrom.setDate(defaultFrom.getDate() - 30);
  defaultFrom.setHours(0, 0, 0, 0);
  const from = parseDate(sp.from, defaultFrom);
  const to = parseDate(sp.to, new Date(), true);

  const [orders, returns, expiredBatches, deadStock] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: { gte: from, lte: to },
        status: { not: "CANCELLED" },
      },
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        subtotal: true,
        discount: true,
        tax: true,
        shipping: true,
        total: true,
        paymentMethod: true,
        paymentStatus: true,
        items: {
          select: {
            productId: true,
            name: true,
            price: true,
            costPrice: true,
            quantity: true,
          },
        },
      },
      take: 5000,
    }),
    prisma.return.findMany({
      where: { createdAt: { gte: from, lte: to } },
      select: {
        returnNumber: true,
        createdAt: true,
        refundAmount: true,
        amountDue: true,
        refundMethod: true,
      },
    }),
    prisma.productBatch.findMany({
      where: { quantity: { gt: 0 }, expiryDate: { lt: new Date() } },
      select: { quantity: true, costPrice: true },
    }),
    prisma.product.findMany({
      where: { isActive: true, stock: { gt: 0 }, totalSold: { lt: 5 } },
      orderBy: { stock: "desc" },
      take: 8,
      select: { id: true, name: true, stock: true, totalSold: true, costPrice: true },
    }),
  ]);

  let revenue = 0;
  let discounts = 0;
  let tax = 0;
  let shipping = 0;
  let cogs = 0;
  const daily = new Map<string, { revenue: number; orders: number; profit: number }>();
  const products = new Map<string, { name: string; quantity: number; revenue: number; profit: number }>();
  const payments = new Map<string, { count: number; total: number }>();

  for (const order of orders) {
    const orderRevenue = Number(order.subtotal) - Number(order.discount);
    revenue += orderRevenue;
    discounts += Number(order.discount);
    tax += Number(order.tax);
    shipping += Number(order.shipping);

    const key = order.createdAt.toISOString().slice(0, 10);
    const day = daily.get(key) ?? { revenue: 0, orders: 0, profit: 0 };
    day.revenue += orderRevenue;
    day.orders += 1;

    const method = order.paymentMethod ?? "UNKNOWN";
    const payment = payments.get(method) ?? { count: 0, total: 0 };
    payment.count += 1;
    payment.total += Number(order.total);
    payments.set(method, payment);

    for (const item of order.items) {
      const itemCost = Number(item.costPrice) * item.quantity;
      const itemRevenue = Number(item.price) * item.quantity;
      cogs += itemCost;
      day.profit += itemRevenue - itemCost;

      const row = products.get(item.productId) ?? {
        name: item.name,
        quantity: 0,
        revenue: 0,
        profit: 0,
      };
      row.quantity += item.quantity;
      row.revenue += itemRevenue;
      row.profit += itemRevenue - itemCost;
      products.set(item.productId, row);
    }
    daily.set(key, day);
  }

  const refunds = returns.reduce((sum, row) => sum + Number(row.refundAmount), 0);
  const exchangeCollected = returns.reduce((sum, row) => sum + Number(row.amountDue), 0);
  const expiredValue = expiredBatches.reduce(
    (sum, batch) => sum + Number(batch.costPrice) * batch.quantity,
    0
  );

  const netRevenue = round2(revenue - refunds);
  const grossProfit = round2(revenue - cogs - refunds);
  const dailyRows = [...daily.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  const topProducts = [...products.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  const paymentRows = [...payments.entries()].sort((a, b) => b[1].total - a[1].total);
  const range = `from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`;

  const cards = [
    { label: "Orders", value: String(orders.length) },
    { label: "Revenue", value: formatLKR(revenue) },
    { label: "Refunds", value: formatLKR(refunds) },
    { label: "Net revenue", value: formatLKR(netRevenue) },
    { label: "Cost of goods", value: formatLKR(cogs) },
    { label: "Gross profit", value: formatLKR(grossProfit) },
    { label: "Tax collected", value: formatLKR(tax) },
    { label: "Expired stock at cost", value: formatLKR(expiredValue) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Reports</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            {from.toLocaleDateString("en-GB")} → {to.toLocaleDateString("en-GB")} ·
            cancelled orders excluded
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link href={`/api/admin/export?type=sales&${range}`} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Export sales CSV
          </Link>
          <Link href={`/api/admin/export?type=returns&${range}`} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Export returns CSV
          </Link>
          <Link href={`/api/admin/export?type=inventory`} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Export inventory CSV
          </Link>
        </div>
      </div>

      <form action="/admin/reports" className="flex flex-wrap items-end gap-2 rounded-lg border border-[color:var(--color-border)] bg-white p-3">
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
        <button type="submit" className="h-8 rounded-md bg-[color:var(--color-primary)] px-3 text-xs font-medium text-white">
          Apply
        </button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
            <p className="text-xs text-[color:var(--color-muted)]">{card.label}</p>
            <p className="text-xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Daily sales</h2>
          <div className="max-h-80 overflow-auto rounded-lg border border-[color:var(--color-border)] bg-white">
            <table className="w-full text-sm">
              <thead className="sticky top-0 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-right">Orders</th>
                  <th className="px-3 py-2 text-right">Revenue</th>
                  <th className="px-3 py-2 text-right">Profit</th>
                </tr>
              </thead>
              <tbody>
                {dailyRows.map(([date, row]) => (
                  <tr key={date} className="border-b border-[color:var(--color-border)] last:border-0">
                    <td className="px-3 py-1.5 text-xs">{date}</td>
                    <td className="px-3 py-1.5 text-right">{row.orders}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(row.revenue)}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(row.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {dailyRows.length === 0 && (
              <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">No sales in range.</p>
            )}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Top products</h2>
          <div className="overflow-hidden rounded-lg border border-[color:var(--color-border)] bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Revenue</th>
                  <th className="px-3 py-2 text-right">Profit</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((product) => (
                  <tr key={product.name} className="border-b border-[color:var(--color-border)] last:border-0">
                    <td className="px-3 py-1.5">{product.name}</td>
                    <td className="px-3 py-1.5 text-right">{product.quantity}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(product.revenue)}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(product.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {topProducts.length === 0 && (
              <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">No products sold.</p>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Payment mix</h2>
          <ul className="space-y-1 text-sm">
            {paymentRows.map(([method, row]) => (
              <li key={method} className="flex justify-between">
                <span className="text-[color:var(--color-muted)]">{method}</span>
                <span>{row.count} · {formatLKR(row.total)}</span>
              </li>
            ))}
            {paymentRows.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">—</li>}
          </ul>
          <p className="mt-2 text-xs text-[color:var(--color-muted)]">
            Exchange balance collected: {formatLKR(exchangeCollected)}
          </p>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Returns in range</h2>
          <p className="text-2xl font-bold">{returns.length}</p>
          <p className="text-xs text-[color:var(--color-muted)]">
            Refunded {formatLKR(refunds)} · collected on exchanges{" "}
            {formatLKR(exchangeCollected)}
          </p>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Dead stock</h2>
          <ul className="space-y-1 text-xs">
            {deadStock.map((product) => (
              <li key={product.id} className="flex justify-between gap-2">
                <span className="truncate">{product.name}</span>
                <span className="whitespace-nowrap text-[color:var(--color-muted)]">
                  {product.stock} units
                </span>
              </li>
            ))}
            {deadStock.length === 0 && <li className="text-[color:var(--color-muted)]">None.</li>}
          </ul>
        </section>
      </div>

      <p className="text-xs text-[color:var(--color-muted)]">
        Profit uses the cost price captured on each sale line, so changing a
        product&apos;s cost later does not rewrite history.
      </p>
    </div>
  );
}
