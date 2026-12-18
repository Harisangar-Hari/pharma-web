import { Barcode } from "./barcode";

export type VoucherSlipData = {
  voucherNumber: string;
  barcode: string;
  createdAt: string;
  dispenserName: string;
  locationName: string;
  expiresAt: string | null;
  prescriptionStatus: string | null;
  notes: string | null;
  items: { id: string; name: string; quantity: number }[];
};

/** Dispenser slip: barcode, token and quantities only — never prices. */
export function VoucherSlip({ voucher }: { voucher: VoucherSlipData }) {
  return (
    <div className="receipt-print mx-auto w-full max-w-sm rounded-lg border border-[color:var(--color-border)] bg-white p-5 text-sm print:max-w-none print:rounded-none print:border-0 print:p-0">
      <div className="text-center">
        <p className="text-base font-bold text-[color:var(--color-primary)]">
          Medi World Pharmacy
        </p>
        <p className="text-xs uppercase tracking-wide text-[color:var(--color-muted)]">
          Dispensing voucher
        </p>
      </div>

      <div className="my-3 border-y border-dashed border-[color:var(--color-border)] py-3">
        <Barcode value={voucher.barcode} />
        <p className="mt-1 text-center font-mono text-lg font-bold tracking-wider">
          {voucher.voucherNumber}
        </p>
        <p className="text-center text-[10px] uppercase tracking-wide text-[color:var(--color-muted)]">
          Token for the cash counter
        </p>
      </div>

      <dl className="space-y-1 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-[color:var(--color-muted)]">Created</dt>
          <dd>{voucher.createdAt}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[color:var(--color-muted)]">Dispenser</dt>
          <dd>{voucher.dispenserName}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[color:var(--color-muted)]">Counter</dt>
          <dd>{voucher.locationName}</dd>
        </div>
        {voucher.expiresAt && (
          <div className="flex justify-between gap-2">
            <dt className="text-[color:var(--color-muted)]">Valid until</dt>
            <dd>{voucher.expiresAt}</dd>
          </div>
        )}
        {voucher.prescriptionStatus && (
          <div className="flex justify-between gap-2">
            <dt className="text-[color:var(--color-muted)]">Prescription</dt>
            <dd>{voucher.prescriptionStatus}</dd>
          </div>
        )}
      </dl>

      <table className="mt-3 w-full border-t border-[color:var(--color-border)] text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase text-[color:var(--color-muted)]">
            <th className="py-1 font-medium">Item</th>
            <th className="py-1 text-right font-medium">Qty</th>
          </tr>
        </thead>
        <tbody>
          {voucher.items.map((item) => (
            <tr key={item.id} className="border-t border-[color:var(--color-border)]">
              <td className="py-1.5 pr-2">{item.name}</td>
              <td className="py-1.5 text-right font-semibold">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {voucher.notes && (
        <p className="mt-3 text-xs text-[color:var(--color-muted)]">
          Note: {voucher.notes}
        </p>
      )}

      <p className="mt-4 border-t border-dashed border-[color:var(--color-border)] pt-3 text-center text-[10px] leading-relaxed text-[color:var(--color-muted)]">
        Please proceed to the cash counter with this slip.
        <br />
        This is not a bill. Payment is collected at the counter.
      </p>
    </div>
  );
}
