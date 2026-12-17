import Link from "next/link";
import Image from "next/image";
import { Stagger } from "@/components/animations/stagger";

type Category = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  description: string | null;
};

export function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1">Browse collections</p>
          <h2 className="page-heading text-2xl sm:text-3xl">Shop by Category</h2>
        </div>
      </div>
      <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-7">
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/shop/${c.slug}`}
            className="group overflow-hidden rounded-2xl border border-[color:var(--color-border)] bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04),0_14px_34px_-26px_rgba(21,60,124,0.35)] transition-all duration-300 hover:-translate-y-1 hover:border-[color:var(--color-primary)]/30 hover:shadow-[0_22px_44px_-24px_rgba(21,60,124,0.45)]"
          >
            <div className="relative aspect-square overflow-hidden bg-[linear-gradient(135deg,#eef5fd,#f8fbff)]">
              <Image
                src={c.image || "/placeholder.svg"}
                alt={c.name}
                fill
                sizes="(min-width: 1024px) 14vw, (min-width: 768px) 25vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f3a]/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            </div>
            <div className="p-3 text-center">
              <p className="text-sm font-semibold leading-tight text-[color:var(--color-foreground)] transition-colors group-hover:text-[color:var(--color-primary)]">
                {c.name}
              </p>
            </div>
          </Link>
        ))}
      </Stagger>
    </section>
  );
}
