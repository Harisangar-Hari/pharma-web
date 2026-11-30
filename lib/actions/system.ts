"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { logError } from "@/lib/log";

/** Called by error boundaries; safe for signed-out pages too. */
export async function reportClientErrorAction(input: {
  message: string;
  digest?: string | null;
  path?: string | null;
  stack?: string | null;
}): Promise<{ success: true }> {
  const message = String(input?.message ?? "Unknown error").slice(0, 2000);
  const path = input?.path ? String(input.path).slice(0, 300) : null;

  // Simple flood guard: skip if the same message was logged 3+ times recently.
  const recent = await prisma.errorLog.count({
    where: {
      message,
      createdAt: { gte: new Date(Date.now() - 60_000) },
    },
  });
  if (recent >= 3) return { success: true };

  await logError({
    message,
    digest: input?.digest ?? null,
    path,
    context: input?.stack ? { stack: input.stack.slice(0, 3000) } : undefined,
  });
  return { success: true };
}

export async function clearErrorLogsAction(): Promise<
  { success: true } | { success: false; error: string }
> {
  const session = await authorize("system.view");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  await prisma.errorLog.deleteMany();
  revalidatePath("/admin/system");
  return { success: true };
}
