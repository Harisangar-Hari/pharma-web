import { notFound } from "next/navigation";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { computeShiftTotals } from "@/lib/shifts";
import { getStoreSettings } from "@/lib/settings";
import { PrintButton } from "@/components/pos/print-button";
import { formatLKR } from "@/lib/currency";
import { BrandLogo } from "@/components/brand-logo";

export default async function ShiftReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePage("shifts.view");
  const { id } = await params;
  const settings = await getStoreSettings();

  const shift = await prisma.shift.findUnique({
    where: { id },
    include: {
      location: { select: { name: true, address: true, phone: true } },
      openedBy: { select: { name: true } },
      closedBy: { select: { name: true } },
    },
  });
  if (!shift) notFound();

  const totals = await computeShiftTotals(shift);
  const difference =
    shift.countedCash !== null ? Number(shift.countedCash) - totals.expectedCash : null;

  return (
    <div className="mx-auto max-w-sm space-y-4 p-4 print:p-0">
      <div className="print:hidden">
        <PrintButton label="Print Z-report" />
      </div>

      <div className="receipt-print rounded-lg border border-[color:var(--color-border)] bg-white p-5 text-sm print:border-0 print:p-0">
        <div className="text-center">
          <BrandLogo size={56} priority className="mx-auto mb-1 h-14 w-14" />
          <p className="text-base font-bold text-[color:var(--color-primary)]">
            {settings.pharmacyName}
          </p>
          <p className="text-[11px]">{settings.address}</p>
          <p className="text-[11px]">{settings.phone}</p>
          <div className="my-2 border-t-2 border-black" />
          <p className="text-xs">{shift.location.name}</p>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide">
            Z-Report · {shift.shiftNumber}
          </p>
        </div>

        <dl className="mt-3 space-y-1 border-y border-dashed border-[color:var(--color-border)] py-2 text-xs">
          <div className="flex justify-between"><dt>Opened</dt><dd>{shift.openedAt.toLocaleString("en-GB")}</dd></div>
          <div className="flex justify-between"><dt>Opened by</dt><dd>{shift.openedBy.name}</dd></div>
          {shift.closedAt && (
            <div className="flex justify-between"><dt>Closed</dt><dd>{shift.closedAt.toLocaleString("en-GB")}</dd></div>
          )}
          {shift.closedBy && (
            <div className="flex justify-between"><dt>Closed by</dt><dd>{shift.closedBy.name}</dd></div>
          )}
          <div className="flex justify-between"><dt>Status</dt><dd>{shift.status}</dd></div>
        </dl>

        <dl className="mt-2 space-y-1 text-xs">
          <div className="flex justify-between"><dt>Bills</dt><dd>{totals.orderCount}</dd></div>
          <div className="flex justify-between"><dt>Opening float</dt><dd>{formatLKR(Number(shift.openingFloat))}</dd></div>
          <div className="flex justify-between"><dt>Cash sales</dt><dd>{formatLKR(totals.cashSales)}</dd></div>
          <div className="flex justify-between"><dt>Card sales</dt><dd>{formatLKR(totals.cardSales)}</dd></div>
          <div className="flex justify-between"><dt>Cash refunds</dt><dd>-{formatLKR(totals.cashRefunds)}</dd></div>
          <div className="flex justify-between"><dt>Exchange collected</dt><dd>{formatLKR(totals.exchangeCollected)}</dd></div>
          <div className="mt-1 flex justify-between border-t border-[color:var(--color-border)] pt-1 text-sm font-bold">
            <dt>Expected cash</dt><dd>{formatLKR(totals.expectedCash)}</dd>
          </div>
          <div className="flex justify-between"><dt>Counted cash</dt><dd>{shift.countedCash !== null ? formatLKR(Number(shift.countedCash)) : "—"}</dd></div>
          <div className="flex justify-between font-semibold">
            <dt>Difference</dt>
            <dd>{difference !== null ? formatLKR(difference) : "—"}</dd>
          </div>
        </dl>

        {shift.notes && (
          <p className="mt-3 border-t border-dashed border-[color:var(--color-border)] pt-2 text-[10px]">
            Note: {shift.notes}
          </p>
        )}

        <p className="mt-4 border-t border-dashed border-[color:var(--color-border)] pt-3 text-center text-[10px] text-[color:var(--color-muted)]">
          {settings.receiptFooter}
        </p>
      </div>
    </div>
  );
}
