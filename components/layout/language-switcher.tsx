"use client";

import { useRouter } from "next/navigation";
import { LOCALE_LABELS, LOCALES, type Locale } from "@/lib/i18n";

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const router = useRouter();

  return (
    <label className="flex items-center gap-1">
      <span className="sr-only">Language</span>
      <select
        value={locale}
        onChange={(event) => {
          document.cookie = `locale=${event.target.value}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
        className="rounded border border-white/30 bg-transparent px-1 py-0.5 text-[11px] text-white [&>option]:text-black"
        aria-label="Language"
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {LOCALE_LABELS[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
