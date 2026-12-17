import { Suspense } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getSession } from "@/lib/auth";
import { getLocaleDict } from "@/lib/i18n-server";

function NavbarSkeleton() {
  return (
    <div className="space-y-2 border-b border-[#0b1f3a]/10 bg-white/85 px-4 py-4 backdrop-blur-xl">
      <div className="skeleton-shimmer mx-auto h-6 w-full max-w-7xl rounded-xl" />
      <div className="skeleton-shimmer mx-auto h-10 w-full max-w-7xl rounded-xl" />
    </div>
  );
}

async function NavbarWithSession() {
  const [session, { locale, dict }] = await Promise.all([
    getSession(),
    getLocaleDict(),
  ]);
  return <Navbar user={session} locale={locale} dict={dict} />;
}

export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="shop-shell flex min-h-dvh flex-col">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-lg bg-[color:var(--color-primary)] px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <Suspense fallback={<NavbarSkeleton />}>
        <NavbarWithSession />
      </Suspense>
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}
