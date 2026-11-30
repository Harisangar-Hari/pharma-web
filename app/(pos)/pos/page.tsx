import Link from "next/link";
import { redirect } from "next/navigation";
import { requirePosStaff } from "@/lib/auth-pos";
import { getStoreLocation } from "@/lib/locations";

export default async function PosHomePage() {
  const session = await requirePosStaff();

  if (session.role === "DISPENSER") redirect("/pos/dispense");
  if (session.role === "CASHIER") redirect("/pos/cash");

  const store = await getStoreLocation();

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-bold">Counter</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          {store.name} · signed in as {session.name} ({session.role})
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/pos/dispense"
          className="rounded-lg border border-[color:var(--color-border)] bg-white p-5 hover:border-[color:var(--color-primary)]"
        >
          <p className="text-sm font-semibold">Dispense counter</p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">
            Add products, set quantities, attach a prescription and create a
            voucher for the cash counter.
          </p>
        </Link>

        <Link
          href="/pos/cash"
          className="rounded-lg border border-[color:var(--color-border)] bg-white p-5 hover:border-[color:var(--color-primary)]"
        >
          <p className="text-sm font-semibold">Cash counter</p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">
            Scan a voucher, collect payment and convert it into a bill.
          </p>
        </Link>
      </div>
    </div>
  );
}
