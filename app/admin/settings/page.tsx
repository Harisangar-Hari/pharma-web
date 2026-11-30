import { requirePage } from "@/lib/permissions";
import { getStoreSettings } from "@/lib/settings";
import { SettingsForm } from "@/components/admin/settings-form";

export default async function SettingsPage() {
  await requirePage("settings.manage");
  const settings = await getStoreSettings();

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-[color:var(--color-muted)]">
          Pharmacy details, tax, return window and alert thresholds.
        </p>
      </div>
      <SettingsForm settings={settings} />
    </div>
  );
}
