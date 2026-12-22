"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Package,
  ShoppingBag,
  ReceiptText,
  RotateCcw,
  Boxes,
  CalendarClock,
  Truck,
  Users,
  TicketPercent,
  Gift,
  Clock,
  BarChart3,
  Settings,
  Store,
  Activity,
  Building2,
  UserCog,
  Wallet,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { can, type Capability } from "@/lib/permissions-shared";

type LinkItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  capability: Capability;
  group: string;
};

export const ADMIN_LINKS: LinkItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true, capability: "dashboard.view", group: "Overview" },
  { href: "/admin/prescriptions", label: "Prescriptions", icon: FileText, capability: "prescriptions.review", group: "Sales" },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, capability: "orders.view", group: "Sales" },
  { href: "/admin/sales", label: "Sales", icon: ReceiptText, capability: "sales.view", group: "Sales" },
  { href: "/admin/returns", label: "Returns", icon: RotateCcw, capability: "returns.view", group: "Sales" },
  { href: "/admin/shifts", label: "Shifts", icon: Clock, capability: "shifts.view", group: "Sales" },
  { href: "/admin/products", label: "Products", icon: Package, capability: "products.view", group: "Stock" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, capability: "inventory.view", group: "Stock" },
  { href: "/admin/expiry", label: "Expiry & batches", icon: CalendarClock, capability: "inventory.view", group: "Stock" },
  { href: "/admin/purchases", label: "Purchases", icon: Truck, capability: "purchases.view", group: "Stock" },
  { href: "/admin/suppliers", label: "Suppliers", icon: Building2, capability: "suppliers.manage", group: "Stock" },
  { href: "/admin/customers", label: "Customers", icon: Users, capability: "customers.view", group: "People" },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, capability: "coupons.manage", group: "People" },
  { href: "/admin/loyalty", label: "Loyalty points", icon: Gift, capability: "loyalty.manage", group: "People" },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, capability: "reports.view", group: "Insights" },
  { href: "/admin/expenses", label: "Expenses", icon: Wallet, capability: "expenses.view", group: "Insights" },
  { href: "/admin/staff", label: "Staff & roles", icon: UserCog, capability: "staff.manage", group: "Admin" },
  { href: "/admin/settings", label: "Settings", icon: Settings, capability: "settings.manage", group: "Admin" },
  { href: "/admin/locations", label: "Branches", icon: Store, capability: "locations.manage", group: "Admin" },
  { href: "/admin/system", label: "System", icon: Activity, capability: "system.view", group: "Admin" },
];

export function AdminSidebar({ role }: { role: string }) {
  const pathname = usePathname();
  const visible = ADMIN_LINKS.filter((link) => can(role, link.capability));
  const groups = [...new Set(visible.map((link) => link.group))];

  return (
    <aside className="sticky top-0 hidden h-screen w-64 flex-shrink-0 overflow-y-auto bg-[linear-gradient(180deg,#0b2b5c_0%,#071e40_55%,#04152e_100%)] text-white shadow-[10px_0_40px_-24px_rgba(4,21,46,0.75)] md:block print:hidden">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
        <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 ring-1 ring-white/20">
          <BrandLogo size={36} className="h-9 w-9" />
        </span>
        <div>
          <Link href="/admin" className="block text-base font-extrabold tracking-tight text-white">
            Medi World Pharmacy
          </Link>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sky-200/80">
            Admin Console
          </p>
        </div>
      </div>

      <nav className="flex flex-col gap-4 p-3">
        {groups.map((group) => (
          <div key={group}>
            <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-sky-200/60">
              {group}
            </p>
            <div className="flex flex-col gap-1">
              {visible
                .filter((link) => link.group === group)
                .map(({ href, label, icon: Icon, exact }) => {
                  const active = exact ? pathname === href : pathname.startsWith(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                        active
                          ? "bg-white/14 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_18px_-12px_rgba(0,0,0,0.7)] ring-1 ring-white/15"
                          : "text-sky-50/70 hover:bg-white/8 hover:text-white"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-sky-300" />
                      )}
                      <Icon className={`h-4 w-4 transition-transform duration-200 ${active ? "text-sky-200" : "text-sky-200/60 group-hover:scale-110"}`} />
                      {label}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mx-3 mt-3 rounded-2xl border border-white/10 bg-white/6 p-3">
        <p className="text-xs font-semibold text-white">Signed in as {role.toLowerCase()}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-sky-100/75">
          Manage storefront, counter, stock and reports from one place.
        </p>
        <Link
          href="/pos"
          className="mt-2.5 inline-flex items-center rounded-lg bg-sky-300/15 px-2.5 py-1.5 text-xs font-semibold text-sky-100 ring-1 ring-sky-300/20 transition hover:bg-sky-300/25"
        >
          Open POS counter
        </Link>
      </div>

      {role === "PHARMACIST" && (
        <p className="mx-3 mt-3 rounded-xl bg-amber-300/15 px-3 py-2 text-xs leading-relaxed text-amber-100 ring-1 ring-amber-300/20">
          Pharmacist access: returns, refunds, prescriptions and shifts only.
        </p>
      )}
    </aside>
  );
}
