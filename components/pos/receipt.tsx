import { formatLKR } from "@/lib/currency";

export type ReceiptData = {
  orderNumber: string;
  createdAt: string;
  cashierName: string;
  locationName: string;
  paymentMethod: string;
  customerName: string | null;
  customerPhone: string | null;
  items: { id: string; name: string; price: number; quantity: number }[];
  total: number;
  subtotal?: number;
  discount?: number;
  tax?: number;
  taxLabel?: string;
  creditUsed?: number;
  cashReceived?: number;
  change?: number;
  pharmacy?: {
    name: string;
    address: string;
    phone: string;
    taxNumber: string;
    footer: string;
  };
};

function money(value: number) {
  return formatLKR(value);
}

/** Counter bill printed after a voucher is converted. */
export function Receipt({ receipt }: { receipt: ReceiptData }) {
  const subtotal = receipt.subtotal ?? receipt.total;
  const discount = receipt.discount ?? 0;
  const tax = receipt.tax ?? 0;
  const pharmacy = receipt.pharmacy ?? {
    name: "Medi World Plus",
    address: "",
    phone: "",
    taxNumber: "",
    footer:
      "Thank you. Keep this receipt for returns and exchanges. Medicines and supplements are final sale.",
  };

  return (
    <div className="receipt-print mx-auto w-full max-w-sm rounded-lg border border-[color:var(--color-border)] bg-white p-5 text-sm print:max-w-none print:rounded-none print:border-0 print:p-0">
      <div className="text-center">
        <p className="text-base font-bold text-[color:var(--color-primary)]">
          {pharmacy.name}
        </p>
        <p className="text-xs uppercase tracking-wide text-[color:var(--color-muted)]">
          {receipt.locationName}
        </p>
        {pharmacy.address && (
          <p className="text-[10px] text-[color:var(--color-muted)]">
            {pharmacy.address}
          </p>
        )}
        {(pharmacy.phone || pharmacy.taxNumber) && (
          <p className="text-[10px] text-[color:var(--color-muted)]">
            {pharmacy.phone}
            {pharmacy.taxNumber ? ` · VAT ${pharmacy.taxNumber}` : ""}
          </p>
        )}
        <p className="text-[10px] text-[color:var(--color-muted)]">
          {receipt.createdAt}
        </p>
      </div>

      <dl className="mt-3 space-y-1 border-y border-dashed border-[color:var(--color-border)] py-2 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-[color:var(--color-muted)]">Bill no.</dt>
          <dd className="font-mono font-semibold">{receipt.orderNumber}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-[color:var(--color-muted)]">Cashier</dt>
          <dd>{receipt.cashierName}</dd>
        </div>
        {receipt.customerName && (
          <div className="flex justify-between gap-2">
            <dt className="text-[color:var(--color-muted)]">Customer</dt>
            <dd>{receipt.customerName}</dd>
          </div>
        )}
        {receipt.customerPhone && (
          <div className="flex justify-between gap-2">
            <dt className="text-[color:var(--color-muted)]">Phone</dt>
            <dd>{receipt.customerPhone}</dd>
          </div>
        )}
      </dl>

      <table className="mt-3 w-full text-xs">
        <thead>
          <tr className="text-left text-[10px] uppercase text-[color:var(--color-muted)]">
            <th className="pb-1 font-medium">Item</th>
            <th className="pb-1 text-right font-medium">Qty</th>
            <th className="pb-1 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {receipt.items.map((item) => (
            <tr key={item.id} className="border-t border-[color:var(--color-border)]">
              <td className="py-1.5 pr-2">
                {item.name}
                <span className="block text-[10px] text-[color:var(--color-muted)]">
                  {money(item.price)} each
                </span>
              </td>
              <td className="py-1.5 text-right align-top">{item.quantity}</td>
              <td className="py-1.5 text-right align-top">
                {money(item.price * item.quantity)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-3 space-y-1 border-t border-[color:var(--color-border)] pt-2 text-xs">
        <div className="flex justify-between">
          <dt className="text-[color:var(--color-muted)]">Subtotal</dt>
          <dd>{money(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">Discount</dt>
            <dd>-{money(discount)}</dd>
          </div>
        )}
        {tax > 0 && (
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">
              {receipt.taxLabel ?? "Tax"}
            </dt>
            <dd>{money(tax)}</dd>
          </div>
        )}
        <div className="flex justify-between text-base font-bold">
          <dt>Total</dt>
          <dd>{money(receipt.total)}</dd>
        </div>
        {(receipt.creditUsed ?? 0) > 0 && (
          <div className="flex justify-between">
            <dt className="text-[color:var(--color-muted)]">Store credit</dt>
            <dd>{money(receipt.creditUsed ?? 0)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-[color:var(--color-muted)]">Paid by</dt>
          <dd>{receipt.paymentMethod.replace("_", " ")}</dd>
        </div>
        {receipt.cashReceived !== undefined && (
          <>
            <div className="flex justify-between">
              <dt className="text-[color:var(--color-muted)]">Cash received</dt>
              <dd>{money(receipt.cashReceived)}</dd>
            </div>
            <div className="flex justify-between font-semibold">
              <dt>Change</dt>
              <dd>{money(receipt.change ?? 0)}</dd>
            </div>
          </>
        )}
      </dl>

      <p className="mt-4 border-t border-dashed border-[color:var(--color-border)] pt-3 text-center text-[10px] leading-relaxed text-[color:var(--color-muted)]">
        {pharmacy.footer}
      </p>
    </div>
  );
}
