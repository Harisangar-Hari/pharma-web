import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ClearErrorsButton } from "@/components/admin/clear-errors-button";

export default async function SystemPage() {
  await requirePage("system.view");

  let databaseOk = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    databaseOk = false;
  }

  const [products, orders, users, movements, errors, batches, logs] =
    await Promise.all([
      prisma.product.count(),
      prisma.order.count(),
      prisma.user.count(),
      prisma.stockMovement.count(),
      prisma.errorLog.count(),
      prisma.productBatch.count(),
      prisma.errorLog.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
    ]);

  const cards = [
    { label: "Database", value: databaseOk ? "Connected" : "Unreachable" },
    { label: "Products", value: products },
    { label: "Orders", value: orders },
    { label: "Users", value: users },
    { label: "Stock movements", value: movements },
    { label: "Batches", value: batches },
    { label: "Logged errors", value: errors },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">System</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Health, error log and a portable JSON backup of the database.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/admin/backup"
            className="inline-flex h-8 items-center rounded-lg bg-[color:var(--color-primary)] px-3 text-xs font-medium text-white"
          >
            Download backup
          </a>
          <ClearErrorsButton />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-lg border border-[color:var(--color-border)] bg-white p-3">
            <p className="text-xs text-[color:var(--color-muted)]">{card.label}</p>
            <p
              className={`text-xl font-bold ${
                card.label === "Database" && !databaseOk ? "text-red-600" : ""
              }`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Recent errors</h2>
        <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">Level</th>
                <th className="px-4 py-2">Message</th>
                <th className="px-4 py-2">Path</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-[color:var(--color-border)] last:border-0">
                  <td className="px-4 py-2 text-xs whitespace-nowrap">
                    {log.createdAt.toLocaleString("en-GB")}
                  </td>
                  <td className="px-4 py-2 text-xs">{log.level}</td>
                  <td className="px-4 py-2 text-xs">
                    {log.message}
                    {log.digest && (
                      <span className="block text-[10px] text-[color:var(--color-muted)]">
                        digest {log.digest}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-xs">{log.path ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs.length === 0 && (
            <p className="p-6 text-center text-sm text-[color:var(--color-muted)]">
              No errors logged. Error boundaries report here automatically.
            </p>
          )}
        </div>
      </section>

      <div className="rounded-lg border border-[color:var(--color-border)] bg-white p-4 text-xs text-[color:var(--color-muted)]">
        <p className="font-semibold text-[color:var(--color-foreground)]">Backups</p>
        <p className="mt-1">
          The download is a complete JSON export of catalog, orders, returns,
          stock movements, shifts, customers and settings. It deliberately omits
          password hashes and prescription files. Keep a copy off the server and
          take one before any bulk import.
        </p>
        <p className="mt-2">
          <code>npm run db:seed</code> refuses to run in production unless{" "}
          <code>ALLOW_SEED=1</code> is set, and it wipes all data.
        </p>
      </div>
    </div>
  );
}
