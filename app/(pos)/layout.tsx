import Link from "next/link";
import { LogOut, Store } from "lucide-react";
import { requirePosStaff } from "@/lib/auth-pos";
import { logoutAction } from "@/lib/actions/auth";
import { getStoreLocations } from "@/lib/locations";
import { getPosLocation } from "@/lib/pos-location";
import { BranchSelector } from "@/components/pos/branch-selector";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Counter — PharmaCare" };
export default async function PosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePosStaff();
  const [store, stores] = await Promise.all([
    getPosLocation(),
    getStoreLocations(),
  ]);

  const links = [
    { href: "/pos", label: "Counter" },
    {
      href: "/pos/dispense",
      label: "Dispense",
      allowed: ["DISPENSER", "PHARMACIST", "ADMIN"].includes(session.role),
    },
    {
      href: "/pos/cash",
      label: "Cash",
      allowed: ["CASHIER", "ADMIN"].includes(session.role),
    },
    {
      href: "/pos/cash/queue",
      label: "Queue",
      allowed: ["CASHIER", "ADMIN"].includes(session.role),
    },
    {
      href: "/admin/returns/new",
      label: "Returns",
      allowed: ["PHARMACIST", "ADMIN"].includes(session.role),
    },
    {
      href: "/admin/shifts",
      label: "Shifts",
      allowed: ["PHARMACIST", "ADMIN"].includes(session.role),
    },
  ].filter((link) => link.allowed ?? true);

  return (
    <div className="flex min-h-screen flex-col bg-[color:var(--color-surface)]">
      <header className="border-b border-[color:var(--color-border)] bg-white print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link
              href="/pos"
              className="text-lg font-bold text-[color:var(--color-primary)]"
            >
              PharmaCare POS
            </Link>
            <nav className="flex flex-wrap items-center gap-1 text-sm">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-md px-2.5 py-1.5 text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface)] hover:text-[color:var(--color-foreground)]"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <BranchSelector
              current={store.id}
              locations={stores.map((row) => ({ id: row.id, name: row.name }))}
            />
            <span className="hidden items-center gap-1 text-xs text-[color:var(--color-muted)] sm:flex">
              <Store className="h-3.5 w-3.5" />
              {store.name}
            </span>
            <span className="text-xs text-[color:var(--color-muted)]">
              {session.name} ({session.role})
            </span>
            <form action={logoutAction}>
              <Button variant="ghost" size="sm" type="submit">
                <LogOut className="mr-1 h-4 w-4" /> Log out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 print:p-0">{children}</main>
    </div>
  );
}
