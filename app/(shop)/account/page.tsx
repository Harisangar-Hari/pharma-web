import Link from "next/link";
import { Package, FileText, MapPin, Gift } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata = { title: "My Account" };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [orderCount, prescriptionCount, addressCount] = await Promise.all([
    prisma.order.count({ where: { userId: user.id } }),
    prisma.prescription.count({ where: { userId: user.id } }),
    prisma.address.count({ where: { userId: user.id } }),
  ]);

  return (
    <div className="space-y-6">
      <section className="premium-card p-4 sm:p-5">
        <h2 className="mb-3 text-lg font-bold tracking-tight">Profile</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[color:var(--color-muted)]">Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted)]">Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted)]">Phone</dt>
            <dd>{user.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[color:var(--color-muted)]">Member since</dt>
            <dd>{user.createdAt.toLocaleDateString()}</dd>
          </div>
        </dl>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/account/orders"
          className="premium-card premium-card-hover p-4"
        >
          <Package className="mb-2 h-5 w-5 text-[color:var(--color-primary)]" />
          <p className="text-2xl font-bold">{orderCount}</p>
          <p className="text-sm text-[color:var(--color-muted)]">Orders</p>
        </Link>
        <Link
          href="/account/prescriptions"
          className="premium-card premium-card-hover p-4"
        >
          <FileText className="mb-2 h-5 w-5 text-[color:var(--color-primary)]" />
          <p className="text-2xl font-bold">{prescriptionCount}</p>
          <p className="text-sm text-[color:var(--color-muted)]">Prescriptions</p>
        </Link>
        <Link
          href="/account/addresses"
          className="premium-card premium-card-hover p-4"
        >
          <MapPin className="mb-2 h-5 w-5 text-[color:var(--color-primary)]" />
          <p className="text-2xl font-bold">{addressCount}</p>
          <p className="text-sm text-[color:var(--color-muted)]">Addresses</p>
        </Link>
        <Link
          href="/account/loyalty"
          className="premium-card premium-card-hover p-4"
        >
          <Gift className="mb-2 h-5 w-5 text-[color:var(--color-primary)]" />
          <p className="text-2xl font-bold">
            {(user.loyaltyPoints ?? 0).toLocaleString()}
          </p>
          <p className="text-sm text-[color:var(--color-muted)]">Loyalty points</p>
        </Link>
      </section>
    </div>
  );
}