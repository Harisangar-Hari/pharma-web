import Link from "next/link";
import Image from "next/image";
import { Star } from "lucide-react";
import { AddToCartButton } from "./add-to-cart-button";
import { WishlistButton } from "./wishlist-button";
import { formatLKR } from "@/lib/currency";
import { daysUntil } from "@/lib/expiry";
import type { SerializedProduct } from "@/lib/serialize";

export function ProductCard({
  product,
  isSaved = false,
}: {
  product: SerializedProduct;
  isSaved?: boolean;
}) {
  const price = product.price;
  const mrp = product.mrp;
  const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const daysLeft = daysUntil(product.expiryDate);
  const expired = daysLeft !== null && daysLeft < 0;
  const expiringSoon =
    daysLeft !== null && daysLeft >= 0 && daysLeft < 90;

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-[color:var(--color-border)] bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04),0_14px_34px_-28px_rgba(21,60,124,0.35)] transition-all duration-300 hover:-translate-y-1 hover:border-[color:var(--color-primary)]/30 hover:shadow-[0_24px_48px_-26px_rgba(21,60,124,0.45)]">
      <WishlistButton productId={product.id} initialSaved={isSaved} />

      <div className="absolute left-2.5 top-2.5 z-10 flex flex-col gap-1.5">
        {discount > 0 && (
          <span className="rounded-full bg-[linear-gradient(135deg,#ef4444,#dc2626)] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
            {discount}% OFF
          </span>
        )}
        {product.requiresPrescription && (
          <span className="rounded-full bg-[linear-gradient(135deg,#f59e0b,#d97706)] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
            Rx
          </span>
        )}
        {expired ? (
          <span className="rounded-full bg-[linear-gradient(135deg,#7f1d1d,#dc2626)] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
            EXPIRED
          </span>
        ) : expiringSoon ? (
          <span className="rounded-full bg-[linear-gradient(135deg,#f97316,#ea580c)] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
            EXPIRES SOON
          </span>
        ) : null}
      </div>

      <Link href={`/product/${product.slug}`} className="block">
        <div className="relative aspect-square overflow-hidden bg-[radial-gradient(circle_at_30%_20%,#ffffff,#eaf2fc)]">
          <Image
            src={product.images[0] || "/placeholder.svg"}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f3a]/15 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        <Link href={`/product/${product.slug}`}>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug transition-colors hover:text-[color:var(--color-primary)]">
            {product.name}
          </h3>
        </Link>

        <div className="mt-1.5 flex items-center gap-1 text-xs text-[color:var(--color-muted)]">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          <span className="font-medium text-[color:var(--color-foreground)]">
            {product.avgRating.toFixed(1)}
          </span>
          <span>({product.reviewCount})</span>
        </div>

        <div className="mt-auto pt-2.5">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-base font-extrabold tracking-tight text-[color:var(--color-foreground)]">
              {formatLKR(price)}
            </span>
            {discount > 0 && (
              <span className="text-xs text-[color:var(--color-muted)] line-through">
                {formatLKR(mrp)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-3">
          <AddToCartButton
            product={{
              productId: product.id,
              name: product.name,
              slug: product.slug,
              price,
              image: product.images[0] ?? "",
            }}
            disabled={product.stock <= 0 || expired}
            disabledLabel={expired ? "Expired" : "Out of stock"}
          />
        </div>
      </div>
    </div>
  );
}
