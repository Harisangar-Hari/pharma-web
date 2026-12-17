"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Pill,
  Banknote,
  ListChecks,
  RotateCcw,
  Clock,
  ShieldCheck,
} from "lucide-react";

const ICONS: Record<string, typeof LayoutDashboard> = {
  "/pos": LayoutDashboard,
  "/pos/dispense": Pill,
  "/pos/cash": Banknote,
  "/pos/cash/queue": ListChecks,
  "/admin/returns/new": RotateCcw,
  "/admin/shifts": Clock,
  "/admin": ShieldCheck,
};

export function PosNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/pos") return pathname === "/pos";
    if (href === "/pos/cash") return pathname === "/pos/cash";
    if (href === "/admin") return pathname.startsWith("/admin") && pathname !== "/admin/returns/new" && pathname !== "/admin/shifts";
    return pathname.startsWith(href);
  };

  return (
    <nav className="flex w-full items-center gap-1.5 overflow-x-auto pb-1 lg:w-auto lg:pb-0" aria-label="Counter navigation">
      {links.map((link) => {
        const Icon = ICONS[link.href] ?? LayoutDashboard;
        const active = isActive(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 sm:text-sm ${
              active
                ? "bg-[linear-gradient(135deg,#1d4e9e,#153c7c)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_18px_-10px_rgba(21,60,124,0.8)]"
                : "text-[color:var(--color-muted)] hover:bg-white/80 hover:text-[color:var(--color-primary)]"
            }`}
          >
            <Icon className="h-4 w-4" />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
