import Link from "next/link";
import {
  FileText,
  ShoppingBag,
  Package,
  AlertTriangle,
  Clock,
  CalendarClock,
  Wallet,
  ArrowRight,
  Sparkles,
  BarChart3,
  Gift,
  TicketPercent,
  MonitorSmartphone,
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
  const session = await requirePage("dashboard.view");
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
    {
      label: "Pending prescriptions",
      value: pendingRx,
      href: "/admin/prescriptions",
      icon: FileText,
      helper: "Awaiting pharmacist review",
      accent: pendingRx > 0 ? "from-rose-500 to-red-600" : "from-blue-700 to-sky-500",
    },
    {
      label: "Awaiting approval",
      value: pendingApproval,
      href: "/admin/orders?status=PENDING_APPROVAL",
      icon: AlertTriangle,
      helper: "Orders needing action",
      accent: pendingApproval > 0 ? "from-amber-500 to-orange-600" : "from-blue-700 to-sky-500",
    },
    {
      label: "Open orders",
      value: openOrders,
      href: "/admin/orders",
      icon: ShoppingBag,
      helper: "In progress orders",
      accent: "from-sky-500 to-blue-600",
    },
    {
      label: "Products",
      value: totalProducts,
      href: "/admin/products",
      icon: Package,
      helper: "Active storefront catalog",
      accent: "from-blue-600 to-sky-500",
    },
    {
      label: "Open shifts",
      value: openShifts,
      href: "/admin/shifts",
      icon: Clock,
      helper: "Counter shifts running",
      accent: "from-blue-800 to-blue-500",
    },
    {
      label: "Batches expiring",
      value: expiring,
      href: "/admin/expiry",
      icon: CalendarClock,
      helper: "Within alert window",
      accent: expiring > 0 ? "from-amber-500 to-yellow-600" : "from-blue-700 to-sky-500",
    },
    {
      label: "Customer credit",
      value: formatLKR(Number(credit._sum.creditBalance ?? 0)),
      href: "/admin/customers",
      icon: Wallet,
      helper: "Outstanding balances",
      accent: "from-sky-600 to-blue-700",
    },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#071e40_0%,#123a72_42%,#1d4e9e_74%,#3d7bd0_100%)] p-6 text-white shadow-[0_28px_58px_-36px_rgba(7,30,64,0.8)] sm:p-8">
        <div className="metal-sheen pointer-events-none absolute inset-0" /><div className="metal-hairline pointer-events-none absolute inset-x-8 top-0" /><div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-sky-300/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-blue-200/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0">
            <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-100">
              <Sparkles className="h-3.5 w-3.5 text-sky-200" />
              Pharmacy overview
            </p>
            <h1 className="page-heading text-2xl text-white sm:text-3xl">
              Welcome back, {session.name.split(" ")[0]}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-sky-50/80">
              A clear view of prescriptions, orders, stock, counter shifts and customer balances.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/pos"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              <MonitorSmartphone className="h-4 w-4" />
              Open POS
            </Link>
            <Link
              href="/admin/reports"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold text-[color:var(--color-primary)] shadow-[0_12px_26px_-16px_rgba(0,0,0,0.5)] transition hover:-translate-y-0.5 hover:bg-sky-50"
            >
              <BarChart3 className="h-4 w-4" />
              Reports
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {sp.denied && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">
          You do not have permission for <strong>{sp.denied}</strong>. Ask an
          administrator if you need access.
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, href, icon: Icon, helper, accent }) => (
          <Link
            key={label}
            href={href}
            className="premium-card premium-card-hover group relative overflow-hidden p-4"
          >
            <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-sky-100/60 blur-2xl transition-transform duration-500 group-hover:scale-125" />
            <div className="relative flex items-start justify-between gap-3">
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_22px_-14px_rgba(21,60,124,0.7)]`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <ArrowRight className="h-4 w-4 text-[color:var(--color-muted)] opacity-0 transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100" />
            </div>
            <p className="relative mt-4 text-2xl font-extrabold tracking-tight text-[color:var(--color-foreground)]">
              {value}
            </p>
            <p className="relative mt-0.5 text-sm font-semibold text-[color:var(--color-foreground)]">
              {label}
            </p>
            <p className="relative mt-1 text-xs text-[color:var(--color-muted)]">
              {helper}
            </p>
          </Link>
        ))}
      </section>

      {lowStock > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-[linear-gradient(135deg,#fffbeb,#fef3c7)] p-4 text-sm text-amber-900 shadow-[0_12px_30px_-24px_rgba(180,83,9,0.45)]">
          <p>
            <strong>{lowStock}</strong> active product{lowStock === 1 ? "" : "s"} below{" "}
            {settings.lowStockThreshold} online units.
          </p>
          <Link
            href="/admin/inventory?low=1"
            className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm ring-1 ring-amber-200 transition hover:-translate-y-0.5 hover:shadow-md"
          >
            Review inventory
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Shortcuts</p>
            <h2 className="page-heading text-lg">Manage quickly</h2>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/admin/products", label: "Products", desc: "Catalog, prices and stock", icon: Package },
            { href: "/admin/customers", label: "Customers", desc: "Profiles, credit and orders", icon: Wallet },
            { href: "/admin/coupons", label: "Coupons", desc: "Discounts and usage rules", icon: TicketPercent },
            { href: "/admin/loyalty", label: "Loyalty points", desc: "Earn and redeem settings", icon: Gift },
          ].map(({ href, label, desc, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="premium-card premium-card-hover flex items-center gap-3 p-3.5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[color:var(--color-secondary)] text-[color:var(--color-primary)]">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block truncate text-xs text-[color:var(--color-muted)]">{desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
