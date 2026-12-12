export const siteConfig = {
  name: "Touqeer Ali",
  shortName: "TA",
  role: "AI Engineer & Full-Stack Developer",
  headline: "I build AI agents, RAG systems & intelligent web experiences.",
  description:
    "Portfolio of Touqeer Ali — AI Engineering, RAG, Agentic AI, AI Agents, FastAPI, LangChain, LangGraph and full-stack development.",
  location: "Pakistan",
  availability: "Available for AI/RAG  projects ",
  email: "touqeerali3417@gmail.com",
  github: "https://github.com/Touqeer3417",
  linkedin: "https://www.linkedin.com/in/touqeer-ali-web-developer/",
  resume: "/resume/touqeer-ali-resume.pdf",
} as const;

const PRODUCTION_SITE_URL = "https://touqeerali.dev";
const DEVELOPMENT_SITE_URL = "http://localhost:3000";

/**
 * The canonical public origin, without a trailing slash. Used for metadata,
 * canonical URLs, social previews, robots.txt and the sitemap so they can never
 * disagree.
 *
 * Set NEXT_PUBLIC_SITE_URL in each deployment. If it is missing (or not a valid
 * absolute URL) production falls back to the real domain and development to
 * localhost, so a placeholder origin such as example.com can never be published.
 */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the default below.
    }
  }
  return process.env.NODE_ENV === "production"
    ? PRODUCTION_SITE_URL
    : DEVELOPMENT_SITE_URL;
}
