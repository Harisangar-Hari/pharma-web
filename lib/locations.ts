import { cache } from "react";
import { prisma } from "@/lib/prisma";

/**
 * Stock locations. There is always one online warehouse; physical counters
 * are branches and more can be added without a schema change.
 */
async function ensureOnline() {
  const existing = await prisma.location.findFirst({
    where: { type: "ONLINE" },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;
  return prisma.location.create({
    data: { name: "Online Warehouse", type: "ONLINE", code: "ONLINE" },
  });
}

async function ensureDefaultStore() {
  const existing = await prisma.location.findFirst({
    where: { type: "STORE" },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  if (existing) return existing;
  return prisma.location.create({
    data: {
      name: "Store Counter",
      type: "STORE",
      code: "MAIN",
      isDefault: true,
    },
  });
}

/** Warehouse that fulfils online storefront orders (mirrors Product.stock). */
export const getOnlineLocation = cache(() => ensureOnline());

/** The counter used when no branch was explicitly chosen. */
export const getStoreLocation = cache(() => ensureDefaultStore());

export const getStoreLocations = cache(() =>
  prisma.location.findMany({
    where: { type: "STORE", isActive: true },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  })
);

export const getActiveLocations = cache(() =>
  prisma.location.findMany({
    where: { isActive: true },
    orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
  })
);

export async function getStoreLocationById(id: string | null | undefined) {
  if (!id) return getStoreLocation();
  const location = await prisma.location.findFirst({
    where: { id, type: "STORE", isActive: true },
  });
  return location ?? getStoreLocation();
}
