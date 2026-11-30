import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage, can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatLKR } from "@/lib/currency";
import { returnBlockReason, isWithinReturnWindow, returnWindowEndsAt } from "@/lib/returns";
import { getOnlineLocation, getStoreLocation } from "@/lib/locations";
import { getStoreSettings } from "@/lib/settings";
import { ReturnForm } from "@/components/admin/return-form";

export default async function NewReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  const session = await requirePage("returns.create");
  const sp = await searchParams;
  const settings = await getStoreSettings();

  if (!sp.orderId) {
    const candidates = await prisma.order.findMany({
      where: { status: "DELIVERED" },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        user: { select: { name: true } },
        location: { select: { type: true } },
        items: {
          include: {
            product: {
              select: {
                requiresPrescription: true,
                category: { select: { name: true, returnable: true } },
              },
            },
            returnItems: { select: { quantity: true } },
          },
        },
      },
    });

    const rows = candidates.filter((order) =>
      order.items.some((item) => {
        const returned = item.returnItems.reduce((sum, r) => sum + r.quantity, 0);
        return !returnBlockReason(item.product) && item.quantity - returned > 0;
      })
    );

    return (
      <div className="space-y-4">
        <Link href="/admin/returns" className="text-sm text-[color:var(--color-muted)]">
          ← Back to returns
        </Link>

        <div>
          <h1 className="text-2xl font-bold">New return</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Pick the sale being returned. Returns are accepted within{" "}
            {settings.returnWindowHours} hours; an admin can override the window.
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-8 text-center text-sm text-[color:var(--color-muted)]">
            No delivered sales have returnable items left.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
            <table className="w-full text-sm">
              <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
                <tr>
                  <th className="px-4 py-2">Sale</th>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2">Customer</th>
                  <th className="px-4 py-2">Channel</th>
                  <th className="px-4 py-2">Window</th>
                  <th className="px-4 py-2 text-right">Total</th>
                  <th className="px-4 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => {
                  const within = isWithinReturnWindow(
                    order.createdAt,
                    settings.returnWindowHours
                  );
                  return (
                    <tr key={order.id} className="border-b border-[color:var(--color-border)] last:border-0">
                      <td className="px-4 py-2 font-mono text-xs font-medium">
                        {order.orderNumber}
                      </td>
                      <td className="px-4 py-2 text-xs text-[color:var(--color-muted)]">
                        {order.createdAt.toLocaleString("en-GB")}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        {order.user?.name ?? order.customerName ?? "Walk-in"}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        {order.location?.type === "STORE" ? "Counter" : "Online"}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        {within ? (
                          <span className="text-green-700">Open</span>
                        ) : (
                          <span className="text-[color:var(--color-danger)]">Expired</span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {formatLKR(Number(order.total))}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <Link
                          href={`/admin/returns/new?orderId=${order.id}`}
                          className="text-xs font-medium text-[color:var(--color-primary)] hover:underline"
                        >
                          Return items →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  const order = await prisma.order.findUnique({
    where: { id: sp.orderId },
    include: {
      user: { select: { name: true } },
      location: { select: { id: true, type: true } },
      items: {
        include: {
          product: {
            select: {
              requiresPrescription: true,
              category: { select: { name: true, returnable: true } },
            },
          },
          returnItems: { select: { quantity: true } },
        },
      },
    },
  });

  if (!order) notFound();

  const stockLocationId =
    order.locationId ??
    (order.location?.type === "ONLINE"
      ? (await getOnlineLocation()).id
      : (await getStoreLocation()).id);

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    take: 150,
    select: {
      id: true,
      name: true,
      price: true,
      inventoryItems: {
        where: { locationId: stockLocationId },
        select: { quantity: true },
      },
    },
  });

  const lines = order.items.map((item) => {
    const returned = item.returnItems.reduce((sum, r) => sum + r.quantity, 0);
    return {
      id: item.id,
      name: item.name,
      price: Number(item.price),
      quantity: item.quantity,
      returnedQuantity: returned,
      remaining: item.quantity - returned,
      blockReason: returnBlockReason(item.product),
    };
  });

  const hasReturnable = lines.some(
    (line) => !line.blockReason && line.remaining > 0
  );
  const withinWindow = isWithinReturnWindow(
    order.createdAt,
    settings.returnWindowHours
  );
  const deadline = returnWindowEndsAt(
    order.createdAt,
    settings.returnWindowHours
  ).toLocaleString("en-GB");

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link href="/admin/returns/new" className="text-sm text-[color:var(--color-muted)]">
        ← Choose another sale
      </Link>

      <div>
        <h1 className="text-2xl font-bold">Return items</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          {order.orderNumber} ·{" "}
          {order.user?.name ?? order.customerName ?? "Walk-in customer"} ·{" "}
          {order.createdAt.toLocaleString("en-GB")}
        </p>
      </div>

      {order.status !== "DELIVERED" ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-6 text-sm text-[color:var(--color-muted)]">
          This sale is {order.status.toLowerCase()}. Only delivered sales can be
          returned.
        </p>
      ) : !hasReturnable ? (
        <p className="rounded-lg border border-[color:var(--color-border)] bg-white p-6 text-sm text-[color:var(--color-muted)]">
          Nothing on this sale can be returned — medicines are final sale and any
          returnable items have already been returned.
        </p>
      ) : (
        <ReturnForm
          orderId={order.id}
          orderNumber={order.orderNumber}
          items={lines}
          products={products.map((product) => ({
            id: product.id,
            name: product.name,
            price: Number(product.price),
            stock: product.inventoryItems[0]?.quantity ?? 0,
          }))}
          hasAccount={Boolean(order.userId)}
          withinWindow={withinWindow}
          deadline={deadline}
          canOverride={can(session.role, "sales.cancel")}
          windowHours={settings.returnWindowHours}
        />
      )}
    </div>
  );
}
