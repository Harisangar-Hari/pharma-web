import { notFound } from "next/navigation";
import { FilterSidebar } from "@/components/shop/filter-sidebar";
import { SortBar } from "@/components/shop/sort-bar";
import { Pagination } from "@/components/shop/pagination";
import { ProductCard } from "@/components/shop/product-card";
import { getFilterOptions, getShopProducts } from "@/lib/shop";
import { parseShopParams } from "@/lib/shop-params";
import { getSavedProductIds } from "@/lib/wishlist";
import { getCategoryBySlug } from "@/lib/products";
import { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category Not Found" };
  return {
    title: category.name,
    description:
      category.description ??
      `Shop ${category.name} products at Medi World Pharmacy.`,
    alternates: { canonical: `/shop/${slug}` },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { category: categorySlug } = await params;
  const sp = await searchParams;

  const category = await getCategoryBySlug(categorySlug);
  if (!category) notFound();

  const filters = parseShopParams(sp);
  filters.categories = [categorySlug];

  const [savedIds, { products, total, totalPages }, { categories, brands }] =
    await Promise.all([
      getSavedProductIds(),
      getShopProducts(filters),
      getFilterOptions(),
    ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <div className="mesh-surface mb-7 overflow-hidden rounded-3xl border border-[color:var(--color-border)] p-5 shadow-[0_1px_2px_rgba(11,31,58,0.04),0_18px_40px_-30px_rgba(21,60,124,0.35)] sm:p-7">
        <p className="eyebrow mb-1.5">Category</p>
        <h1 className="page-heading text-2xl sm:text-3xl">{category.name}</h1>
        {category.description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[color:var(--color-muted)]">
            {category.description}
          </p>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[250px_1fr] lg:gap-8">
        <FilterSidebar
          categories={categories}
          brands={brands}
          lockedCategory={categorySlug}
        />
        <div className="min-w-0">
          <SortBar total={total} />
          {products.length === 0 ? (
            <div className="premium-card mt-6 p-10 text-center text-sm text-[color:var(--color-muted)]">
              No products in this category.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} isSaved={savedIds.has(p.id)} />
              ))}
            </div>
          )}
          <Pagination
            currentPage={filters.page}
            totalPages={totalPages}
            basePath={`/shop/${categorySlug}`}
          />
        </div>
      </div>
    </div>
  );
}
