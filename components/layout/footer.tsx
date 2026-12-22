import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { getLocaleDict } from "@/lib/i18n-server";

const COLUMNS = [
  {
    titleKey: "footer.shop",
    title: "Shop",
    links: [
      { label: "All Products", href: "/shop" },
      { label: "Baby Care", href: "/shop/baby-care" },
      { label: "Vitamins", href: "/shop/vitamins-supplements" },
      { label: "Health Devices", href: "/shop/health-devices" },
    ],
  },
  {
    titleKey: "footer.company",
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "FAQ", href: "/faq" },
    ],
  },
  {
    titleKey: "footer.policies",
    title: "Policies",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Return Policy", href: "/returns" },
    ],
  },
];

export async function Footer() {
  const year = new Date().getFullYear();
  const { t } = await getLocaleDict();

  return (
    <footer className="relative mt-auto overflow-hidden bg-[linear-gradient(150deg,#071e40_0%,#0b2b5c_45%,#04152e_100%)] text-white">
      <div className="metal-sheen pointer-events-none absolute inset-0" /><div className="metal-hairline pointer-events-none absolute inset-x-0 top-0" /><div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-blue-300/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:py-14">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 ring-1 ring-white/20">
                <BrandLogo size={36} className="h-9 w-9" />
              </span>
              <p className="text-xl font-extrabold tracking-tight text-white">
                Medi World Pharmacy
              </p>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-sky-50/70">
              {t(
                "footer.desc",
                "Genuine medicines, delivered fast. Licensed online pharmacy."
              )}
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-[11px] font-medium text-sky-100 ring-1 ring-white/10">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
              Licensed pharmacy · Verified products
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="mb-3 text-sm font-bold tracking-tight text-white">
                {t(col.titleKey, col.title)}
              </p>
              <ul className="space-y-2.5 text-sm text-sky-50/70">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="inline-block transition-all duration-200 hover:translate-x-1 hover:text-white"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-sky-100/65 md:flex-row">
          <p>
            © {year} Medi World Pharmacy. {t("footer.rights", "All rights reserved.")}
          </p>
          <p>
            {t(
              "footer.rxNote",
              "Prescription medicines require a valid prescription."
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
