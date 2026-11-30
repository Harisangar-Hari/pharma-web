import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { CouponForm, CouponRowActions } from "@/components/admin/coupon-form";
import { formatLKR } from "@/lib/currency";

export default async function CouponsPage() {
  await requirePage("coupons.manage");

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Coupons</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Discount codes usable at checkout and at the counter.
          </p>
        </div>
        <CouponForm />
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Code</th>
              <th className="px-4 py-2">Discount</th>
              <th className="px-4 py-2">Rules</th>
              <th className="px-4 py-2">Validity</th>
              <th className="px-4 py-2 text-right">Used</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((coupon) => {
              const toDate = (value: Date | null) =>
                value ? value.toISOString().slice(0, 10) : null;
              return (
                <tr key={coupon.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2">
                    <p className="font-mono font-semibold">{coupon.code}</p>
                    {coupon.description && (
                      <p className="text-xs text-[color:var(--color-muted)]">
                        {coupon.description}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {coupon.type === "PERCENT"
                      ? `${Number(coupon.value)}% off`
                      : `${formatLKR(Number(coupon.value))} off`}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    Min {formatLKR(Number(coupon.minSubtotal))}
                    {coupon.maxDiscount !== null && (
                      <span className="block">
                        Max {formatLKR(Number(coupon.maxDiscount))}
                      </span>
                    )}
                    <span className="block">
                      {coupon.perUserLimit} per customer
                    </span>
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {toDate(coupon.startsAt) ?? "Now"} → {toDate(coupon.endsAt) ?? "No end"}
                  </td>
                  <td className="px-4 py-2 text-right text-xs">
                    {coupon.usedCount}
                    {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ""}
                  </td>
                  <td className="px-4 py-2 text-xs">
                    <span className={coupon.isActive ? "text-green-700" : "text-[color:var(--color-muted)]"}>
                      {coupon.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center justify-end gap-1">
                      <CouponForm
                        coupon={{
                          id: coupon.id,
                          code: coupon.code,
                          description: coupon.description,
                          type: coupon.type,
                          value: Number(coupon.value),
                          minSubtotal: Number(coupon.minSubtotal),
                          maxDiscount:
                            coupon.maxDiscount !== null
                              ? Number(coupon.maxDiscount)
                              : null,
                          startsAt: toDate(coupon.startsAt),
                          endsAt: toDate(coupon.endsAt),
                          usageLimit: coupon.usageLimit,
                          perUserLimit: coupon.perUserLimit,
                          isActive: coupon.isActive,
                        }}
                      />
                      <CouponRowActions
                        couponId={coupon.id}
                        isActive={coupon.isActive}
                        used={coupon.usedCount}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {coupons.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No coupons yet.
          </p>
        )}
      </div>
    </div>
  );
}
