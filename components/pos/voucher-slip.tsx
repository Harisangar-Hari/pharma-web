import { BrandLogo } from "@/components/brand-logo";
import { Barcode } from "./barcode";

export type VoucherSlipData = {
  voucherNumber: string;
  barcode: string;
  createdAt: string;
  dispenserName: string;
};

/** Counter slip: shop name, barcode, date and time, and dispenser name only. */
export function VoucherSlip({ voucher }: { voucher: VoucherSlipData }) {
  return (
    <div className="receipt-print mx-auto w-full max-w-sm rounded-lg border border-[color:var(--color-border)] bg-white p-5 text-sm print:max-w-none print:rounded-none print:border-0 print:p-0">
      <BrandLogo size={52} priority className="mx-auto mb-1 h-13 w-13" />
      <p className="text-center text-xl uppercase leading-tight tracking-[0.08em]">
        Medi World Pharmacy
      </p>

      <div className="my-3 border-y-2 border-dashed border-black py-3">
        <div className="h-20 w-full">
          <Barcode
            value={voucher.barcode}
            height={48}
            width={1.6}
            fontSize={12}
            margin={4}
            fit
            displayValue={false}
          />
        </div>
        <p className="mt-1 text-center font-mono text-base tracking-wider">
          {voucher.voucherNumber}
        </p>
      </div>

      <dl className="space-y-1.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Date &amp; time</dt>
          <dd className="text-right">{voucher.createdAt}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Dispenser</dt>
          <dd className="text-right">{voucher.dispenserName}</dd>
        </div>
      </dl>
    </div>
  );
}
