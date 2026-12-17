import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { formatLKR } from "@/lib/currency";
import { LoyaltyManager } from "@/components/admin/loyalty-manager";
import { PageHeader } from "@/components/ui/page-header";
import { Gift } from "lucide-react";

export default async function LoyaltyPage() {
  await requirePage("loyalty.manage");

  const [settings, customers, transactions, total] = await Promise.all([
    getStoreSettings(),
    prisma.user.findMany({
      where: { role: "CUSTOMER" },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        loyaltyPoints: true,
      },
    }),
    prisma.loyaltyTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        user: { select: { name: true, email: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.user.aggregate({
      where: { role: "CUSTOMER" },
      _sum: { loyaltyPoints: true },
    }),
  ]);

  const outstanding = Number(total._sum.loyaltyPoints ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="Loyalty points"
        description="Configure how customers earn and redeem points, and adjust balances manually."
        icon={Gift}
        actions={
          <div className="rounded-2xl border border-[color:var(--color-border)] bg-white px-4 py-2.5 text-right shadow-sm">
            <p className="text-[11px] font-medium uppercase tracking-wide text-[color:var(--color-muted)]">
              Points outstanding
            </p>
            <p className="text-xl font-extrabold tracking-tight">
              {outstanding.toLocaleString()}
            </p>
            <p className="text-[10px] text-[color:var(--color-muted)]">
              Worth {formatLKR(outstanding * settings.loyaltyPointValue)}
            </p>
          </div>
        }
      />

      <LoyaltyManager
        settings={{
          enabled: settings.loyaltyEnabled,
          earnPointsPer100: settings.loyaltyEarnPointsPer100,
          pointValue: settings.loyaltyPointValue,
          minRedeem: settings.loyaltyMinRedeem,
        }}
        customers={customers}
        transactions={transactions.map((row) => ({
          id: row.id,
          type: row.type,
          points: row.points,
          balanceAfter: row.balanceAfter,
          reference: row.reference,
          note: row.note,
          createdAt: row.createdAt.toISOString(),
          customerName: row.user.name,
          customerEmail: row.user.email,
          createdByName: row.createdBy?.name ?? null,
        }))}
      />
    </div>
  );
}
