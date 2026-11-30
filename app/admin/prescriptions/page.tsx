import Link from "next/link";
import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { PrescriptionReviewCard } from "@/components/admin/prescription-review-card";
import type { PrescriptionStatus } from "@/prisma/generated/prisma/client";

const TABS = ["PENDING", "APPROVED", "REJECTED", "ALL"] as const;
type StatusFilter = (typeof TABS)[number];

export default async function AdminPrescriptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requirePage("prescriptions.review");
  const sp = await searchParams;

  const requested = sp.status as StatusFilter | undefined;
  const status: StatusFilter =
    requested && TABS.includes(requested) ? requested : "PENDING";

  const prescriptions = await prisma.prescription.findMany({
    where: status === "ALL" ? {} : { status: status as PrescriptionStatus },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, email: true, phone: true } },
      orders: {
        select: { id: true, orderNumber: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Prescriptions</h1>

      <div className="flex gap-2 border-b border-[color:var(--color-border)]">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/prescriptions?status=${t}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              status === t
                ? "border-[color:var(--color-primary)] text-[color:var(--color-primary)]"
                : "border-transparent text-[color:var(--color-muted)] hover:text-[color:var(--color-foreground)]"
            }`}
          >
            {t}
          </Link>
        ))}
      </div>

      {prescriptions.length === 0 ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-8 text-center text-sm text-[color:var(--color-muted)]">
          No prescriptions with this status.
        </p>
      ) : (
        <div className="space-y-3">
          {prescriptions.map((rx) => (
            <PrescriptionReviewCard
              key={rx.id}
              prescription={{
                id: rx.id,
                fileUrl: rx.fileUrl,
                status: rx.status,
                createdAt: rx.createdAt.toISOString(),
                pharmacistNote: rx.pharmacistNote,
                userName: rx.user?.name ?? rx.customerName ?? "Walk-in customer",
                userEmail: rx.user?.email ?? "Counter upload",
                userPhone: rx.user?.phone ?? rx.customerPhone,
                orderNumber: rx.orders[0]?.orderNumber ?? null,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
