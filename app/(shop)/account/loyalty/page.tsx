import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStoreSettings } from "@/lib/settings";
import { formatLKR } from "@/lib/currency";

export const metadata = { title: "Loyalty Points" };

export default async function LoyaltyAccountPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const [account, transactions, settings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      select: { loyaltyPoints: true },
    }),
    prisma.loyaltyTransaction.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    getStoreSettings(),
  ]);

  const points = account?.loyaltyPoints ?? 0;
  const value = points * settings.loyaltyPointValue;

  return (
    <div className="space-y-6">
      <section className="premium-card p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Loyalty points</h2>
        <p className="mt-2 text-3xl font-bold text-[color:var(--color-primary)]">
          {points.toLocaleString()} points
        </p>
        <p className="mt-1 text-sm text-[color:var(--color-muted)]">
          Worth {formatLKR(value)} when redeemed at checkout.
        </p>
        {settings.loyaltyEnabled ? (
          <ul className="mt-3 space-y-1 text-xs text-[color:var(--color-muted)]">
            <li>
              Earn {settings.loyaltyEarnPointsPer100} point
              {settings.loyaltyEarnPointsPer100 === 1 ? "" : "s"} for every LKR
              100 paid.
            </li>
            <li>
              1 point = {formatLKR(settings.loyaltyPointValue)} off. Minimum{" "}
              {settings.loyaltyMinRedeem} points to redeem.
            </li>
            <li>Use your points at checkout to reduce your order total.</li>
          </ul>
        ) : (
          <p className="mt-3 text-xs text-[color:var(--color-muted)]">
            The loyalty programme is not active right now.
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Point history</h2>
        <div className="overflow-x-auto rounded-2xl border border-[color:var(--color-border)] bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04),0_16px_34px_-28px_rgba(21,60,124,0.35)]">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2 text-right">Points</th>
                <th className="px-4 py-2 text-right">Balance</th>
                <th className="px-4 py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[color:var(--color-border)] last:border-0"
                >
                  <td className="px-4 py-2 text-xs">
                    {row.createdAt.toLocaleString("en-GB")}
                  </td>
                  <td className="px-4 py-2 text-xs">{row.type}</td>
                  <td
                    className={`px-4 py-2 text-right text-xs font-medium ${
                      row.points < 0 ? "text-red-600" : "text-green-700"
                    }`}
                  >
                    {row.points > 0 ? "+" : ""}
                    {row.points}
                  </td>
                  <td className="px-4 py-2 text-right text-xs">
                    {row.balanceAfter}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {row.note ?? row.reference ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {transactions.length === 0 && (
            <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
              No loyalty activity yet. Earn points on your next order.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
