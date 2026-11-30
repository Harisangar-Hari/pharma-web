"use client";

import Link from "next/link";
import { CancelSaleButton } from "@/components/admin/cancel-sale-button";

export function SaleRowActions({
  orderId,
  status,
  hasReturns,
  canEdit,
  canCancel,
}: {
  orderId: string;
  status: string;
  hasReturns: boolean;
  canEdit: boolean;
  canCancel: boolean;
}) {
  const editable = status !== "CANCELLED" && status !== "RETURNED";

  return (
    <div className="flex items-center justify-end gap-2 whitespace-nowrap text-xs">
      <Link
        href={`/admin/sales/${orderId}`}
        className="font-medium text-[color:var(--color-primary)] hover:underline"
      >
        View
      </Link>
      <Link
        href={`/admin/sales/${orderId}/receipt`}
        className="text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
      >
        Reprint
      </Link>
      {editable && canEdit && (
        <Link
          href={`/admin/sales/${orderId}/edit`}
          className="text-[color:var(--color-muted)] hover:text-[color:var(--color-primary)]"
        >
          Edit
        </Link>
      )}
      {editable && canCancel && !hasReturns && (
        <CancelSaleButton
          orderId={orderId}
          size="xs"
          variant="ghost"
          label="Cancel"
        />
      )}
    </div>
  );
}
