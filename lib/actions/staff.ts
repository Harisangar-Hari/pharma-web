"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import {
  staffCreateSchema,
  staffPasswordSchema,
  staffUpdateSchema,
  type StaffCreateInput,
  type StaffPasswordInput,
  type StaffUpdateInput,
} from "@/lib/validators/operations";

type ActionResult = { success: true } | { success: false; error: string };

function isUniqueError(e: unknown) {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: string }).code === "P2002"
  );
}

export async function createStaffAction(
  input: StaffCreateInput
): Promise<ActionResult> {
  const session = await authorize("staff.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = staffCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const email = parsed.data.email.toLowerCase();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return { success: false, error: "An account with this email already exists" };
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        phone: parsed.data.phone?.trim() || null,
        role: parsed.data.role,
        passwordHash,
      },
    });
  } catch (e) {
    if (isUniqueError(e)) {
      return { success: false, error: "An account with this email already exists" };
    }
    return {
      success: false,
      error: e instanceof Error ? e.message : "Could not create staff account",
    };
  }

  revalidatePath("/admin/staff");
  return { success: true };
}

export async function updateStaffAction(
  input: StaffUpdateInput
): Promise<ActionResult> {
  const session = await authorize("staff.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = staffUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const { userId, name, phone, role } = parsed.data;

  try {
    const error = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, role: true },
      });
      if (!target || target.role === "CUSTOMER") {
        return "Staff account not found";
      }

      if (target.id === session.id && role !== target.role) {
        return "You cannot change your own role";
      }

      if (target.role === "ADMIN" && role !== "ADMIN") {
        const adminCount = await tx.user.count({ where: { role: "ADMIN" } });
        if (adminCount <= 1) {
          return "At least one admin account must stay";
        }
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          name,
          phone: phone?.trim() || null,
          role,
        },
      });
      return null;
    });

    if (error) return { success: false, error };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Could not update staff account",
    };
  }

  revalidatePath("/admin/staff");
  return { success: true };
}

export async function resetStaffPasswordAction(
  input: StaffPasswordInput
): Promise<ActionResult> {
  const session = await authorize("staff.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = staffPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, role: true },
    });
    if (!target || target.role === "CUSTOMER") {
      return { success: false, error: "Staff account not found" };
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash },
    });
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Could not reset password",
    };
  }

  revalidatePath("/admin/staff");
  return { success: true };
}
