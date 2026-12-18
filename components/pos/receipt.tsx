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

const CASHIER_NAME = "Sankeeth";

function money(value: number) {
  return formatLKR(value);
}

/** Counter bill printed after a voucher is converted. */
export function Receipt({ receipt }: { receipt: ReceiptData }) {
  const subtotal = receipt.subtotal ?? receipt.total;
  const discount = receipt.discount ?? 0;
  const tax = receipt.tax ?? 0;
  const pharmacy = receipt.pharmacy ?? {
    name: "Medi World Pharmacy",
    address: "193, Navalar Road, Jaffna",
    phone: "763494435 / 0762760962",
    taxNumber: "",
    footer:
      "Thank you. Keep this receipt for returns and exchanges. Medicines and supplements are final sale.",
  };

  return (
    <div className="receipt-print mx-auto w-full max-w-sm rounded-lg border border-[color:var(--color-border)] bg-white p-5 text-sm print:max-w-none print:rounded-none print:border-0 print:p-0">
      <div className="text-center">
        <p className="text-lg font-extrabold uppercase leading-tight tracking-[0.06em]">
          {pharmacy.name}
        </p>
        {pharmacy.address && (
          <p className="mt-0.5 text-[11px] leading-snug">{pharmacy.address}</p>
        )}
        {(pharmacy.phone || pharmacy.taxNumber) && (
          <p className="text-[11px] leading-snug">
            {pharmacy.phone}
            {pharmacy.taxNumber ? ` · VAT ${pharmacy.taxNumber}` : ""}
          </p>
        )}
        <div className="my-2 border-t-2 border-black" />
        <p className="text-xs uppercase tracking-wide">
          {receipt.locationName}
        </p>
        <p className="text-[10px]">{receipt.createdAt}</p>
      </div>

      <dl className="mt-3 space-y-1 border-y border-dashed border-black py-2 text-xs">
        <div className="flex justify-between gap-2">
          <dt>Bill no.</dt>
          <dd className="font-mono">{receipt.orderNumber}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Cashier</dt>
          <dd>{CASHIER_NAME}</dd>
        </div>
        {receipt.customerName && (
          <div className="flex justify-between gap-2">
            <dt>Customer</dt>
            <dd>{receipt.customerName}</dd>
          </div>
        )}
        {receipt.customerPhone && (
          <div className="flex justify-between gap-2">
            <dt>Phone</dt>
            <dd>{receipt.customerPhone}</dd>
          </div>
        )}
      </dl>

      <table className="mt-3 w-full text-xs">
        <thead>
          <tr className="border-b border-black text-left text-[10px] uppercase">
            <th className="pb-1">Item</th>
            <th className="pb-1 text-right">Qty</th>
            <th className="pb-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {receipt.items.map((item) => (
            <tr key={item.id} className="border-t border-black">
              <td className="py-1.5 pr-2">
                {item.name}
                <span className="block text-[10px]">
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

      <dl className="mt-3 space-y-1 border-t-2 border-black pt-2 text-xs">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{money(subtotal)}</dd>
        </div>
        {discount > 0 && (
          <div className="flex justify-between">
            <dt>Discount</dt>
            <dd>-{money(discount)}</dd>
          </div>
        )}
        {tax > 0 && (
          <div className="flex justify-between">
            <dt>{receipt.taxLabel ?? "Tax"}</dt>
            <dd>{money(tax)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-black pt-1 text-base">
          <dt>TOTAL</dt>
          <dd>{money(receipt.total)}</dd>
        </div>
        {(receipt.creditUsed ?? 0) > 0 && (
          <div className="flex justify-between">
            <dt>Store credit</dt>
            <dd>{money(receipt.creditUsed ?? 0)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt>Paid by</dt>
          <dd>{receipt.paymentMethod.replace("_", " ")}</dd>
        </div>
        {receipt.cashReceived !== undefined && (
          <>
            <div className="flex justify-between">
              <dt>Cash received</dt>
              <dd>{money(receipt.cashReceived)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Change</dt>
              <dd>{money(receipt.change ?? 0)}</dd>
            </div>
          </>
        )}
      </dl>

      <p className="mt-4 border-t border-dashed border-black pt-3 text-center text-[10px] leading-relaxed">
        {pharmacy.footer}
      </p>
    </div>
  );
}
