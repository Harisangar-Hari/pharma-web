"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import {
  locationSchema,
  type LocationInput,
} from "@/lib/validators/operations";

type ActionResult = { success: true } | { success: false; error: string };

function revalidateLocations() {
  revalidatePath("/admin/locations");
  revalidatePath("/admin/inventory");
  revalidatePath("/pos");
  revalidatePath("/pos/dispense");
  revalidatePath("/pos/cash");
}

export async function createLocationAction(
  input: LocationInput
): Promise<{ success: true; locationId: string } | { success: false; error: string }> {
  const session = await authorize("locations.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const location = await prisma.$transaction(async (tx) => {
      const storeCount = await tx.location.count({ where: { type: "STORE" } });
      const makeDefault = parsed.data.isDefault || storeCount === 0;
      if (makeDefault) {
        await tx.location.updateMany({
          where: { type: "STORE", isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.location.create({
        data: {
          name: parsed.data.name,
          code: parsed.data.code?.trim().toUpperCase() || null,
          address: parsed.data.address?.trim() || null,
          phone: parsed.data.phone?.trim() || null,
          isDefault: makeDefault,
          type: "STORE",
        },
      });
    });

    revalidateLocations();
    return { success: true, locationId: location.id };
  } catch (e) {
    if (
      typeof e === "object" &&
      e !== null &&
      (e as { code?: string }).code === "P2002"
    ) {
      return { success: false, error: "That branch code is already in use" };
    }
    throw e;
  }
}

export async function updateLocationAction(
  locationId: string,
  input: LocationInput
): Promise<ActionResult> {
  const session = await authorize("locations.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = locationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx.location.updateMany({
          where: { type: "STORE", isDefault: true, id: { not: locationId } },
          data: { isDefault: false },
        });
      }
      await tx.location.update({
        where: { id: locationId },
        data: {
          name: parsed.data.name,
          code: parsed.data.code?.trim().toUpperCase() || null,
          address: parsed.data.address?.trim() || null,
          phone: parsed.data.phone?.trim() || null,
          isDefault: parsed.data.isDefault,
        },
      });
    });
  } catch (e) {
    if (
      typeof e === "object" &&
      e !== null &&
      (e as { code?: string }).code === "P2002"
    ) {
      return { success: false, error: "That branch code is already in use" };
    }
    throw e;
  }

  revalidateLocations();
  return { success: true };
}

export async function setDefaultLocationAction(
  locationId: string
): Promise<ActionResult> {
  const session = await authorize("locations.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  await prisma.$transaction([
    prisma.location.updateMany({
      where: { type: "STORE", isDefault: true },
      data: { isDefault: false },
    }),
    prisma.location.update({
      where: { id: locationId },
      data: { isDefault: true, isActive: true },
    }),
  ]);

  revalidateLocations();
  return { success: true };
}

export async function toggleLocationAction(
  locationId: string
): Promise<ActionResult> {
  const session = await authorize("locations.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const location = await prisma.location.findUnique({
    where: { id: locationId },
  });
  if (!location) return { success: false, error: "Branch not found" };
  if (location.type !== "STORE") {
    return { success: false, error: "The online warehouse cannot be disabled" };
  }

  if (location.isActive) {
    if (location.isDefault) {
      return {
        success: false,
        error: "Set another branch as default before disabling this one",
      };
    }
    const active = await prisma.location.count({
      where: { type: "STORE", isActive: true },
    });
    if (active <= 1) {
      return { success: false, error: "At least one counter must stay active" };
    }
  }

  await prisma.location.update({
    where: { id: locationId },
    data: { isActive: !location.isActive },
  });
  revalidateLocations();
  return { success: true };
}
