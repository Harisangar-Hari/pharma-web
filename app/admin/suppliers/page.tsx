import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { SupplierForm } from "@/components/admin/supplier-form";

export default async function SuppliersPage() {
  await requirePage("suppliers.manage");

  const suppliers = await prisma.supplier.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { purchases: true } } },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Suppliers</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Who you buy stock from. Purchases reference a supplier.
          </p>
        </div>
        <SupplierForm />
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2">Address</th>
              <th className="px-4 py-2 text-right">Purchases</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((supplier) => (
              <tr key={supplier.id} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-4 py-2 font-medium">{supplier.name}</td>
                <td className="px-4 py-2 text-xs">{supplier.phone ?? "—"}</td>
                <td className="px-4 py-2 text-xs">{supplier.email ?? "—"}</td>
                <td className="px-4 py-2 text-xs">{supplier.address ?? "—"}</td>
                <td className="px-4 py-2 text-right">{supplier._count.purchases}</td>
                <td className="px-4 py-2 text-right">
                  <SupplierForm
                    supplier={{
                      id: supplier.id,
                      name: supplier.name,
                      phone: supplier.phone,
                      email: supplier.email,
                      address: supplier.address,
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {suppliers.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No suppliers yet. Add one to start receiving stock.
          </p>
        )}
      </div>
    </div>
  );
}
