"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Menu,
  Search,
  ShoppingCart,
  User,
  X,
  LogOut,
  Package,
  FileText,
  Heart,
  HeartPulse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { useCartStore } from "@/stores/cart-store";
import { logoutAction } from "@/lib/actions/auth";
import { useHydrated } from "@/lib/use-hydrated";
import type { SessionUser } from "@/lib/auth";
import type { Dict, Locale } from "@/lib/i18n";

const CATEGORIES = [
  { name: "Baby Care", slug: "baby-care" },
  { name: "First Aid", slug: "first-aid" },
  { name: "Vitamins", slug: "vitamins-supplements" },
  { name: "Personal Care", slug: "personal-care" },
  { name: "Prescription", slug: "prescription-medicines" },
  { name: "Devices", slug: "health-devices" },
  { name: "Mother Care", slug: "mother-care" },
];

export function Navbar({
  user,
  locale,
  dict,
}: {
  user: SessionUser | null;
  locale: Locale;
  dict: Dict;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const hydrated = useHydrated();
  const itemCount = useCartStore((s) =>
    s.items.reduce((sum, i) => sum + i.quantity, 0)
  );
  const t = (key: string, fallback: string) => dict[key] ?? fallback;

  return (
    <header className="sticky top-0 z-40 border-b border-[#0b1f3a]/10 bg-white/85 shadow-[0_12px_34px_-28px_rgba(21,60,124,0.5)] backdrop-blur-xl">
      {/* Top strip */}
      <div className="relative overflow-hidden bg-[linear-gradient(90deg,#071e40_0%,#123a72_45%,#1d4e9e_72%,#3d7bd0_100%)] text-xs text-white"><span className="metal-sheen pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2">
          <p>{t("nav.freeDelivery", "Free delivery on orders above LKR 499")}</p>
          <div className="flex items-center gap-3">
            <LanguageSwitcher locale={locale} />
            <Link href="/contact" className="hover:underline">
              {t("nav.needHelp", "Need help? Contact us")}
            </Link>
          </div>
        </div>
      </div>

      {/* Main row */}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        {/* Logo + desktop nav links */}
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[color:var(--color-primary)]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#1d4e9e,#2d6ac9_45%,#153c7c)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_10px_20px_-12px_rgba(21,60,124,0.8)]">
              <HeartPulse className="h-4.5 w-4.5" />
            </span>
            <span>Medi World Pharmacy</span>
          </Link>
          <nav className="hidden items-center gap-4 text-sm font-medium md:flex">
            <Link
              href="/shop"
              className="transition-colors duration-200 hover:text-[color:var(--color-primary)]"
            >
              {t("nav.shop", "Shop")}
            </Link>
            <Link
              href="/about"
              className="transition-colors duration-200 hover:text-[color:var(--color-primary)]"
            >
              {t("nav.about", "About")}
            </Link>
            <Link
              href="/contact"
              className="transition-colors duration-200 hover:text-[color:var(--color-primary)]"
            >
              {t("nav.contact", "Contact")}
            </Link>
            {user && user.role !== "CUSTOMER" && (
              <Link
                href="/pos"
                className="transition-colors duration-200 hover:text-[color:var(--color-primary)]"
              >
                POS
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className="transition-colors duration-200 hover:text-[color:var(--color-primary)]"
              >
                Admin
              </Link>
            )}
          </nav>
        </div>

        {/* Search */}
        <form action="/search" className="hidden flex-1 md:block">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-muted)]" />
            <Input
              name="q"
              placeholder={t(
                "nav.search",
                "Search medicines, vitamins, brands..."
              )}
              className="pl-9"
            />
          </div>
        </form>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-1">
          {user ? (
            <div className="flex items-center gap-1">
              <Link
                href="/account/orders"
                className="hidden md:block"
                aria-label={t("nav.myOrders", "My orders")}
              >
                <Button variant="ghost" size="sm">
                  <Package className="mr-1 h-4 w-4" />
                  {t("nav.orders", "Orders")}
                </Button>
              </Link>
              <Link
                href="/wishlist"
                aria-label={t("nav.wishlist", "Wishlist")}
                className="hidden md:block"
              >
                <Button variant="ghost" size="icon">
                  <Heart className="h-5 w-5" />
                </Button>
              </Link>
              <Link
                href="/account/prescriptions"
                className="hidden md:block"
                aria-label={t("nav.prescriptions", "My prescriptions")}
              >
                <Button variant="ghost" size="sm">
                  <FileText className="mr-1 h-4 w-4" />
                  {t("nav.rx", "Rx")}
                </Button>
              </Link>
              <Link
                href="/account"
                className="hidden items-center gap-2 rounded-md px-2 py-1 text-sm font-medium hover:bg-[color:var(--color-surface)] md:flex"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--color-primary)] text-xs font-semibold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[80px] truncate">
                  {user.name.split(" ")[0]}
                </span>
              </Link>
              <form action={logoutAction}>
                <Button
                  variant="ghost"
                  size="icon"
                  type="submit"
                  aria-label={t("nav.logout", "Log out")}
                  className="text-[color:var(--color-muted)] hover:text-[color:var(--color-danger)]"
                >
                  <LogOut className="h-5 w-5" />
                </Button>
              </form>
            </div>
          ) : (
            <Link href="/login" aria-label={t("nav.account", "Account")}>
              <Button variant="ghost" size="sm">
                <User className="mr-1 h-4 w-4" />
                {t("nav.login", "Login")}
              </Button>
            </Link>
          )}

          <Link href="/cart" aria-label={t("nav.cart", "Cart")} className="relative">
            <Button variant="ghost" size="icon">
              <ShoppingCart className="h-5 w-5" />
            </Button>
            {hydrated && itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[color:var(--color-danger)] px-1 text-[10px] font-bold text-white">
                {itemCount > 99 ? "99+" : itemCount}
              </span>
            )}
          </Link>

          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={t("nav.toggleMenu", "Toggle menu")}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </Button>
        </div>
      </div>

      {/* Category strip (desktop) */}
      <nav className="hidden border-t border-[#0b1f3a]/10 bg-[linear-gradient(180deg,#f6faff_0%,#ffffff_100%)] md:block">
        <div className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 py-2.5 text-sm">
          <Link
            href="/shop"
            className="font-medium hover:text-[color:var(--color-primary)]"
          >
            {t("nav.allProducts", "All Products")}
          </Link>
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/shop/${c.slug}`}
              className="whitespace-nowrap text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
            >
              {c.name}
            </Link>
          ))}
        </div>
      </nav>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="animate-slide-up border-t border-[#0b1f3a]/10 bg-white/95 shadow-[0_24px_40px_-30px_rgba(21,60,124,0.5)] backdrop-blur-xl md:hidden">
          <form action="/search" className="p-3">
            <Input
              name="q"
              placeholder={t("nav.search", "Search products...")}
            />
          </form>

          {/* Mobile account block */}
          <div className="border-b border-[color:var(--color-border)] px-3 pb-3">
            {user ? (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 px-1 py-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--color-primary)] text-xs font-semibold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="text-sm">
                    <p className="font-medium">{user.name}</p>
                    <p className="text-xs text-[color:var(--color-muted)]">
                      {user.email}
                    </p>
                  </div>
                </div>
                <Link
                  href="/account"
                  className="rounded-md px-2 py-2 text-sm hover:bg-[color:var(--color-surface)]"
                  onClick={() => setMobileOpen(false)}
                >
                  {t("nav.myAccount", "My Account")}
                </Link>
                <Link
                  href="/account/orders"
                  className="rounded-md px-2 py-2 text-sm hover:bg-[color:var(--color-surface)]"
                  onClick={() => setMobileOpen(false)}
                >
                  {t("nav.myOrders", "My Orders")}
                </Link>
                <Link
                  href="/wishlist"
                  className="rounded-md px-2 py-2 text-sm hover:bg-[color:var(--color-surface)]"
                  onClick={() => setMobileOpen(false)}
                >
                  {t("nav.wishlist", "My Wishlist")}
                </Link>
                <Link
                  href="/account/prescriptions"
                  className="rounded-md px-2 py-2 text-sm hover:bg-[color:var(--color-surface)]"
                  onClick={() => setMobileOpen(false)}
                >
                  {t("nav.prescriptions", "My Prescriptions")}
                </Link>
                {user.role !== "CUSTOMER" && (
                  <Link
                    href="/pos"
                    className="rounded-md px-2 py-2 text-sm hover:bg-[color:var(--color-surface)]"
                    onClick={() => setMobileOpen(false)}
                  >
                    POS Counter
                  </Link>
                )}
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    className="rounded-md px-2 py-2 text-sm hover:bg-[color:var(--color-surface)]"
                    onClick={() => setMobileOpen(false)}
                  >
                    Admin Console
                  </Link>
                )}
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="w-full rounded-md px-2 py-2 text-left text-sm text-[color:var(--color-danger)] hover:bg-red-50"
                  >
                    {t("nav.logout", "Log out")}
                  </button>
                </form>
              </div>
            ) : (
              <Link
                href="/login"
                className="block rounded-md bg-[color:var(--color-primary)] px-3 py-2 text-center text-sm font-medium text-white"
                onClick={() => setMobileOpen(false)}
              >
                {t("nav.loginSignup", "Log in / Sign up")}
              </Link>
            )}
          </div>

          <div className="flex flex-col pb-3">
            <Link
              href="/shop"
              className="px-4 py-2 text-sm font-medium"
              onClick={() => setMobileOpen(false)}
            >
              {t("nav.shopAll", "Shop All Products")}
            </Link>
            {CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                href={`/shop/${c.slug}`}
                className="px-4 py-2 text-sm text-[color:var(--color-muted)]"
                onClick={() => setMobileOpen(false)}
              >
                {c.name}
              </Link>
            ))}
            <Link
              href="/about"
              className="px-4 py-2 text-sm text-[color:var(--color-muted)]"
              onClick={() => setMobileOpen(false)}
            >
              {t("nav.about", "About")}
            </Link>
            <Link
              href="/contact"
              className="px-4 py-2 text-sm text-[color:var(--color-muted)]"
              onClick={() => setMobileOpen(false)}
            >
              {t("nav.contact", "Contact")}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
