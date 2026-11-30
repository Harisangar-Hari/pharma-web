import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { LocationForm, LocationActions } from "@/components/admin/location-form";

export default async function LocationsPage() {
  await requirePage("locations.manage");

  const locations = await prisma.location.findMany({
    orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
    include: { _count: { select: { inventory: true, orders: true } } },
  });

  const storeCount = locations.filter((location) => location.type === "STORE").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Branches</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            One online warehouse plus any number of counters. Each counter keeps
            its own stock and shifts; {storeCount} counter
            {storeCount === 1 ? "" : "s"} configured.
          </p>
        </div>
        <LocationForm />
      </div>

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Branch</th>
              <th className="px-4 py-2">Type</th>
              <th className="px-4 py-2">Code</th>
              <th className="px-4 py-2">Contact</th>
              <th className="px-4 py-2 text-right">Stock rows</th>
              <th className="px-4 py-2 text-right">Orders</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {locations.map((location) => (
              <tr key={location.id} className="border-b border-[color:var(--color-border)] last:border-0">
                <td className="px-4 py-2">
                  <p className="font-medium">{location.name}</p>
                  {location.isDefault && (
                    <span className="text-[10px] font-semibold text-[color:var(--color-primary)]">
                      DEFAULT COUNTER
                    </span>
                  )}
                  {location.address && (
                    <p className="text-xs text-[color:var(--color-muted)]">{location.address}</p>
                  )}
                </td>
                <td className="px-4 py-2 text-xs">{location.type}</td>
                <td className="px-4 py-2 font-mono text-xs">{location.code ?? "—"}</td>
                <td className="px-4 py-2 text-xs">{location.phone ?? "—"}</td>
                <td className="px-4 py-2 text-right">{location._count.inventory}</td>
                <td className="px-4 py-2 text-right">{location._count.orders}</td>
                <td className="px-4 py-2 text-xs">
                  <span className={location.isActive ? "text-green-700" : "text-[color:var(--color-muted)]"}>
                    {location.isActive ? "Active" : "Disabled"}
                  </span>
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center justify-end gap-1">
                    {location.type === "STORE" && (
                      <>
                        <LocationForm
                          branch={{
                            id: location.id,
                            name: location.name,
                            code: location.code,
                            address: location.address,
                            phone: location.phone,
                            isDefault: location.isDefault,
                            isActive: location.isActive,
                          }}
                        />
                        <LocationActions
                          branchId={location.id}
                          isDefault={location.isDefault}
                          isActive={location.isActive}
                        />
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-[color:var(--color-muted)]">
        Disabling a counter hides it from the POS but keeps its history. Set
        another branch as default before disabling the current default.
      </p>
    </div>
  );
}
