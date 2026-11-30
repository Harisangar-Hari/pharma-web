import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { computeShiftTotals } from "@/lib/shifts";
import { CloseShiftForm } from "@/components/admin/shift-forms";
import { PrintButton } from "@/components/pos/print-button";
import { formatLKR } from "@/lib/currency";

export default async function ShiftDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePage("shifts.view");
  const { id } = await params;

  const shift = await prisma.shift.findUnique({
    where: { id },
    include: {
      location: { select: { name: true } },
      openedBy: { select: { name: true } },
      closedBy: { select: { name: true } },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          orderNumber: true,
          createdAt: true,
          total: true,
          paymentMethod: true,
        },
      },
    },
  });
  if (!shift) notFound();

  const totals = await computeShiftTotals(shift);
  const difference =
    shift.countedCash !== null ? Number(shift.countedCash) - totals.expectedCash : null;

  return (
    <div className="space-y-5">
      <Link href="/admin/shifts" className="text-sm text-[color:var(--color-muted)] print:hidden">
        ← Shifts
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{shift.shiftNumber}</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            {shift.location.name} · opened {shift.openedAt.toLocaleString("en-GB")} by{" "}
            {shift.openedBy.name}
          </p>
          {shift.closedAt && (
            <p className="text-xs text-[color:var(--color-muted)]">
              Closed {shift.closedAt.toLocaleString("en-GB")} by{" "}
              {shift.closedBy?.name ?? "—"}
            </p>
          )}
        </div>
        <div className="flex gap-2 print:hidden">
          <PrintButton label="Print Z-report" />
          <Link
            href={`/admin/shifts/${shift.id}/receipt`}
            target="_blank"
            className="inline-flex h-8 items-center rounded-lg border border-[color:var(--color-border)] bg-white px-2.5 text-sm"
          >
            Z-report
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Opening float", value: Number(shift.openingFloat) },
          { label: "Cash sales", value: totals.cashSales },
          { label: "Card sales", value: totals.cardSales },
          { label: "Cash refunds", value: totals.cashRefunds },
          { label: "Exchange collected", value: totals.exchangeCollected },
          { label: "Expected cash", value: totals.expectedCash },
          { label: "Counted cash", value: shift.countedCash !== null ? Number(shift.countedCash) : null },
          { label: "Difference", value: difference },
        ].map((card) => (
          <div key={card.label} className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
            <p className="text-xs text-[color:var(--color-muted)]">{card.label}</p>
            <p className="text-lg font-bold">
              {card.value === null ? "—" : formatLKR(Number(card.value))}
            </p>
          </div>
        ))}
      </div>

      {shift.status === "OPEN" && can(session.role, "shifts.manage") && (
        <CloseShiftForm shiftId={shift.id} expectedCash={totals.expectedCash} />
      )}

      {shift.notes && (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-3 text-sm">
          Note: {shift.notes}
        </p>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Bills in this shift</h2>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">Bill</th>
                <th className="px-4 py-2">Time</th>
                <th className="px-4 py-2">Method</th>
                <th className="px-4 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {shift.orders.map((order) => (
                <tr key={order.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2 font-mono text-xs">{order.orderNumber}</td>
                  <td className="px-4 py-2 text-xs">{order.createdAt.toLocaleTimeString("en-GB")}</td>
                  <td className="px-4 py-2 text-xs">{order.paymentMethod ?? "—"}</td>
                  <td className="px-4 py-2 text-right">{formatLKR(Number(order.total))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shift.orders.length === 0 && (
            <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
              No bills in this shift.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
