import Link from "next/link";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { computeShiftTotals } from "@/lib/shifts";
import { getStoreLocations } from "@/lib/locations";
import { OpenShiftForm } from "@/components/admin/shift-forms";
import { formatLKR } from "@/lib/currency";

export default async function ShiftsPage() {
  const session = await requirePage("shifts.view");

  const [shifts, stores] = await Promise.all([
    prisma.shift.findMany({
      orderBy: [{ status: "asc" }, { openedAt: "desc" }],
      take: 50,
      include: {
        location: { select: { name: true } },
        openedBy: { select: { name: true } },
        closedBy: { select: { name: true } },
        _count: { select: { orders: true } },
      },
    }),
    getStoreLocations(),
  ]);

  const enriched = await Promise.all(
    shifts.map(async (shift) => ({
      shift,
      totals: await computeShiftTotals(shift),
    }))
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Shifts & cash</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          Every counter bill belongs to a shift. Closing a shift compares the
          cash counted with what the drawer should hold.
        </p>
      </div>

      {can(session.role, "shifts.manage") && stores.length > 0 && (
        <OpenShiftForm
          locations={stores.map((store) => ({ id: store.id, name: store.name }))}
        />
      )}

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Shift</th>
              <th className="px-4 py-2">Counter</th>
              <th className="px-4 py-2">Opened</th>
              <th className="px-4 py-2 text-right">Bills</th>
              <th className="px-4 py-2 text-right">Cash sales</th>
              <th className="px-4 py-2 text-right">Cash refunds</th>
              <th className="px-4 py-2 text-right">Expected</th>
              <th className="px-4 py-2 text-right">Counted</th>
              <th className="px-4 py-2 text-right">Diff</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {enriched.map(({ shift, totals }) => (
              <tr key={shift.id} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-4 py-2">
                  <p className="font-mono text-xs font-semibold">{shift.shiftNumber}</p>
                  <p className={`text-[10px] font-semibold ${shift.status === "OPEN" ? "text-green-700" : "text-[color:var(--color-muted)]"}`}>
                    {shift.status}
                  </p>
                </td>
                <td className="px-4 py-2 text-xs">{shift.location.name}</td>
                <td className="px-4 py-2 text-xs">
                  {shift.openedAt.toLocaleString("en-GB")}
                  <span className="block text-[10px] text-[color:var(--color-muted)]">
                    {shift.openedBy.name}
                  </span>
                </td>
                <td className="px-4 py-2 text-right">{totals.orderCount}</td>
                <td className="px-4 py-2 text-right">{formatLKR(totals.cashSales)}</td>
                <td className="px-4 py-2 text-right">{formatLKR(totals.cashRefunds)}</td>
                <td className="px-4 py-2 text-right font-medium">
                  {formatLKR(totals.expectedCash)}
                </td>
                <td className="px-4 py-2 text-right">
                  {shift.countedCash !== null ? formatLKR(Number(shift.countedCash)) : "—"}
                </td>
                <td
                  className={`px-4 py-2 text-right ${
                    shift.difference !== null && Number(shift.difference) !== 0
                      ? "font-semibold text-red-600"
                      : ""
                  }`}
                >
                  {shift.difference !== null
                    ? formatLKR(Number(shift.difference))
                    : "—"}
                </td>
                <td className="px-4 py-2 text-right">
                  <Link
                    href={`/admin/shifts/${shift.id}`}
                    className="text-xs text-[color:var(--color-primary)] hover:underline"
                  >
                    Open →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {enriched.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No shifts yet. A shift opens automatically with the first counter bill,
            or open one above.
          </p>
        )}
      </div>
    </div>
  );
}
