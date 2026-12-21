import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { getStoreSettings, round2 } from "@/lib/settings";
import { expenseCategoryLabel } from "@/lib/expenses";

function parseDate(value: string | undefined, fallback: Date, endOfDay = false) {
  if (!value) return fallback;
  const date = new Date(endOfDay ? `${value}T23:59:59` : value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function pct(part: number, whole: number) {
  if (!whole) return "—";
  return `${Math.round((part / whole) * 1000) / 10}%`;
}

function paymentLabel(method: string) {
  switch (method) {
    case "STORE_CREDIT":
      return "Store credit";
    case "COD":
      return "Cash on delivery";
    case "NET_BANKING":
      return "Net banking";
    default:
      return method.charAt(0) + method.slice(1).toLowerCase();
  }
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
  const now = new Date();
  const settings = await getStoreSettings();
  const nearExpiryEnd = new Date(
    now.getTime() + settings.expiryAlertDays * 86_400_000
  );

  const [
    orders,
    returns,
    expenses,
    purchases,
    inventory,
    expiredBatches,
    nearExpiryBatches,
    deadStock,
    creditAgg,
    loyaltyAgg,
    lowStockCount,
  ] = await Promise.all([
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
        location: { select: { name: true } },
        shift: {
          select: {
            shiftNumber: true,
            openedBy: { select: { name: true } },
          },
        },
        items: {
          select: {
            productId: true,
            name: true,
            price: true,
            costPrice: true,
            quantity: true,
            product: {
              select: { category: { select: { name: true } } },
            },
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
        exchangeTotal: true,
        refundMethod: true,
      },
    }),
    prisma.expense.findMany({
      where: { expenseDate: { gte: from, lte: to } },
      orderBy: { expenseDate: "desc" },
      select: {
        id: true,
        expenseDate: true,
        category: true,
        description: true,
        amount: true,
        paidTo: true,
      },
      take: 2000,
    }),
    prisma.purchase.findMany({
      where: { createdAt: { gte: from, lte: to }, status: { not: "CANCELLED" } },
      select: {
        createdAt: true,
        status: true,
        total: true,
        supplier: { select: { name: true } },
      },
    }),
    prisma.inventoryItem.findMany({
      where: { quantity: { gt: 0 } },
      select: {
        quantity: true,
        location: { select: { name: true, type: true } },
        product: { select: { price: true, costPrice: true } },
      },
    }),
    prisma.productBatch.findMany({
      where: { quantity: { gt: 0 }, expiryDate: { lt: now } },
      select: { quantity: true, costPrice: true },
    }),
    prisma.productBatch.findMany({
      where: {
        quantity: { gt: 0 },
        expiryDate: { gte: now, lte: nearExpiryEnd },
      },
      select: { quantity: true, costPrice: true },
    }),
    prisma.product.findMany({
      where: { isActive: true, stock: { gt: 0 }, totalSold: { lt: 5 } },
      orderBy: { stock: "desc" },
      take: 8,
      select: { id: true, name: true, stock: true, totalSold: true },
    }),
    prisma.user.aggregate({
      where: { role: "CUSTOMER", creditBalance: { gt: 0 } },
      _sum: { creditBalance: true },
      _count: true,
    }),
    prisma.user.aggregate({
      where: { role: "CUSTOMER", loyaltyPoints: { gt: 0 } },
      _sum: { loyaltyPoints: true },
    }),
    prisma.product.count({
      where: { isActive: true, stock: { lt: settings.lowStockThreshold } },
    }),
  ]);

  let revenue = 0;
  let discounts = 0;
  let taxCollected = 0;
  let shipping = 0;
  let cogs = 0;
  const daily = new Map<
    string,
    { revenue: number; orders: number; profit: number; expenses: number }
  >();
  const products = new Map<
    string,
    { name: string; quantity: number; revenue: number; profit: number }
  >();
  const payments = new Map<string, { count: number; total: number }>();
  const locations = new Map<
    string,
    { orders: number; revenue: number; profit: number }
  >();
  const cashiers = new Map<string, { orders: number; revenue: number }>();
  const categories = new Map<
    string,
    { quantity: number; revenue: number; profit: number }
  >();

  for (const order of orders) {
    const orderRevenue = Number(order.subtotal) - Number(order.discount);
    revenue += orderRevenue;
    discounts += Number(order.discount);
    taxCollected += Number(order.tax);
    shipping += Number(order.shipping);

    const key = order.createdAt.toISOString().slice(0, 10);
    const day = daily.get(key) ?? {
      revenue: 0,
      orders: 0,
      profit: 0,
      expenses: 0,
    };
    day.revenue += orderRevenue;
    day.orders += 1;

    const method = order.paymentMethod ?? "UNKNOWN";
    const payment = payments.get(method) ?? { count: 0, total: 0 };
    payment.count += 1;
    payment.total += Number(order.total);
    payments.set(method, payment);

    const locationName = order.location?.name ?? "Online";
    const location =
      locations.get(locationName) ?? { orders: 0, revenue: 0, profit: 0 };
    location.orders += 1;
    location.revenue += orderRevenue;

    const cashierName = order.shift?.openedBy.name ?? "Online / no shift";
    const cashier =
      cashiers.get(cashierName) ?? { orders: 0, revenue: 0 };
    cashier.orders += 1;
    cashier.revenue += orderRevenue;

    let orderProfit = 0;
    for (const item of order.items) {
      const itemCost = Number(item.costPrice) * item.quantity;
      const itemRevenue = Number(item.price) * item.quantity;
      cogs += itemCost;
      day.profit += itemRevenue - itemCost;
      orderProfit += itemRevenue - itemCost;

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

      const categoryName = item.product.category.name;
      const category =
        categories.get(categoryName) ?? { quantity: 0, revenue: 0, profit: 0 };
      category.quantity += item.quantity;
      category.revenue += itemRevenue;
      category.profit += itemRevenue - itemCost;
      categories.set(categoryName, category);
    }
    location.profit += orderProfit;
    locations.set(locationName, location);
    cashiers.set(cashierName, cashier);
    daily.set(key, day);
  }

  let expensesTotal = 0;
  const expensesByCategory = new Map<string, { count: number; total: number }>();
  for (const expense of expenses) {
    const amount = Number(expense.amount);
    expensesTotal += amount;
    const category = expensesByCategory.get(expense.category) ?? {
      count: 0,
      total: 0,
    };
    category.count += 1;
    category.total += amount;
    expensesByCategory.set(expense.category, category);

    const key = expense.expenseDate.toISOString().slice(0, 10);
    const day = daily.get(key) ?? {
      revenue: 0,
      orders: 0,
      profit: 0,
      expenses: 0,
    };
    day.expenses += amount;
    daily.set(key, day);
  }

  let purchasesTotal = 0;
  let purchasesReceivedTotal = 0;
  const purchasesBySupplier = new Map<
    string,
    { count: number; total: number; received: number }
  >();
  for (const purchase of purchases) {
    const amount = Number(purchase.total);
    purchasesTotal += amount;
    if (purchase.status === "RECEIVED") purchasesReceivedTotal += amount;
    const row = purchasesBySupplier.get(purchase.supplier.name) ?? {
      count: 0,
      total: 0,
      received: 0,
    };
    row.count += 1;
    row.total += amount;
    if (purchase.status === "RECEIVED") row.received += amount;
    purchasesBySupplier.set(purchase.supplier.name, row);
  }

  let stockCost = 0;
  let stockRetail = 0;
  const stockByLocation = new Map<
    string,
    { units: number; cost: number; retail: number }
  >();
  for (const row of inventory) {
    const cost = Number(row.product.costPrice) * row.quantity;
    const retail = Number(row.product.price) * row.quantity;
    stockCost += cost;
    stockRetail += retail;
    const location = stockByLocation.get(row.location.name) ?? {
      units: 0,
      cost: 0,
      retail: 0,
    };
    location.units += row.quantity;
    location.cost += cost;
    location.retail += retail;
    stockByLocation.set(row.location.name, location);
  }

  const refunds = returns.reduce((sum, row) => sum + Number(row.refundAmount), 0);
  const exchangeTotal = returns.reduce(
    (sum, row) => sum + Number(row.exchangeTotal),
    0
  );
  const exchangeCollected = returns.reduce(
    (sum, row) => sum + Number(row.amountDue),
    0
  );
  const expiredValue = expiredBatches.reduce(
    (sum, batch) => sum + Number(batch.costPrice) * batch.quantity,
    0
  );
  const nearExpiryValue = nearExpiryBatches.reduce(
    (sum, batch) => sum + Number(batch.costPrice) * batch.quantity,
    0
  );

  const netRevenue = round2(revenue - refunds);
  const grossProfit = round2(revenue - cogs - refunds);
  const netProfit = round2(grossProfit - expensesTotal);
  const avgBill = orders.length ? revenue / orders.length : 0;
  const grossMargin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
  const netMargin = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;

  const creditOutstanding = Number(creditAgg._sum.creditBalance ?? 0);
  const creditCustomers = creditAgg._count;
  const loyaltyPoints = loyaltyAgg._sum.loyaltyPoints ?? 0;
  const loyaltyValue = loyaltyPoints * settings.loyaltyPointValue;

  const dailyRows = [...daily.entries()].sort((a, b) =>
    a[0] < b[0] ? 1 : -1
  );
  const topProducts = [...products.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);
  const paymentRows = [...payments.entries()].sort(
    (a, b) => b[1].total - a[1].total
  );
  const locationRows = [...locations.entries()].sort(
    (a, b) => b[1].revenue - a[1].revenue
  );
  const cashierRows = [...cashiers.entries()].sort(
    (a, b) => b[1].revenue - a[1].revenue
  );
  const categoryRows = [...categories.entries()].sort(
    (a, b) => b[1].revenue - a[1].revenue
  );
  const expenseRows = [...expensesByCategory.entries()].sort(
    (a, b) => b[1].total - a[1].total
  );
  const purchaseRows = [...purchasesBySupplier.entries()].sort(
    (a, b) => b[1].total - a[1].total
  );
  const stockRows = [...stockByLocation.entries()].sort(
    (a, b) => b[1].cost - a[1].cost
  );

  const range = `from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`;

  const cards = [
    { label: "Bills / orders", value: String(orders.length) },
    { label: "Sales revenue", value: formatLKR(revenue) },
    { label: "Refunds", value: formatLKR(refunds) },
    { label: "Net revenue", value: formatLKR(netRevenue) },
    { label: "Cost of goods", value: formatLKR(cogs) },
    { label: "Gross profit", value: formatLKR(grossProfit) },
    { label: "Operating expenses", value: formatLKR(expensesTotal) },
    { label: "Net profit", value: formatLKR(netProfit) },
    { label: "Discounts given", value: formatLKR(discounts) },
    { label: "Tax collected", value: formatLKR(taxCollected) },
    { label: "Average bill", value: formatLKR(avgBill) },
    { label: "Stock value at cost", value: formatLKR(stockCost) },
  ];

  const pnlRows = [
    { label: "Sales (subtotal less discounts)", value: revenue },
    { label: "Less: refunds", value: -refunds },
    { label: "Net revenue", value: netRevenue, strong: true },
    { label: "Less: cost of goods sold", value: -cogs },
    { label: "Gross profit", value: grossProfit, strong: true },
    { label: "Less: operating expenses", value: -expensesTotal },
    { label: "Net profit", value: netProfit, strong: true },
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
            Sales CSV
          </Link>
          <Link href={`/api/admin/export?type=returns&${range}`} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Returns CSV
          </Link>
          <Link href={`/api/admin/export?type=expenses&${range}`} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Expenses CSV
          </Link>
          <Link href={`/api/admin/export?type=purchases&${range}`} className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Purchases CSV
          </Link>
          <Link href="/api/admin/export?type=inventory" className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Inventory CSV
          </Link>
          <Link href="/api/admin/export?type=products" className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Products CSV
          </Link>
          <Link href="/api/admin/export?type=customers" className="rounded-md border border-[color:var(--color-border)] bg-white px-3 py-1.5">
            Customers CSV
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
        <div className="ml-auto flex flex-wrap gap-1.5 text-xs">
          <Link href={`/admin/reports?from=${new Date().toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`} className="rounded-md border border-[color:var(--color-border)] px-2 py-1">
            Today
          </Link>
          <Link href="/admin/reports" className="rounded-md border border-[color:var(--color-border)] px-2 py-1">
            Last 30 days
          </Link>
          <Link
            href={`/admin/reports?from=${new Date(new Date().getFullYear(), new Date().getMonth(), 1).toLocaleDateString("en-CA")}&to=${new Date().toISOString().slice(0, 10)}`}
            className="rounded-md border border-[color:var(--color-border)] px-2 py-1"
          >
            This month
          </Link>
        </div>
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
        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-4">
          <h2 className="mb-2 text-base font-semibold">Profit &amp; loss</h2>
          <dl className="space-y-1.5 text-sm">
            {pnlRows.map((row) => (
              <div
                key={row.label}
                className={`flex justify-between gap-3 rounded-md px-2 py-1.5 ${
                  row.strong
                    ? "bg-[color:var(--color-surface)] font-bold"
                    : ""
                }`}
              >
                <dt>{row.label}</dt>
                <dd className={row.value < 0 ? "text-red-700" : ""}>
                  {formatLKR(row.value)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-[color:var(--color-muted)]">
            Gross margin {grossMargin.toFixed(1)}% · Net margin{" "}
            {netMargin.toFixed(1)}% · Shipping collected {formatLKR(shipping)} ·{" "}
            {lowStockCount} product{lowStockCount === 1 ? "" : "s"} below{" "}
            {settings.lowStockThreshold} units
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Daily sales &amp; expenses</h2>
          <div className="max-h-80 overflow-auto rounded-lg border border-[color:var(--color-border)] bg-white">
            <table className="w-full text-sm">
              <thead className="sticky top-0 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 text-right">Bills</th>
                  <th className="px-3 py-2 text-right">Revenue</th>
                  <th className="px-3 py-2 text-right">Gross profit</th>
                  <th className="px-3 py-2 text-right">Expenses</th>
                </tr>
              </thead>
              <tbody>
                {dailyRows.map(([date, row]) => (
                  <tr key={date} className="border-b border-[color:var(--color-border)] last:border-0">
                    <td className="px-3 py-1.5 text-xs">{date}</td>
                    <td className="px-3 py-1.5 text-right">{row.orders}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(row.revenue)}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(row.profit)}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(row.expenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {dailyRows.length === 0 && (
              <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">No sales or expenses in range.</p>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Top products</h2>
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

        <section className="space-y-2">
          <h2 className="text-base font-semibold">Sales by category</h2>
          <div className="overflow-hidden rounded-lg border border-[color:var(--color-border)] bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Revenue</th>
                  <th className="px-3 py-2 text-right">Share</th>
                </tr>
              </thead>
              <tbody>
                {categoryRows.map(([name, row]) => (
                  <tr key={name} className="border-b border-[color:var(--color-border)] last:border-0">
                    <td className="px-3 py-1.5">{name}</td>
                    <td className="px-3 py-1.5 text-right">{row.quantity}</td>
                    <td className="px-3 py-1.5 text-right">{formatLKR(row.revenue)}</td>
                    <td className="px-3 py-1.5 text-right">{pct(row.revenue, revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {categoryRows.length === 0 && (
              <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">No category sales.</p>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Payment mix</h2>
          <ul className="space-y-1 text-sm">
            {paymentRows.map(([method, row]) => (
              <li key={method} className="flex justify-between gap-2">
                <span className="text-[color:var(--color-muted)]">
                  {paymentLabel(method)}
                </span>
                <span>{row.count} · {formatLKR(row.total)}</span>
              </li>
            ))}
            {paymentRows.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">—</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Sales by branch</h2>
          <ul className="space-y-1 text-sm">
            {locationRows.map(([name, row]) => (
              <li key={name} className="flex justify-between gap-2">
                <span className="truncate text-[color:var(--color-muted)]">{name}</span>
                <span className="whitespace-nowrap">
                  {row.orders} · {formatLKR(row.revenue)}
                </span>
              </li>
            ))}
            {locationRows.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">—</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Sales by cashier / shift</h2>
          <ul className="space-y-1 text-sm">
            {cashierRows.map(([name, row]) => (
              <li key={name} className="flex justify-between gap-2">
                <span className="truncate text-[color:var(--color-muted)]">{name}</span>
                <span className="whitespace-nowrap">
                  {row.orders} · {formatLKR(row.revenue)}
                </span>
              </li>
            ))}
            {cashierRows.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">—</li>}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Expenses by category</h2>
            <Link href="/admin/expenses" className="text-xs text-[color:var(--color-primary)] hover:underline">
              Manage →
            </Link>
          </div>
          <ul className="space-y-1 text-sm">
            {expenseRows.map(([category, row]) => (
              <li key={category} className="flex justify-between gap-2">
                <span className="text-[color:var(--color-muted)]">
                  {expenseCategoryLabel(category)}
                </span>
                <span>{row.count} · {formatLKR(row.total)}</span>
              </li>
            ))}
            {expenseRows.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">No expenses in range.</li>}
          </ul>
          <p className="mt-2 border-t border-[color:var(--color-border)] pt-2 text-sm font-semibold">
            Total expenses: {formatLKR(expensesTotal)}
          </p>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Purchases by supplier</h2>
            <Link href="/admin/purchases" className="text-xs text-[color:var(--color-primary)] hover:underline">
              Purchases →
            </Link>
          </div>
          <ul className="space-y-1 text-sm">
            {purchaseRows.map(([name, row]) => (
              <li key={name} className="flex justify-between gap-2">
                <span className="truncate text-[color:var(--color-muted)]">{name}</span>
                <span className="whitespace-nowrap">{row.count} · {formatLKR(row.total)}</span>
              </li>
            ))}
            {purchaseRows.length === 0 && <li className="text-xs text-[color:var(--color-muted)]">No purchases in range.</li>}
          </ul>
          <p className="mt-2 border-t border-[color:var(--color-border)] pt-2 text-xs text-[color:var(--color-muted)]">
            Total {formatLKR(purchasesTotal)} · received {formatLKR(purchasesReceivedTotal)}
          </p>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Returns &amp; customer balances</h2>
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">Returns in range</span>
              <span>{returns.length}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">Refunded</span>
              <span>{formatLKR(refunds)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">Exchange value</span>
              <span>{formatLKR(exchangeTotal)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">Collected on exchanges</span>
              <span>{formatLKR(exchangeCollected)}</span>
            </li>
            <li className="flex justify-between gap-2 border-t border-[color:var(--color-border)] pt-1">
              <span className="text-[color:var(--color-muted)]">
                Store credit outstanding ({creditCustomers})
              </span>
              <span>{formatLKR(creditOutstanding)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">
                Loyalty points outstanding ({loyaltyPoints})
              </span>
              <span>{formatLKR(loyaltyValue)}</span>
            </li>
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Stock valuation by branch</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="py-1">Branch</th>
                  <th className="py-1 text-right">Units</th>
                  <th className="py-1 text-right">At cost</th>
                  <th className="py-1 text-right">At retail</th>
                </tr>
              </thead>
              <tbody>
                {stockRows.map(([name, row]) => (
                  <tr key={name} className="border-t border-[color:var(--color-border)]">
                    <td className="py-1.5">{name}</td>
                    <td className="py-1.5 text-right">{row.units}</td>
                    <td className="py-1.5 text-right">{formatLKR(row.cost)}</td>
                    <td className="py-1.5 text-right">{formatLKR(row.retail)}</td>
                  </tr>
                ))}
                <tr className="border-t border-[color:var(--color-border)] font-semibold">
                  <td className="py-1.5">Total</td>
                  <td className="py-1.5 text-right">
                    {stockRows.reduce((sum, [, row]) => sum + row.units, 0)}
                  </td>
                  <td className="py-1.5 text-right">{formatLKR(stockCost)}</td>
                  <td className="py-1.5 text-right">{formatLKR(stockRetail)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Expiry risk (at cost)</h2>
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">
                Expired batches
              </span>
              <span>{formatLKR(expiredValue)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">
                Expiring within {settings.expiryAlertDays} days
              </span>
              <span>{formatLKR(nearExpiryValue)}</span>
            </li>
            <li className="flex justify-between gap-2">
              <span className="text-[color:var(--color-muted)]">
                Expired units
              </span>
              <span>
                {expiredBatches.reduce((sum, batch) => sum + batch.quantity, 0)}
              </span>
            </li>
          </ul>
          <p className="mt-2 text-xs text-[color:var(--color-muted)]">
            Check the Expiry &amp; batches page to write off expired stock.
          </p>
        </section>

        <section className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
          <h2 className="mb-2 text-sm font-semibold">Dead stock (slow movers)</h2>
          <ul className="space-y-1 text-xs">
            {deadStock.map((product) => (
              <li key={product.id} className="flex justify-between gap-2">
                <span className="truncate">{product.name}</span>
                <span className="whitespace-nowrap text-[color:var(--color-muted)]">
                  {product.stock} units · sold {product.totalSold}
                </span>
              </li>
            ))}
            {deadStock.length === 0 && <li className="text-[color:var(--color-muted)]">None.</li>}
          </ul>
        </section>
      </div>

      {expenses.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Expense entries in range</h2>
          <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Paid to</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {expenses.slice(0, 25).map((expense) => (
                  <tr key={expense.id} className="border-b border-[color:var(--color-border)] last:border-0">
                    <td className="whitespace-nowrap px-3 py-1.5 text-xs">
                      {expense.expenseDate.toLocaleDateString("en-GB")}
                    </td>
                    <td className="px-3 py-1.5 text-xs">
                      {expenseCategoryLabel(expense.category)}
                    </td>
                    <td className="px-3 py-1.5">{expense.description}</td>
                    <td className="px-3 py-1.5 text-xs">{expense.paidTo ?? "—"}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right font-semibold">
                      {formatLKR(Number(expense.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="text-xs text-[color:var(--color-muted)]">
        Profit uses the cost price captured on each sale line, so changing a
        product&apos;s cost later does not rewrite history. Net profit is gross
        profit minus operating expenses.
      </p>
    </div>
  );
}
