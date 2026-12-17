import Link from "next/link";
import { redirect } from "next/navigation";
import { Pill, Banknote, ArrowRight, ListChecks, LayoutDashboard } from "lucide-react";
import { requirePosStaff } from "@/lib/auth-pos";
import { getStoreLocation } from "@/lib/locations";
import { PageHeader } from "@/components/ui/page-header";

export default async function PosHomePage() {
  const session = await requirePosStaff();

  if (session.role === "DISPENSER") redirect("/pos/dispense");
  if (session.role === "CASHIER") redirect("/pos/cash");

  const store = await getStoreLocation();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Counter workspace"
        title="Counter"
        description={`${store.name} · signed in as ${session.name} (${session.role})`}
        icon={LayoutDashboard}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/pos/dispense"
          className="premium-card premium-card-hover group relative overflow-hidden p-6"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-100/70 blur-2xl transition-transform duration-500 group-hover:scale-125" />
          <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#1d4e9e,#153c7c)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_12px_24px_-14px_rgba(21,60,124,0.8)]">
            <Pill className="h-5 w-5" />
          </span>
          <p className="relative mt-5 text-lg font-bold tracking-tight">Dispense counter</p>
          <p className="relative mt-1.5 text-sm leading-relaxed text-[color:var(--color-muted)]">
            Add products, set quantities, attach a prescription and create a
            voucher for the cash counter.
          </p>
          <span className="relative mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[color:var(--color-primary)]">
            Open dispense <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>

        <Link
          href="/pos/cash"
          className="premium-card premium-card-hover group relative overflow-hidden p-6"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-100/70 blur-2xl transition-transform duration-500 group-hover:scale-125" />
          <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0284c7,#0369a1)] text-white shadow-[0_12px_24px_-14px_rgba(3,105,161,0.8)]">
            <Banknote className="h-5 w-5" />
          </span>
          <p className="relative mt-5 text-lg font-bold tracking-tight">Cash counter</p>
          <p className="relative mt-1.5 text-sm leading-relaxed text-[color:var(--color-muted)]">
            Scan a voucher, collect payment and convert it into a bill.
          </p>
          <span className="relative mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[color:var(--color-primary)]">
            Open cash counter <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </div>

      <Link
        href="/pos/cash/queue"
        className="premium-card premium-card-hover flex items-center justify-between gap-3 p-4"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[color:var(--color-secondary)] text-[color:var(--color-primary)]">
            <ListChecks className="h-4.5 w-4.5" />
          </span>
          <span>
            <span className="block text-sm font-semibold">Voucher queue</span>
            <span className="block text-xs text-[color:var(--color-muted)]">
              Review draft vouchers waiting for payment.
            </span>
          </span>
        </span>
        <ArrowRight className="h-4 w-4 text-[color:var(--color-muted)]" />
      </Link>
    </div>
  );
}
