"use server";

import { revalidatePath } from "next/cache";
import { authorize, PERMISSION_ERROR } from "@/lib/permissions";
import { saveStoreSettings } from "@/lib/settings";
import {
  storeSettingsSchema,
  type StoreSettingsInput,
} from "@/lib/validators/operations";

export async function updateStoreSettingsAction(
  input: StoreSettingsInput
): Promise<{ success: true } | { success: false; error: string }> {
  const session = await authorize("settings.manage");
  if (!session) return { success: false, error: PERMISSION_ERROR };

  const parsed = storeSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  await saveStoreSettings(parsed.data);

  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/checkout");
  return { success: true };
}
