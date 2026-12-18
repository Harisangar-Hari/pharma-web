const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function OrganizationJsonLd() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Medi World Pharmacy",
    url: SITE_URL,
    logo: `${SITE_URL}/og-image.png`,
    description:
      "Licensed online pharmacy delivering genuine medicines and health essentials.",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@mediworld.example",
      telephone: "+94-11-234-5678",
      areaServed: "IN",
      availableLanguage: ["English", "Hindi"],
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
      }}
    />
  );
}