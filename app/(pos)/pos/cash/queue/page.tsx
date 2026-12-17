import Link from "next/link";
import { requireRole } from "@/lib/auth-pos";
import { prisma } from "@/lib/prisma";
import { getStoreLocation } from "@/lib/locations";
import { CancelVoucherButton } from "@/components/pos/cancel-voucher-button";
import { formatLKR } from "@/lib/currency";
import { PageHeader } from "@/components/ui/page-header";
import { ListChecks } from "lucide-react";

export default async function VoucherQueuePage() {
  await requireRole(["CASHIER", "ADMIN"]);
  const store = await getStoreLocation();

  // Drafts past their window are no longer payable.
  await prisma.voucher.updateMany({
    where: { status: "DRAFT", expiresAt: { lt: new Date() } },
    data: { status: "EXPIRED" },
  });

  const vouchers = await prisma.voucher.findMany({
    where: { status: "DRAFT", locationId: store.id },
    orderBy: { createdAt: "asc" },
    take: 50,
    include: {
      items: { select: { name: true, price: true, quantity: true } },
      createdBy: { select: { name: true } },
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Cash counter"
        title="Voucher queue"
        description={`Draft vouchers waiting for payment at ${store.name}.`}
        icon={ListChecks}
      />

      {vouchers.length === 0 ? (
        <p className="premium-card p-8 text-center text-sm text-[color:var(--color-muted)]">
          No vouchers waiting. New vouchers from the dispense counter appear
          here.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">Voucher</th>
                <th className="px-4 py-2">Items</th>
                <th className="px-4 py-2 text-right">Total</th>
                <th className="px-4 py-2">Dispensed</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((voucher) => {
                const total = voucher.items.reduce(
                  (sum, item) => sum + Number(item.price) * item.quantity,
                  0
                );
                const count = voucher.items.reduce(
                  (sum, item) => sum + item.quantity,
                  0
                );

                return (
                  <tr
                    key={voucher.id}
                    className="border-b border-[color:var(--color-border)] last:border-0"
                  >
                    <td className="px-4 py-2">
                      <p className="font-mono font-medium">
                        {voucher.voucherNumber}
                      </p>
                      <p className="text-xs text-[color:var(--color-muted)]">
                        by {voucher.createdBy.name}
                      </p>
                    </td>
                    <td className="px-4 py-2 text-xs">
                      {count} item{count === 1 ? "" : "s"} ·{" "}
                      {voucher.items
                        .map((item) => `${item.name} ×${item.quantity}`)
                        .join(", ")}
                    </td>
                    <td className="px-4 py-2 text-right font-medium">
                      {formatLKR(total)}
                    </td>
                    <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                      {voucher.createdAt.toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/pos/cash?voucher=${voucher.voucherNumber}`}
                          className="text-xs font-medium text-[color:var(--color-primary)] hover:underline"
                        >
                          Open →
                        </Link>
                        <CancelVoucherButton voucherId={voucher.id} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
