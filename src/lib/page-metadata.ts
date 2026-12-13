import type { Metadata } from "next";

import { siteConfig } from "@/lib/site";

/**
 * Metadata for a top-level page. Next.js replaces nested objects such as
 * `openGraph` instead of merging them with the layout's, so each is complete,
 * including the site-wide share images from `src/app/*-image.tsx`.
 */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: `/${string}`;
}): Metadata {
  const socialTitle = `${title} — ${siteConfig.name}`;
  const image = {
    width: 1200,
    height: 630,
    alt: `${siteConfig.name} — ${siteConfig.role}`,
  };

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      title: socialTitle,
      description,
      url: path,
      siteName: siteConfig.name,
      images: [{ url: "/opengraph-image", ...image }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [{ url: "/twitter-image", ...image }],
    },
  };
}
