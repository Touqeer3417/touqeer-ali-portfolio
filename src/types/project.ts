export type ProjectLink = {
  label: string;
  href: string;
  type: "github" | "live";
};

export type ProjectScreenshot = {
  src: string;
  alt: string;
  label: string;
};

/**
 * Optional, project-specific case-study content. Anything omitted falls back
 * to generic copy derived from the core Project fields, so the project page
 * template contains no per-project logic.
 */
export type ProjectCaseStudy = {
  eyebrow?: string;
  heroDescription?: string;
  /** True when the project has a live deployment (shows the status badges). */
  deployed?: boolean;
  whyHeading?: string;
  challengeHeading?: string;
  solutionHeading?: string;
  architectureHeading?: string;
  architectureIntro?: string;
  /** Short explanation per architecture step, keyed by the exact step text. */
  architectureDetails?: Record<string, string>;
  highlightsIntro?: string;
  /** Short explanation per highlight, keyed by the exact highlight text. */
  highlightDetails?: Record<string, string>;
  techHeading?: string;
  techGroups?: { title: string; items: string[] }[];
  outcomeHeading?: string;
  outcomePoints?: string[];
  capabilities?: { title: string; text: string }[];
  screenshots?: ProjectScreenshot[];
  liveCardSubtitle?: string;
  ctaHeading?: string;
  ctaText?: string;
};

export type Project = {
  slug: string;
  index: string;
  title: string;
  eyebrow: string;
  summary: string;
  description: string;
  year: string;
  featured: boolean;
  image: string;
  stack: string[];
  links: ProjectLink[];
  problem: string;
  solution: string;
  outcome: string;
  architecture: string[];
  highlights: string[];
  metrics: { label: string; value: string }[];
  caseStudy?: ProjectCaseStudy;
};
