"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_LINKS } from "@/components/admin/sidebar";
import { can } from "@/lib/permissions-shared";

export function AdminMobileNav({ role }: { role: string }) {
  const pathname = usePathname();
  const visible = ADMIN_LINKS.filter((link) => can(role, link.capability));

  return (
    <nav
      className="sticky top-0 z-30 flex gap-1.5 overflow-x-auto border-b border-[#0b1f3a]/10 bg-white/85 px-3 py-2.5 backdrop-blur-xl md:hidden print:hidden"
      aria-label="Admin navigation"
    >
      {visible.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 ${
              active
                ? "bg-[linear-gradient(135deg,#1d4e9e,#153c7c)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_8px_18px_-10px_rgba(21,60,124,0.8)]"
                : "bg-white/70 text-[color:var(--color-muted)] ring-1 ring-[color:var(--color-border)] hover:text-[color:var(--color-primary)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
