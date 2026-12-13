import type { Metadata } from "next";

import { StandalonePage } from "@/components/layout/StandalonePage";
import { About } from "@/components/sections/About";
import { Experience } from "@/components/sections/Experience";
import { Skills } from "@/components/sections/Skills";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/page-metadata";
import { getSiteUrl } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description:
    "About Touqeer Ali: an AI engineering focus on RAG, agentic systems and full-stack products, with the tech stack and learning journey behind it.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <StandalonePage>
        <About headingAs="h1" />
        <Skills />
        <Experience />
      </StandalonePage>
      <JsonLd
        data={breadcrumbJsonLd(getSiteUrl(), [
          { name: "About", path: "/about" },
        ])}
      />
    </>
  );
}
