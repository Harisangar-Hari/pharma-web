import { cookies } from "next/headers";
import {
  DICTIONARIES,
  normalizeLocale,
  type Dict,
  type Locale,
} from "@/lib/i18n";

export const LOCALE_COOKIE = "locale";

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

export async function getLocaleDict(): Promise<{
  locale: Locale;
  dict: Dict;
  t: (key: string, fallback: string) => string;
}> {
  const locale = await getLocale();
  const dict = DICTIONARIES[locale];
  return {
    locale,
    dict,
    t: (key, fallback) => dict[key] ?? fallback,
  };
}
