import Link from "next/link";
import { requireStaff } from "@/lib/auth-admin";
import { AdminSidebar } from "@/components/admin/sidebar";
import { AdminMobileNav } from "@/components/admin/mobile-nav";
import { logoutAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { LogOut, Store, MonitorSmartphone } from "lucide-react";

export const metadata = { title: "Admin — Medi World Pharmacy" };
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireStaff();

  return (
    <div className="admin-shell flex min-h-dvh">
      <AdminSidebar role={session.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminMobileNav role={session.role} />
        <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#0b1f3a]/10 bg-white px-4 py-3 sm:px-6 md:sticky md:top-0 md:z-20 md:bg-white/80 md:backdrop-blur-xl print:hidden">
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight">Admin Console</p>
            <p className="truncate text-xs text-[color:var(--color-muted)]">
              Signed in as {session.name} ({session.role})
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/pos"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[color:var(--color-border)] bg-white/80 px-3 py-1.5 text-xs font-semibold text-[color:var(--color-muted)] shadow-sm transition hover:border-[color:var(--color-primary)]/30 hover:text-[color:var(--color-primary)]"
            >
              <MonitorSmartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">POS</span>
            </Link>
            <Link
              href="/"
              className="hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[color:var(--color-muted)] transition hover:bg-white hover:text-[color:var(--color-primary)] sm:inline-flex"
            >
              <Store className="h-3.5 w-3.5" />
              Storefront
            </Link>
            <form action={logoutAction}>
              <Button variant="ghost" size="sm" type="submit">
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1600px] flex-1 p-6 print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
