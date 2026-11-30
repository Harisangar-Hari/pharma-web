import Link from "next/link";
import {
  FileText,
  ShoppingBag,
  Package,
  AlertTriangle,
  Clock,
  CalendarClock,
  Wallet,
} from "lucide-react";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { formatLKR } from "@/lib/currency";

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  await requirePage("dashboard.view");
  const sp = await searchParams;
  const settings = await getStoreSettings();

  const [
    pendingRx,
    pendingApproval,
    openOrders,
    totalProducts,
    lowStock,
    openShifts,
    expiring,
    credit,
  ] = await Promise.all([
    prisma.prescription.count({ where: { status: "PENDING" } }),
    prisma.order.count({ where: { status: "PENDING_APPROVAL" } }),
    prisma.order.count({
      where: { status: { in: ["PENDING", "CONFIRMED", "PACKED", "SHIPPED"] } },
    }),
    prisma.product.count(),
    prisma.product.count({
      where: { isActive: true, stock: { lt: settings.lowStockThreshold } },
    }),
    prisma.shift.count({ where: { status: "OPEN" } }),
    prisma.productBatch.count({
      where: {
        quantity: { gt: 0 },
        expiryDate: {
          lte: new Date(Date.now() + settings.expiryAlertDays * 86_400_000),
        },
      },
    }),
    prisma.user.aggregate({
      where: { creditBalance: { gt: 0 } },
      _sum: { creditBalance: true },
    }),
  ]);

  const cards = [
    { label: "Pending prescriptions", value: pendingRx, href: "/admin/prescriptions", icon: FileText, accent: pendingRx > 0 ? "text-[color:var(--color-danger)]" : "" },
    { label: "Awaiting approval", value: pendingApproval, href: "/admin/orders?status=PENDING_APPROVAL", icon: AlertTriangle, accent: pendingApproval > 0 ? "text-[color:var(--color-warning)]" : "" },
    { label: "Open orders", value: openOrders, href: "/admin/orders", icon: ShoppingBag },
    { label: "Products", value: totalProducts, href: "/admin/products", icon: Package },
    { label: "Open shifts", value: openShifts, href: "/admin/shifts", icon: Clock },
    { label: "Batches expiring", value: expiring, href: "/admin/expiry", icon: CalendarClock, accent: expiring > 0 ? "text-[color:var(--color-warning)]" : "" },
    { label: "Customer credit", value: formatLKR(Number(credit._sum.creditBalance ?? 0)), href: "/admin/customers", icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {sp.denied && (
        <div className="rounded-lg border border-[color:var(--color-danger)] bg-red-50 p-3 text-sm text-red-700">
          You do not have permission for <strong>{sp.denied}</strong>. Ask an
          administrator if you need access.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, href, icon: Icon, accent }) => (
          <Link
            key={label}
            href={href}
            className="rounded-lg border border-[color:var(--color-border)] bg-white p-4 hover:border-[color:var(--color-primary)]"
          >
            <Icon className={`mb-2 h-5 w-5 ${accent || "text-[color:var(--color-primary)]"}`} />
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-sm text-[color:var(--color-muted)]">{label}</p>
          </Link>
        ))}
      </div>

      {lowStock > 0 && (
        <div className="rounded-lg border border-[color:var(--color-warning)] bg-yellow-50 p-4 text-sm text-yellow-800">
          <strong>{lowStock}</strong> active product{lowStock === 1 ? "" : "s"} below{" "}
          {settings.lowStockThreshold} online units.{" "}
          <Link href="/admin/inventory?low=1" className="underline">
            Review inventory
          </Link>
        </div>
      )}
    </div>
  );
}
