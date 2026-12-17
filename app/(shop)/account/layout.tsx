import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AccountSidebar } from "@/components/account/sidebar";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/account");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <div className="mb-6">
        <p className="eyebrow mb-1">Customer account</p>
        <h1 className="page-heading text-2xl sm:text-3xl">My Account</h1>
      </div>
      <div className="grid gap-6 md:grid-cols-[240px_1fr] lg:gap-8">
        <AccountSidebar user={{ name: user.name, email: user.email }} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
