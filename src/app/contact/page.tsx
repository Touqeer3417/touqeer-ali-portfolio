import type { Metadata } from "next";

import { StandalonePage } from "@/components/layout/StandalonePage";
import { Contact } from "@/components/sections/Contact";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/page-metadata";
import { getSiteUrl } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description:
    "Contact Touqeer Ali about AI/RAG freelance projects, AI chatbot integrations, full-stack builds and opportunities.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <StandalonePage>
        <Contact headingAs="h1" />
      </StandalonePage>
      <JsonLd
        data={breadcrumbJsonLd(getSiteUrl(), [
          { name: "Contact", path: "/contact" },
        ])}
      />
    </>
  );
}
