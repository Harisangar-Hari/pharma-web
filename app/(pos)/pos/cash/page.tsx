import { requireRole } from "@/lib/auth-pos";
import { getPosLocation } from "@/lib/pos-location";
import { getStoreSettings } from "@/lib/settings";
import { lookupVoucherAction } from "@/lib/actions/pos";
import { CashScreen } from "@/components/pos/cash-screen";

export const dynamic = "force-dynamic";

export default async function CashPage({
  searchParams,
}: {
  searchParams: Promise<{ voucher?: string }>;
}) {
  const session = await requireRole(["CASHIER", "ADMIN"]);
  const [store, settings, sp] = await Promise.all([
    getPosLocation(),
    getStoreSettings(),
    searchParams,
  ]);
  const code = typeof sp.voucher === "string" ? sp.voucher : "";

  // The queue links here with ?voucher=..., so look it up before render.
  const lookup = code ? await lookupVoucherAction(code) : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Cash counter</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          Scan the voucher barcode or type its number, apply any coupon, collect
          payment, then convert it into a bill.
        </p>
      </div>

      <CashScreen
        cashierName={session.name}
        locationName={store.name}
        initialVoucher={lookup?.success ? lookup.voucher : null}
        initialError={lookup && !lookup.success ? lookup.error : null}
        settings={{
          taxRate: settings.taxRate,
          taxInclusive: settings.taxInclusive,
          taxLabel: settings.taxLabel,
          pharmacy: {
            name: settings.pharmacyName,
            address: settings.address,
            phone: settings.phone,
            taxNumber: settings.taxNumber,
            footer: settings.receiptFooter,
          },
        }}
      />
    </div>
  );
}
