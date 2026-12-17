"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User, Package, FileText, MapPin, Gift } from "lucide-react";

const LINKS = [
  { href: "/account", label: "Profile", icon: User, exact: true },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/prescriptions", label: "Prescriptions", icon: FileText },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/loyalty", label: "Loyalty points", icon: Gift },
];

export function AccountSidebar({
  user,
}: {
  user: { name: string; email: string };
}) {
  const pathname = usePathname();

  return (
    <aside className="space-y-4">
      <div className="premium-card overflow-hidden p-0">
        <div className="bg-[linear-gradient(135deg,#0b2b5c,#1d4e9e)] px-4 py-5 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-base font-bold ring-1 ring-white/20">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <p className="mt-3 text-sm font-bold">{user.name}</p>
          <p className="truncate text-xs text-sky-50/75">{user.email}</p>
        </div>
        <nav className="flex flex-col gap-1 p-2.5" aria-label="Account navigation">
          {LINKS.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 ${
                  active
                    ? "bg-[linear-gradient(135deg,#1d4e9e,#153c7c)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_18px_-10px_rgba(21,60,124,0.8)]"
                    : "text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface)] hover:text-[color:var(--color-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
