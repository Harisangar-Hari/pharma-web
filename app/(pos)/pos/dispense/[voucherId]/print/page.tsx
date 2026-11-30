import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth-pos";
import { prisma } from "@/lib/prisma";
import { PrintButton } from "@/components/pos/print-button";
import { VoucherSlip } from "@/components/pos/voucher-slip";

export default async function VoucherPrintPage({
  params,
}: {
  params: Promise<{ voucherId: string }>;
}) {
  await requireRole(["DISPENSER", "CASHIER", "PHARMACIST", "ADMIN"]);
  const { voucherId } = await params;

  const voucher = await prisma.voucher.findUnique({
    where: { id: voucherId },
    include: {
      items: { orderBy: { name: "asc" } },
      createdBy: { select: { name: true } },
      location: { select: { name: true } },
      prescription: { select: { status: true } },
    },
  });

  if (!voucher) notFound();

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <PrintButton label="Print slip" />
        <Link
          href="/pos/dispense"
          className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
        >
          ← Back to dispense
        </Link>
        <Link
          href={`/pos/cash?voucher=${voucher.voucherNumber}`}
          className="text-sm text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
        >
          Open at cash counter
        </Link>
      </div>

      <VoucherSlip
        voucher={{
          voucherNumber: voucher.voucherNumber,
          barcode: voucher.barcode,
          createdAt: voucher.createdAt.toLocaleString(),
          dispenserName: voucher.createdBy.name,
          locationName: voucher.location.name,
          expiresAt: voucher.expiresAt
            ? voucher.expiresAt.toLocaleString()
            : null,
          prescriptionStatus: voucher.prescription?.status ?? null,
          notes: voucher.notes,
          items: voucher.items.map((item) => ({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
          })),
        }}
      />
    </div>
  );
}
