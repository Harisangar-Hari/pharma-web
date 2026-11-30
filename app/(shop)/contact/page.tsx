import { Mail, Phone, MapPin, Clock } from "lucide-react";
import { ContactForm } from "@/components/shop/contact-form";
import { getLocaleDict } from "@/lib/i18n-server";

export const metadata = { title: "Contact Us" };

export default async function ContactPage() {
  const { t } = await getLocaleDict();

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold">{t("contact.title", "Contact us")}</h1>
      <p className="mt-2 text-[color:var(--color-muted)]">
        {t(
          "contact.sub",
          "Questions about an order, a product, or a prescription? We're here to help."
        )}
      </p>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 text-[color:var(--color-primary)]" />
            <div>
              <p className="text-sm font-medium">{t("contact.email", "Email")}</p>
              <p className="text-sm text-[color:var(--color-muted)]">
                support@pharmacare.lk
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-5 w-5 text-[color:var(--color-primary)]" />
            <div>
              <p className="text-sm font-medium">{t("contact.phone", "Phone")}</p>
              <p className="text-sm text-[color:var(--color-muted)]">
                +94 11 234 5678
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-[color:var(--color-primary)]" />
            <div>
              <p className="text-sm font-medium">
                {t("contact.address", "Address")}
              </p>
              <p className="text-sm text-[color:var(--color-muted)]">
                No. 123 Galle Road, Colombo 00300, Sri Lanka
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 text-[color:var(--color-primary)]" />
            <div>
              <p className="text-sm font-medium">{t("contact.hours", "Hours")}</p>
              <p className="text-sm text-[color:var(--color-muted)]">
                Mon–Sat 9:00 AM – 9:00 PM · Sun 10:00 AM – 6:00 PM
              </p>
            </div>
          </div>
        </div>

        <ContactForm />
      </div>
    </div>
  );
}
