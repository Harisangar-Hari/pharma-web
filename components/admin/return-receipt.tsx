import { formatLKR } from "@/lib/currency";
import { BrandLogo } from "@/components/brand-logo";
import type { StoreSettings } from "@/lib/settings";

type ReturnReceiptData = {
  returnNumber: string;
  createdAt: string;
  orderNumber: string;
  customer: string;
  reason: string;
  refundMethod: string;
  locationName: string;
  staffName: string | null;
  items: { id: string; name: string; price: number; quantity: number }[];
  exchangeItems: { id: string; name: string; price: number; quantity: number }[];
  returnedValue: number;
  exchangeTotal: number;
  refundAmount: number;
  amountDue: number;
};

export function ReturnReceipt({
  data,
  settings,
}: {
  data: ReturnReceiptData;
  settings: StoreSettings;
}) {
  return (
    <div className="receipt-print mx-auto w-full max-w-sm rounded-lg border border-[color:var(--color-border)] bg-white p-5 text-sm print:max-w-none print:rounded-none print:border-0 print:p-0">
      <div className="text-center">
        <BrandLogo size={64} priority className="mx-auto mb-1 h-16 w-16" />
        <p className="text-lg font-extrabold uppercase leading-tight tracking-[0.06em]">
          {settings.pharmacyName}
        </p>
        <p className="text-[10px] text-[color:var(--color-muted)]">{settings.address}</p>
        <p className="text-[10px] text-[color:var(--color-muted)]">
          {settings.phone}
          {settings.taxNumber ? ` · ${settings.taxLabel} ${settings.taxNumber}` : ""}
        </p>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide">
          Return / exchange note
        </p>
      </div>

      <dl className="mt-3 space-y-1 border-y border-dashed border-[color:var(--color-border)] py-2 text-xs">
        <div className="flex justify-between"><dt>Return no.</dt><dd className="font-mono font-semibold">{data.returnNumber}</dd></div>
        <div className="flex justify-between"><dt>Date</dt><dd>{data.createdAt}</dd></div>
        <div className="flex justify-between"><dt>Original sale</dt><dd className="font-mono">{data.orderNumber}</dd></div>
        <div className="flex justify-between"><dt>Customer</dt><dd>{data.customer}</dd></div>
        <div className="flex justify-between"><dt>Counter</dt><dd>{data.locationName}</dd></div>
        {data.staffName && (
          <div className="flex justify-between"><dt>Processed by</dt><dd>{data.staffName}</dd></div>
        )}
      </dl>

      <table className="mt-3 w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase text-[color:var(--color-muted)]">
            <th className="pb-1 font-medium">Returned</th>
            <th className="pb-1 text-right font-medium">Qty</th>
            <th className="pb-1 text-right font-medium">Value</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.id} className="border-t border-[color:var(--color-border)]">
              <td className="py-1.5 pr-2">{item.name}</td>
              <td className="py-1.5 text-right">{item.quantity}</td>
              <td className="py-1.5 text-right">{formatLKR(item.price * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {data.exchangeItems.length > 0 && (
        <>
          <p className="mt-3 text-[10px] font-semibold uppercase text-[color:var(--color-muted)]">
            Replacement items
          </p>
          <table className="w-full text-xs">
            <tbody>
              {data.exchangeItems.map((item) => (
                <tr key={item.id} className="border-t border-[color:var(--color-border)]">
                  <td className="py-1.5 pr-2">{item.name}</td>
                  <td className="py-1.5 text-right">{item.quantity}</td>
                  <td className="py-1.5 text-right">{formatLKR(item.price * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <dl className="mt-3 space-y-1 border-t border-[color:var(--color-border)] pt-2 text-xs">
        <div className="flex justify-between"><dt>Returned value</dt><dd>{formatLKR(data.returnedValue)}</dd></div>
        <div className="flex justify-between"><dt>Replacement value</dt><dd>{formatLKR(data.exchangeTotal)}</dd></div>
        <div className="flex justify-between text-base font-bold">
          <dt>{data.refundAmount > 0 ? "Refunded" : "Balance collected"}</dt>
          <dd>{formatLKR(data.refundAmount > 0 ? data.refundAmount : data.amountDue)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[color:var(--color-muted)]">Method</dt>
          <dd>{data.refundMethod.replace("_", " ")}</dd>
        </div>
      </dl>

      <p className="mt-2 text-[10px] text-[color:var(--color-muted)]">
        Reason: {data.reason}
      </p>

      <div className="mt-6 flex justify-between text-[10px] text-[color:var(--color-muted)]">
        <span>Customer signature</span>
        <span>Staff signature</span>
      </div>

      <p className="mt-4 border-t border-dashed border-[color:var(--color-border)] pt-3 text-center text-[10px] leading-relaxed text-[color:var(--color-muted)]">
        {settings.receiptFooter}
      </p>
    </div>
  );
}
