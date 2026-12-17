import { requireRole } from "@/lib/auth-pos";
import { prisma } from "@/lib/prisma";
import { getStoreLocations } from "@/lib/locations";
import { getPosLocation } from "@/lib/pos-location";
import { DispenseScreen } from "@/components/pos/dispense-screen";
import { PageHeader } from "@/components/ui/page-header";
import { Pill } from "lucide-react";
import { isProductStockExpired } from "@/lib/stock";

export const dynamic = "force-dynamic";

export default async function DispensePage() {
  const session = await requireRole(["DISPENSER", "PHARMACIST", "ADMIN"]);
  const [store, stores] = await Promise.all([
    getPosLocation(),
    getStoreLocations(),
  ]);

  const [prescriptions, initialProducts] = await Promise.all([
    prisma.prescription.findMany({
      where: { status: "APPROVED" },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        status: true,
        createdAt: true,
        customerName: true,
        user: { select: { name: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 20,
      select: {
        id: true,
        name: true,
        sku: true,
        barcode: true,
        price: true,
        requiresPrescription: true,
        expiryDate: true,
        inventoryItems: {
          where: { locationId: store.id },
          select: { quantity: true },
        },
        batches: {
          where: { locationId: store.id, quantity: { gt: 0 } },
          select: { quantity: true, expiryDate: true },
        },
      },
    }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Dispense counter"
        title="Dispense"
        description="Build the customer's voucher, attach a prescription if needed, then print the slip for the cash counter."
        icon={Pill}
      />

      <DispenseScreen
        staffName={session.name}
        locationId={store.id}
        locations={stores.map((row) => ({ id: row.id, name: row.name }))}
        prescriptions={prescriptions.map((rx) => ({
          id: rx.id,
          status: rx.status,
          createdAt: rx.createdAt.toISOString(),
          customerName:
            rx.user?.name ?? rx.customerName ?? "Walk-in customer",
        }))}
        initialProducts={initialProducts.map((product) => ({
          id: product.id,
          name: product.name,
          sku: product.sku,
          barcode: product.barcode,
          price: Number(product.price),
          requiresPrescription: product.requiresPrescription,
          storeQuantity: product.inventoryItems[0]?.quantity ?? 0,
          expired: isProductStockExpired(product, product.batches),
        }))}
      />
    </div>
  );
}
