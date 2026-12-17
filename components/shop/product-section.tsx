import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "./product-card";
import { Reveal } from "@/components/animations/reveal";
import { Stagger } from "@/components/animations/stagger";
import type { SerializedProduct } from "@/lib/serialize";

export function ProductSection({
  title,
  subtitle,
  products,
  viewAllHref,
  savedIds,
}: {
  title: string;
  subtitle?: string;
  products: SerializedProduct[];
  viewAllHref: string;
  savedIds?: Set<string>;
}) {
  if (products.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-12">
      <Reveal direction="up">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Handpicked for you</p>
            <h2 className="page-heading text-2xl sm:text-3xl">{title}</h2>
            {subtitle && (
              <p className="mt-1.5 text-sm text-[color:var(--color-muted)]">{subtitle}</p>
            )}
          </div>
          <Link
            href={viewAllHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--color-border)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[color:var(--color-primary)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[color:var(--color-primary)]/35 hover:shadow-md"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Reveal>

      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} isSaved={savedIds?.has(p.id) ?? false} />
        ))}
      </Stagger>
    </section>
  );
}
