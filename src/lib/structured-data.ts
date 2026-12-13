/**
 * Schema.org objects rendered as JSON-LD. No imports, so they can be unit
 * tested without Next.js.
 */

export type Crumb = { name: string; path: `/${string}` };

/** The trail from the home page to the current page, with absolute URLs. */
export function breadcrumbJsonLd(siteUrl: string, crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "" }, ...crumbs].map(
      (crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: `${siteUrl}${crumb.path}`,
      }),
    ),
  };
}

/** Tells search engines what the site is called. Belongs on the home page. */
export function websiteJsonLd(siteUrl: string, name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url: siteUrl,
  };
}

/** "<" is escaped so the JSON can never close the script element. */
export function serializeJsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
