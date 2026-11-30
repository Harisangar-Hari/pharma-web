import { Suspense } from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { getSession } from "@/lib/auth";
import { getLocaleDict } from "@/lib/i18n-server";

function NavbarSkeleton() {
  return (
    <div className="h-16 border-b border-[color:var(--color-border)] bg-white" />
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
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<NavbarSkeleton />}>
        <NavbarWithSession />
      </Suspense>
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
