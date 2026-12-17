"use client";

import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/stores/cart-store";

export function AddToCartButton({
  product,
  disabled,
  disabledLabel = "Out of stock",
}: {
  product: {
    productId: string;
    name: string;
    slug: string;
    price: number;
    image: string;
  };
  disabled?: boolean;
  disabledLabel?: string;
}) {
  const addItem = useCartStore((s) => s.addItem);

  if (disabled) {
    const expired = disabledLabel.toLowerCase().includes("expired");
    return (
      <Button
        variant="outline"
        size="sm"
        className={
          expired
            ? "w-full border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-100"
            : "w-full border-[color:var(--color-border)] bg-slate-100 text-slate-600 disabled:opacity-100"
        }
        disabled
      >
        {disabledLabel}
      </Button>
    );
  }

  return (
    <Button
      size="sm"
      className="w-full"
      onClick={() => {
        addItem(product);
        toast.success(`${product.name} added to cart`);
      }}
    >
      <ShoppingCart className="mr-1 h-4 w-4" />
      Add to cart
    </Button>
  );
}