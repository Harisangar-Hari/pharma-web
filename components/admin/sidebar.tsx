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
  Clock,
  BarChart3,
  Settings,
  Store,
  Activity,
  Building2,
} from "lucide-react";
import { can, type Capability } from "@/lib/permissions-shared";

type LinkItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  capability: Capability;
  group: string;
};

const LINKS: LinkItem[] = [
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
  { href: "/admin/reports", label: "Reports", icon: BarChart3, capability: "reports.view", group: "Insights" },
  { href: "/admin/settings", label: "Settings", icon: Settings, capability: "settings.manage", group: "Admin" },
  { href: "/admin/locations", label: "Branches", icon: Store, capability: "locations.manage", group: "Admin" },
  { href: "/admin/system", label: "System", icon: Activity, capability: "system.view", group: "Admin" },
];

export function AdminSidebar({ role }: { role: string }) {
  const pathname = usePathname();
  const visible = LINKS.filter((link) => can(role, link.capability));
  const groups = [...new Set(visible.map((link) => link.group))];

  return (
    <aside className="hidden w-60 flex-shrink-0 overflow-y-auto border-r border-[color:var(--color-border)] bg-white md:block print:hidden">
      <div className="border-b border-[color:var(--color-border)] p-4">
        <Link href="/admin" className="text-lg font-bold text-[color:var(--color-primary)]">
          PharmaCare Admin
        </Link>
      </div>
      <nav className="flex flex-col gap-3 p-3">
        {groups.map((group) => (
          <div key={group}>
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--color-muted)]">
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
                      className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${
                        active
                          ? "bg-[color:var(--color-primary)] text-white"
                          : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface)]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>
      {role === "PHARMACIST" && (
        <p className="mx-3 mt-3 rounded bg-yellow-50 px-2 py-1 text-xs text-yellow-800">
          Pharmacist access — returns, refunds and shifts only
        </p>
      )}
    </aside>
  );
}
