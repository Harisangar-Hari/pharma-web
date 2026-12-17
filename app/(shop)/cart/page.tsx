"use client";

import Link from "next/link";
import Image from "next/image";
import { Trash2, ArrowRight, ShoppingBag, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuantitySelector } from "@/components/shop/quantity-selector";
import { useCartStore } from "@/stores/cart-store";
import { useHydrated } from "@/lib/use-hydrated";
import { formatLKR } from "@/lib/currency";

export default function CartPage() {
  const hydrated = useHydrated();
  const items = useCartStore((s) => s.items);
  const removeItem = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const clearCart = useCartStore((s) => s.clearCart);

  // Avoid hydration mismatch — Zustand persist reads localStorage on client only
  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="skeleton-shimmer mb-6 h-8 w-48 rounded-xl" />
        <div className="skeleton-shimmer h-64 rounded-2xl" />
      </div>
    );
  }

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const shipping = subtotal >= 499 ? 0 : 49;
  const freeDeliveryRemaining = Math.max(0, 499 - subtotal);
  const freeDeliveryProgress = Math.min(100, (subtotal / 499) * 100);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24">
        <div className="premium-card mx-auto flex max-w-md flex-col items-center px-6 py-12 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[linear-gradient(135deg,#e7f5f0,#d5efe6)] text-[color:var(--color-primary)]">
            <ShoppingBag className="h-7 w-7" />
          </span>
          <h1 className="page-heading text-xl">Your cart is empty</h1>
          <p className="mt-2 text-sm text-[color:var(--color-muted)]">
            Browse our products and add something you like.
          </p>
          <Link href="/shop" className="mt-6">
            <Button size="lg">Start shopping</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Your selection</p>
          <h1 className="page-heading text-2xl sm:text-3xl">
            Your Cart{" "}
            <span className="text-sm font-medium tracking-normal text-[color:var(--color-muted)]">
              ({itemCount} items)
            </span>
          </h1>
        </div>
        <Button variant="ghost" size="sm" onClick={clearCart}>
          <Trash2 className="h-4 w-4" />
          Clear cart
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:gap-8">
        {/* Line items */}
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.productId}
              className="premium-card flex gap-3 p-3 sm:gap-4 sm:p-4"
            >
              <Link
                href={`/product/${item.slug}`}
                className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-xl bg-[color:var(--color-surface)] sm:h-24 sm:w-24"
              >
                <Image
                  src={item.image || "/placeholder.svg"}
                  alt={item.name}
                  fill
                  sizes="96px"
                  className="object-cover transition-transform duration-300 hover:scale-105"
                />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/product/${item.slug}`}
                    className="line-clamp-2 text-sm font-semibold leading-snug transition-colors hover:text-[color:var(--color-primary)]"
                  >
                    {item.name}
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="h-8 w-8 text-[color:var(--color-muted)] hover:text-[color:var(--color-danger)]"
                    onClick={() => removeItem(item.productId)}
                    aria-label="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                  <QuantitySelector
                    value={item.quantity}
                    onChange={(q) => updateQuantity(item.productId, q)}
                    max={10}
                  />
                  <div className="text-right">
                    <p className="text-sm font-extrabold">
                      {formatLKR(item.price * item.quantity)}
                    </p>
                    <p className="text-xs text-[color:var(--color-muted)]">
                      {formatLKR(item.price)} each
                    </p>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* Summary */}
        <aside className="h-fit lg:sticky lg:top-32">
          <div className="premium-card p-5">
            <h2 className="text-lg font-bold tracking-tight">Order Summary</h2>

            <div className="mt-4 rounded-2xl border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-[color:var(--color-primary)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {subtotal >= 499 ? "Free delivery unlocked" : "Free delivery progress"}
                </span>
                {subtotal < 499 && (
                  <span className="text-[color:var(--color-muted)]">
                    {formatLKR(freeDeliveryRemaining, 0)} away
                  </span>
                )}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,#1d4e9e,#6ea8e8)] transition-all duration-500"
                  style={{ width: `${freeDeliveryProgress}%` }}
                />
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Subtotal</dt>
                <dd className="font-medium">{formatLKR(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[color:var(--color-muted)]">Shipping</dt>
                <dd className="font-medium text-[color:var(--color-primary)]">
                  {shipping === 0 ? "Free" : formatLKR(shipping, 0)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[color:var(--color-border)] pt-3 text-base font-extrabold">
                <dt>Total</dt>
                <dd>{formatLKR(subtotal + shipping)}</dd>
              </div>
            </dl>

            <Link href="/checkout" className="mt-4 block">
              <Button className="w-full" size="lg">
                Proceed to checkout
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>

            <Link href="/shop" className="mt-2 block">
              <Button variant="outline" className="w-full">
                Continue shopping
              </Button>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
