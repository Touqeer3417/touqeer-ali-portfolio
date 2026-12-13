import type { Metadata } from "next";

import { StandalonePage } from "@/components/layout/StandalonePage";
import { Services } from "@/components/sections/Services";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/page-metadata";
import { getSiteUrl } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata({
  title: "Services",
  description:
    "AI engineering and web development services from Touqeer Ali, from AI prototypes to client-ready digital products.",
  path: "/services",
});

export default function ServicesPage() {
  return (
    <>
      <StandalonePage>
        <Services headingAs="h1" />
      </StandalonePage>
      <JsonLd
        data={breadcrumbJsonLd(getSiteUrl(), [
          { name: "Services", path: "/services" },
        ])}
      />
    </>
  );
}
