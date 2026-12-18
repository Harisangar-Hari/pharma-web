import Link from "next/link";
import { LogOut, HeartPulse, MapPin } from "lucide-react";
import { requirePosStaff } from "@/lib/auth-pos";
import { logoutAction } from "@/lib/actions/auth";
import { getStoreLocations } from "@/lib/locations";
import { getPosLocation } from "@/lib/pos-location";
import { BranchSelector } from "@/components/pos/branch-selector";
import { PosNav } from "@/components/pos/pos-nav";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Counter — Medi World Pharmacy" };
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
    {
      href: "/admin",
      label: "Admin",
      allowed: session.role === "ADMIN",
    },
  ]
    .filter((link) => link.allowed ?? true)
    .map(({ href, label }) => ({ href, label }));

  return (
    <div className="pos-shell flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-[#0b1f3a]/10 bg-white/80 shadow-[0_12px_32px_-26px_rgba(21,60,124,0.5)] backdrop-blur-xl print:hidden">
        <div className="mx-auto max-w-[1600px] px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/pos"
              className="flex items-center gap-2.5 text-base font-extrabold tracking-tight text-[color:var(--color-primary)]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#1d4e9e,#153c7c)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_22px_-12px_rgba(21,60,124,0.8)]">
                <HeartPulse className="h-5 w-5" />
              </span>
              <span>
                Medi World Pharmacy
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  POS Counter
                </span>
              </span>
            </Link>

            <div className="hidden min-w-0 flex-1 justify-center px-4 lg:flex">
              <PosNav links={links} />
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:block">
                <BranchSelector
                  current={store.id}
                  locations={stores.map((row) => ({ id: row.id, name: row.name }))}
                />
              </div>
              <span className="hidden items-center gap-1 rounded-xl bg-[color:var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[color:var(--color-muted)] xl:flex">
                <MapPin className="h-3.5 w-3.5" />
                {store.name}
              </span>
              <span className="hidden rounded-xl bg-[color:var(--color-secondary)] px-2.5 py-1.5 text-xs font-semibold text-[color:var(--color-secondary-foreground)] md:inline-flex">
                {session.name} · {session.role}
              </span>
              <form action={logoutAction}>
                <Button variant="ghost" size="sm" type="submit">
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Log out</span>
                </Button>
              </form>
            </div>
          </div>

          <div className="mt-2 lg:hidden">
            <PosNav links={links} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-3 sm:p-4 lg:p-6 print:p-0">
        {children}
      </main>
    </div>
  );
}
