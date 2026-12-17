import { requireRole } from "@/lib/auth-pos";
import { getPosLocation } from "@/lib/pos-location";
import { getStoreSettings } from "@/lib/settings";
import { lookupVoucherAction } from "@/lib/actions/pos";
import { CashScreen } from "@/components/pos/cash-screen";
import { PageHeader } from "@/components/ui/page-header";
import { Banknote } from "lucide-react";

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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Cash counter"
        title="Cash counter"
        description="Scan the voucher barcode or type its number, apply any coupon, collect payment, then convert it into a bill."
        icon={Banknote}
      />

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
