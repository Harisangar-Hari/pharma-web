import { requirePage } from "@/lib/permissions";
import { getStoreSettings } from "@/lib/settings";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/ui/page-header";
import { Settings } from "lucide-react";

export default async function SettingsPage() {
  await requirePage("settings.manage");
  const settings = await getStoreSettings();

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Settings"
        description="Pharmacy details, tax, return window and alert thresholds."
        icon={Settings}
      />
      <SettingsForm settings={settings} />
    </div>
  );
}
