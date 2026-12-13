import type { Metadata } from "next";

import { StandalonePage } from "@/components/layout/StandalonePage";
import { Projects } from "@/components/sections/Projects";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageMetadata } from "@/lib/page-metadata";
import { getSiteUrl } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

export const metadata: Metadata = pageMetadata({
  title: "Projects",
  description:
    "Project case studies by Touqeer Ali in RAG, AI agents and full-stack development: the problem, engineering decisions, architecture and outcome.",
  path: "/projects",
});

export default function ProjectsPage() {
  return (
    <>
      <StandalonePage>
        <Projects headingAs="h1" />
      </StandalonePage>
      <JsonLd
        data={breadcrumbJsonLd(getSiteUrl(), [
          { name: "Projects", path: "/projects" },
        ])}
      />
    </>
  );
}
