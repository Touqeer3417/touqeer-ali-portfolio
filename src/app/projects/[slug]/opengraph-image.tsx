import { projects, getProject } from "@/data/projects";
import { renderOgImage } from "@/lib/og-image";
import { siteConfig } from "@/lib/site";

export const alt = "Project case study";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getProject(slug);

  return renderOgImage({
    eyebrow: project?.eyebrow ?? "Case study",
    title: project?.title ?? siteConfig.name,
    description: project?.summary ?? siteConfig.headline,
    footer: `${siteConfig.name} · ${siteConfig.role}`,
  });
}
