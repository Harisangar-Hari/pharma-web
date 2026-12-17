import { Suspense } from "react";
import { Hero } from "@/components/shop/hero";
import { Medicine3DScroll } from "@/components/shop/medicine-3d-scroll";
import { CategoryGrid } from "@/components/shop/category-grid";
import { ProductSection } from "@/components/shop/product-section";
import { PrescriptionCta } from "@/components/shop/prescription-cta";
import { Scroll3D } from "@/components/animations/scroll-3d";
import {
  getBestSelling,
  getCategories,
  getNewArrivals,
  getTopRated,
} from "@/lib/products";
import { getSavedProductIds } from "@/lib/wishlist";
import { OrganizationJsonLd } from "@/components/seo/organization-json-ld";
import { connection } from "next/server";
import { getLocaleDict } from "@/lib/i18n-server";

function SectionSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-6 h-7 w-40 animate-pulse rounded bg-[color:var(--color-surface)]" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[3/4] animate-pulse rounded-lg bg-[color:var(--color-surface)]"
          />
        ))}
      </div>
    </div>
  );
}

export default async function HomePage() {
  const { dict } = await getLocaleDict();
  return (
    <div className="home-page">
      <OrganizationJsonLd />
      <Hero dict={dict} />
      <Medicine3DScroll />
      <Scroll3D>
        <Suspense fallback={<SectionSkeleton />}>
          <CategoriesSection />
        </Suspense>
      </Scroll3D>
      <Scroll3D>
        <Suspense fallback={<SectionSkeleton />}>
          <NewArrivalsSection />
        </Suspense>
      </Scroll3D>
      <Scroll3D>
        <Suspense fallback={<SectionSkeleton />}>
          <BestSellingSection />
        </Suspense>
      </Scroll3D>
      <Scroll3D>
        <Suspense fallback={<SectionSkeleton />}>
          <TopRatedSection />
        </Suspense>
      </Scroll3D>
      <Scroll3D>
        <PrescriptionCta />
      </Scroll3D>
    </div>
  );
}

async function CategoriesSection() {
  await connection();
  const categories = await getCategories();
  return <CategoryGrid categories={categories} />;
}

async function NewArrivalsSection() {
  await connection();
  const [{ t }, products, savedIds] = await Promise.all([
    getLocaleDict(),
    getNewArrivals(8),
    getSavedProductIds(),
  ]);
  return (
    <ProductSection
      title={t("home.new", "New Arrivals")}
      subtitle="Just landed in our store"
      products={products}
      viewAllHref="/shop?sort=newest"
      savedIds={savedIds}
    />
  );
}

async function BestSellingSection() {
  await connection();
  const [{ t }, products, savedIds] = await Promise.all([
    getLocaleDict(),
    getBestSelling(8),
    getSavedProductIds(),
  ]);
  return (
    <ProductSection
      title={t("home.best", "Best Selling")}
      subtitle="What our customers love most"
      products={products}
      viewAllHref="/shop?sort=best-selling"
      savedIds={savedIds}
    />
  );
}

async function TopRatedSection() {
  await connection();
  const [{ t }, products, savedIds] = await Promise.all([
    getLocaleDict(),
    getTopRated(8),
    getSavedProductIds(),
  ]);
  return (
    <ProductSection
      title={t("home.top", "Top Rated")}
      subtitle="Highest rated by verified buyers"
      products={products}
      viewAllHref="/shop?sort=rating"
      savedIds={savedIds}
    />
  );
}
