import type { Metadata } from "next";
import type { ComponentType, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Check,
  Database,
  ExternalLink,
  FileSearch,
  Layers3,
  Search,
  Sparkles,
  Workflow,
} from "lucide-react";

import { GitHubIcon } from "@/components/icons/BrandIcons";
import { FadeIn } from "@/components/animation/FadeIn";
import { Container } from "@/components/ui/Container";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { JsonLd } from "@/components/seo/JsonLd";
import { projects, getProject } from "@/data/projects";
import { getSiteUrl } from "@/lib/site";
import { breadcrumbJsonLd } from "@/lib/structured-data";

/* =========================================================
   STATIC PARAMS
========================================================= */

export function generateStaticParams() {
  return projects.map((project) => ({
    slug: project.slug,
  }));
}

/* =========================================================
   METADATA
========================================================= */

export async function generateMetadata({
  params,
}: {
  params: Promise<{
    slug: string;
  }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);

  if (!project) {
    return {};
  }

  // The social preview image comes from this route's opengraph-image.tsx
  // (the project SVGs are not accepted as previews by most platforms).
  return {
    title: project.title,
    description: project.summary,
    alternates: {
      canonical: `/projects/${project.slug}`,
    },
    openGraph: {
      type: "article",
      title: project.title,
      description: project.summary,
      url: `/projects/${project.slug}`,
    },
  };
}

/* =========================================================
   PAGE
========================================================= */

export default async function ProjectPage({
  params,
}: {
  params: Promise<{
    slug: string;
  }>;
}) {
  const { slug } = await params;
  const project = getProject(slug);

  if (!project) {
    notFound();
  }

  // Project-specific copy, screenshots and tech groups live in
  // src/data/projects.ts (project.caseStudy); this template stays generic.
  const study = project.caseStudy;
  const screenshots = study?.screenshots ?? [];

  const githubLink = project.links.find(
    (link) => link.type === "github"
  );

  const projectLiveLink = project.links.find(
    (link) => link.type === "live"
  );

  const liveHref = projectLiveLink?.href;

  const eyebrow = study?.eyebrow ?? project.eyebrow;
  const heroDescription = study?.heroDescription ?? project.description;
  const whyHeading =
    study?.whyHeading ?? "The problem, and how it was solved.";
  const challengeHeading =
    study?.challengeHeading ?? "The problem worth solving.";
  const solutionHeading =
    study?.solutionHeading ?? "A focused path to the solution.";
  const architectureHeading =
    study?.architectureHeading ?? "How the system flows.";
  const architectureIntro =
    study?.architectureIntro ??
    "Each stage has one clear job, from the first request to the final response.";
  const highlightsIntro =
    study?.highlightsIntro ??
    "The engineering decisions behind the project, beyond the model call itself.";
  const techHeading = study?.techHeading ?? "The stack behind it.";
  const outcomeHeading = study?.outcomeHeading ?? "What the project delivered.";
  const liveCardSubtitle =
    study?.liveCardSubtitle ?? "Try the deployed application";
  const ctaHeading =
    study?.ctaHeading ?? "Have a product idea worth building?";
  const ctaText =
    study?.ctaText ??
    "I build practical AI applications with a focus on clear product value and reliable engineering.";

  const snapshotItems = [
    ...project.metrics.map((metric) => ({
      label: metric.label,
      value: metric.value,
    })),
    ...(study?.deployed
      ? [{ label: "Status", value: "Live · Deployed" }]
      : []),
  ];

  const techGroupIcons = [BrainCircuit, Database, Search, FileSearch];

  return (
    <article className="overflow-hidden pb-24 pt-28 sm:pt-32 lg:pt-36">
      {/* =====================================================
          BACK
      ====================================================== */}

      <Container>
        <FadeIn>
          <Link
            href="/projects"
            className="
              group mb-8 inline-flex items-center gap-2
              rounded-full border border-(--line)
              bg-(--panel) px-4 py-2
              text-xs font-medium text-(--body-copy)
              backdrop-blur-xl transition duration-300
              hover:border-(--line-strong)
              hover:text-(--foreground)
            "
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-1" />
            Back to projects
          </Link>
        </FadeIn>
      </Container>

      {/* =====================================================
          01 — HERO
      ====================================================== */}

      <section>
        <Container>
          <div
            className="
              relative overflow-hidden rounded-4xl
              border border-(--line) bg-(--panel)
              shadow-[0_28px_100px_rgba(0,0,0,0.08)]
            "
          >
            <div
              aria-hidden
              className="
                pointer-events-none absolute -right-24 -top-40
                h-96 w-96 rounded-full
                bg-(--accent-soft) blur-3xl
              "
            />

            <div
              aria-hidden
              className="
                pointer-events-none absolute -bottom-48 -left-24
                h-80 w-80 rounded-full
                bg-(--accent-soft) opacity-50 blur-3xl
              "
            />

            <div className="relative z-10 p-7 sm:p-10 lg:p-14">
              <div className="grid gap-12 lg:grid-cols-[1.14fr_0.86fr] lg:items-end">
                <FadeIn>
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className="
                          font-mono text-[0.75rem] uppercase
                          tracking-[0.2em] text-(--accent)
                        "
                      >
                        {eyebrow}
                      </span>

                      <span className="h-1 w-1 rounded-full bg-(--muted)" />

                      <span
                        className="
                          font-mono text-[0.75rem] uppercase
                          tracking-[0.18em] text-(--body-copy)
                        "
                      >
                        {project.year}
                      </span>
                    </div>

                    <h1
                      className="
                        mt-7 max-w-4xl
                        text-5xl font-semibold leading-[0.95]
                        tracking-[-0.055em]
                        text-(--foreground)
                        sm:text-6xl lg:text-[5.25rem]
                      "
                    >
                      {project.title}
                    </h1>

                    <p
                      className="
                        mt-7 max-w-3xl text-base
                        leading-8 text-(--body-copy)
                        sm:text-lg
                      "
                    >
                      {project.summary}
                    </p>
                  </div>
                </FadeIn>

                <FadeIn
                  delay={0.08}
                  className="lg:border-l lg:border-(--line) lg:pl-10"
                >
                  <p
                    className="
                      text-sm leading-7 text-(--body-copy)
                      sm:text-base
                    "
                  >
                    {heroDescription}
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    {liveHref && (
                      <ButtonLink
                        href={liveHref}
                        external
                        variant="primary"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Explore Live Application
                      </ButtonLink>
                    )}

                    {githubLink && (
                      <ButtonLink
                        href={githubLink.href}
                        external
                        variant="ghost"
                      >
                        <GitHubIcon className="h-4 w-4" />
                        View GitHub
                      </ButtonLink>
                    )}
                  </div>

                  {study?.deployed && (
                    <div
                      className="
                        mt-6 inline-flex items-center gap-2
                        rounded-full border border-(--line)
                        bg-(--surface) px-3 py-2
                        font-mono text-[0.6875rem] uppercase
                        tracking-[0.14em] text-(--body-copy)
                      "
                    >
                      <span
                        className="
                          h-2 w-2 rounded-full bg-(--accent)
                          shadow-[0_0_16px_var(--accent)]
                        "
                      />
                      Deployed application
                    </div>
                  )}
                </FadeIn>
              </div>

              <FadeIn
                delay={0.12}
                className="mt-10 flex flex-wrap gap-2"
              >
                {project.stack.map((technology) => (
                  <Badge key={technology}>
                    {technology}
                  </Badge>
                ))}
              </FadeIn>
            </div>
          </div>
        </Container>
      </section>

      {/* =====================================================
          02 — PROJECT SNAPSHOT
      ====================================================== */}

      <section className="mt-6">
        <Container>
          <FadeIn>
            <div
              className="
                grid gap-px overflow-hidden rounded-3xl
                border border-(--line) bg-(--line)
                sm:grid-cols-2 lg:grid-cols-4
              "
            >
              {snapshotItems.slice(0, 4).map((item) => (
                <div
                  key={`${item.label}-${item.value}`}
                  className="bg-(--background) p-6 sm:p-7"
                >
                  <div
                    className="
                      font-mono text-[0.6875rem] uppercase
                      tracking-[0.18em] text-(--body-copy)
                    "
                  >
                    {item.label}
                  </div>

                  <div
                    className="
                      mt-3 text-xl font-semibold
                      tracking-[-0.035em]
                      text-(--foreground)
                    "
                  >
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </FadeIn>
        </Container>
      </section>

      {/* =====================================================
          03 + 04 — CHALLENGE / SOLUTION
      ====================================================== */}

      <section className="mt-24">
        <Container>
          <FadeIn className="max-w-3xl">
            <SectionEyebrow>
              Why this project exists
            </SectionEyebrow>

            <h2
              className="
                mt-4 whitespace-pre-line text-4xl font-semibold
                tracking-[-0.045em] text-(--foreground)
                sm:text-5xl
              "
            >
              {whyHeading}
            </h2>
          </FadeIn>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            <StoryCard
              number="01"
              eyebrow="The challenge"
              title={challengeHeading}
              text={project.problem}
              icon={Search}
            />

            <StoryCard
              number="02"
              eyebrow="The solution"
              title={solutionHeading}
              text={project.solution}
              icon={BrainCircuit}
              delay={0.08}
            />
          </div>
        </Container>
      </section>

      {/* =====================================================
          05 — PRODUCT SCREENSHOTS
      ====================================================== */}

      {screenshots.length > 0 && (
        <section className="mt-24">
          <Container>
            <FadeIn
              className="
                grid gap-8
                lg:grid-cols-[0.8fr_1.2fr]
                lg:items-end
              "
            >
              <div>
                <SectionEyebrow>
                  Working product
                </SectionEyebrow>

                <h2
                  className="
                    mt-4 max-w-xl text-4xl
                    font-semibold leading-none
                    tracking-[-0.045em]
                    text-(--foreground)
                    sm:text-5xl
                  "
                >
                  From RAG pipeline
                  <br />
                  to usable product.
                </h2>
              </div>

              <p
                className="
                  max-w-2xl text-sm leading-7
                  text-(--body-copy)
                  sm:text-base lg:ml-auto
                "
              >
                Real screenshots from the deployed application.
                Each view is shown full-width so the interface,
                queries, and generated responses remain readable.
              </p>
            </FadeIn>

            <div className="mt-10 space-y-7">
              {screenshots.map((screenshot, index) => (
                <FadeIn key={screenshot.src} delay={0.06 * index}>
                  <ScreenshotCard
                    src={screenshot.src}
                    alt={screenshot.alt}
                    index={String(index + 1).padStart(2, "0")}
                    label={screenshot.label}
                    priority={index === 0}
                  />
                </FadeIn>
              ))}
            </div>

            {liveHref && (
              <FadeIn delay={0.12}>
                <div
                  className="
                    mt-6 flex flex-col gap-4
                    rounded-2xl border border-(--line)
                    bg-(--panel) p-5
                    sm:flex-row sm:items-center
                    sm:justify-between
                  "
                >
                  <div>
                    <div
                      className="
                        text-sm font-medium
                        text-(--foreground)
                      "
                    >
                      See the complete workflow live
                    </div>

                    <p className="mt-1 text-sm text-(--body-copy)">
                      Open the deployed app and test the
                      document-search experience yourself.
                    </p>
                  </div>

                  <a
                    href={liveHref}
                    target="_blank"
                    rel="noreferrer"
                    className="
                      group inline-flex shrink-0 items-center
                      gap-2 text-sm font-medium text-(--accent)
                    "
                  >
                    Launch live demo
                    <ArrowUpRight
                      className="
                        h-4 w-4 transition-transform
                        group-hover:-translate-y-0.5
                        group-hover:translate-x-0.5
                      "
                    />
                  </a>
                </div>
              </FadeIn>
            )}
          </Container>
        </section>
      )}

      {screenshots.length === 0 && (
        <section className="mt-24">
          <Container>
            <FadeIn
              className="
                relative aspect-16/8.5 overflow-hidden
                rounded-4xl border border-(--line)
                bg-(--panel)
              "
            >
              <Image
                src={project.image}
                alt={`${project.title} case study visual`}
                fill
                priority
                className="object-cover"
                sizes="100vw"
              />
            </FadeIn>
          </Container>
        </section>
      )}

      {/* =====================================================
          06 — ARCHITECTURE
      ====================================================== */}

      <section className="mt-24">
        <Container>
          <FadeIn
            className="
              grid gap-8
              lg:grid-cols-[0.72fr_1.28fr]
              lg:items-start
            "
          >
            <div className="lg:sticky lg:top-32">
              <SectionEyebrow icon={Workflow}>
                How it works
              </SectionEyebrow>

              <h2
                className="
                  mt-5 max-w-md text-4xl
                  font-semibold leading-none
                  tracking-[-0.045em]
                  text-(--foreground)
                  sm:text-5xl
                "
              >
                {architectureHeading}
              </h2>

              <p
                className="
                  mt-5 max-w-md text-sm leading-7
                  text-(--body-copy) sm:text-base
                "
              >
                {architectureIntro}
              </p>
            </div>

            <div
              className="
                rounded-4xl border border-(--line)
                bg-(--panel) p-4 sm:p-6
              "
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {project.architecture.map((step, index) => (
                  <ArchitectureStep
                    key={`${step}-${index}`}
                    number={String(index + 1).padStart(2, "0")}
                    title={step}
                    description={study?.architectureDetails?.[step]}
                  />
                ))}
              </div>
            </div>
          </FadeIn>
        </Container>
      </section>

      {/* =====================================================
          07 — ENGINEERING HIGHLIGHTS
      ====================================================== */}

      <section className="mt-24">
        <Container>
          <FadeIn
            className="
              grid gap-8
              lg:grid-cols-[0.78fr_1.22fr]
              lg:items-end
            "
          >
            <div>
              <SectionEyebrow icon={Sparkles}>
                Engineering highlights
              </SectionEyebrow>

              <h2
                className="
                  mt-4 max-w-xl text-4xl
                  font-semibold leading-none
                  tracking-[-0.045em]
                  text-(--foreground)
                  sm:text-5xl
                "
              >
                More than an
                <br />
                LLM text box.
              </h2>
            </div>

            <p
              className="
                max-w-2xl text-sm leading-7
                text-(--body-copy)
                sm:text-base lg:ml-auto
              "
            >
              {highlightsIntro}
            </p>
          </FadeIn>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {project.highlights.map((highlight, index) => (
              <FadeIn
                key={highlight}
                delay={0.05 * index}
                className="
                  group rounded-3xl border border-(--line)
                  bg-(--panel) p-6 transition duration-300
                  hover:-translate-y-1
                  hover:border-(--line-strong)
                "
              >
                <div className="flex items-start gap-4">
                  <span
                    className="
                      grid h-9 w-9 shrink-0 place-items-center
                      rounded-full border border-(--line)
                      bg-(--surface) font-mono text-[0.6875rem]
                      text-(--accent)
                    "
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div>
                    <h3
                      className="
                        text-base font-semibold
                        tracking-[-0.02em]
                        text-(--foreground)
                      "
                    >
                      {highlight}
                    </h3>

                    {study?.highlightDetails?.[highlight] && (
                      <p
                        className="
                          mt-3 text-sm leading-6
                          text-(--body-copy)
                        "
                      >
                        {study.highlightDetails[highlight]}
                      </p>
                    )}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>
        </Container>
      </section>

      {/* =====================================================
          08 — TECHNOLOGY
      ====================================================== */}

      <section className="mt-24">
        <Container>
          <FadeIn>
            <SectionEyebrow icon={Layers3}>
              Technology
            </SectionEyebrow>

            <h2
              className="
                mt-4 max-w-2xl text-4xl
                font-semibold tracking-[-0.045em]
                text-(--foreground) sm:text-5xl
              "
            >
              {techHeading}
            </h2>
          </FadeIn>

          {study?.techGroups ? (
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {study.techGroups.map((group, index) => (
                <TechGroup
                  key={group.title}
                  title={group.title}
                  items={group.items}
                  icon={techGroupIcons[index % techGroupIcons.length]}
                  delay={0.05 * index}
                />
              ))}
            </div>
          ) : (
            <FadeIn className="mt-10 rounded-3xl border border-(--line) bg-(--panel) p-7">
              <div className="flex flex-wrap gap-2">
                {project.stack.map((technology) => (
                  <Badge key={technology}>
                    {technology}
                  </Badge>
                ))}
              </div>
            </FadeIn>
          )}
        </Container>
      </section>

      {/* =====================================================
          09 — OUTCOME
      ====================================================== */}

      <section className="mt-24">
        <Container>
          <FadeIn
            className="
              relative overflow-hidden rounded-4xl
              border border-(--line) bg-(--panel)
              p-7 sm:p-10 lg:p-12
            "
          >
            <div
              aria-hidden
              className="
                pointer-events-none absolute -right-20 -top-24
                h-72 w-72 rounded-full
                bg-(--accent-soft) opacity-60 blur-3xl
              "
            />

            <div
              className="
                relative z-10 grid gap-10
                lg:grid-cols-[0.85fr_1.15fr]
                lg:items-start
              "
            >
              <div>
                <SectionEyebrow icon={Check}>
                  Outcome
                </SectionEyebrow>

                <h2
                  className="
                    mt-4 max-w-lg text-4xl
                    font-semibold leading-none
                    tracking-[-0.045em]
                    text-(--foreground)
                    sm:text-5xl
                  "
                >
                  {outcomeHeading}
                </h2>
              </div>

              <div>
                <p
                  className="
                    max-w-2xl text-base leading-8
                    text-(--body-copy)
                  "
                >
                  {project.outcome}
                </p>

                {study?.outcomePoints && (
                  <div className="mt-7 grid gap-3 sm:grid-cols-3">
                    {study.outcomePoints.map((point, index) => (
                      <OutcomePoint
                        key={point}
                        number={String(index + 1).padStart(2, "0")}
                        text={point}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </FadeIn>
        </Container>
      </section>

      {/* =====================================================
          10 — WHAT THIS DEMONSTRATES
      ====================================================== */}

      {study?.capabilities && (
        <section className="mt-24">
          <Container>
            <FadeIn className="max-w-3xl">
              <SectionEyebrow>
                What this demonstrates
              </SectionEyebrow>

              <h2
                className="
                  mt-4 text-4xl font-semibold
                  tracking-[-0.045em]
                  text-(--foreground)
                  sm:text-5xl
                "
              >
                Designing the system
                <br />
                around the model.
              </h2>

              <p
                className="
                  mt-5 max-w-2xl text-sm leading-7
                  text-(--body-copy) sm:text-base
                "
              >
                The project moves beyond a basic chatbot by
                treating retrieval, context quality and
                product delivery as part of the same
                engineering problem.
              </p>
            </FadeIn>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {study.capabilities.map((capability, index) => (
                <FadeIn
                  key={capability.title}
                  delay={0.05 * index}
                  className="
                    rounded-3xl border border-(--line)
                    bg-(--panel) p-6
                  "
                >
                  <div
                    className="
                      font-mono text-[0.6875rem] uppercase
                      tracking-[0.18em] text-(--accent)
                    "
                  >
                    {String(index + 1).padStart(2, "0")}
                  </div>

                  <h3
                    className="
                      mt-5 text-lg font-semibold
                      tracking-[-0.025em]
                      text-(--foreground)
                    "
                  >
                    {capability.title}
                  </h3>

                  <p
                    className="
                      mt-3 text-sm leading-6
                      text-(--body-copy)
                    "
                  >
                    {capability.text}
                  </p>
                </FadeIn>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* =====================================================
          PROJECT LINKS
      ====================================================== */}

      {(liveHref || githubLink) && (
        <section className="mt-16">
          <Container>
            <div className="grid gap-3 sm:grid-cols-2">
              {liveHref && (
                <ProjectLinkCard
                  href={liveHref}
                  title="Explore live application"
                  subtitle={liveCardSubtitle}
                  icon={ExternalLink}
                />
              )}

              {githubLink && (
                <a
                  href={githubLink.href}
                  target="_blank"
                  rel="noreferrer"
                  className="
                    group flex items-center justify-between
                    rounded-2xl border border-(--line)
                    bg-(--panel) p-5 transition duration-300
                    hover:border-(--line-strong)
                  "
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="
                        grid h-11 w-11 place-items-center
                        rounded-xl border border-(--line)
                        bg-(--surface)
                      "
                    >
                      <GitHubIcon className="h-4 w-4 text-(--foreground)" />
                    </div>

                    <div>
                      <div
                        className="
                          text-sm font-medium
                          text-(--foreground)
                        "
                      >
                        View source code
                      </div>

                      <div className="mt-1 text-xs text-(--body-copy)">
                        Inspect the project implementation
                      </div>
                    </div>
                  </div>

                  <ArrowUpRight
                    className="
                      h-4 w-4 text-(--accent)
                      transition-transform
                      group-hover:-translate-y-0.5
                      group-hover:translate-x-0.5
                    "
                  />
                </a>
              )}
            </div>
          </Container>
        </section>
      )}

      {/* =====================================================
          11 — CTA
      ====================================================== */}

      <section className="mt-24">
        <Container>
          <FadeIn
            className="
              relative overflow-hidden rounded-4xl
              border border-(--line) bg-(--panel)
              p-8 sm:p-12 lg:p-14
            "
          >
            <div
              aria-hidden
              className="
                pointer-events-none absolute -right-20 -top-28
                h-80 w-80 rounded-full
                bg-(--accent-soft) blur-3xl
              "
            />

            <div
              className="
                relative z-10 grid gap-10
                lg:grid-cols-[1fr_auto]
                lg:items-end
              "
            >
              <div className="max-w-3xl">
                <SectionEyebrow>
                  Work together
                </SectionEyebrow>

                <h2
                  className="
                    mt-4 text-4xl font-semibold
                    leading-none tracking-[-0.045em]
                    text-(--foreground)
                    sm:text-5xl
                  "
                >
                  {ctaHeading}
                </h2>

                <p
                  className="
                    mt-5 max-w-2xl text-base
                    leading-7 text-(--body-copy)
                  "
                >
                  {ctaText}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/contact">
                  Start a conversation
                </ButtonLink>

                {liveHref && (
                  <ButtonLink
                    href={liveHref}
                    external
                    variant="ghost"
                  >
                    View Live Demo
                    <ArrowUpRight className="h-4 w-4" />
                  </ButtonLink>
                )}
              </div>
            </div>
          </FadeIn>
        </Container>
      </section>

      <JsonLd
        data={breadcrumbJsonLd(getSiteUrl(), [
          { name: "Projects", path: "/projects" },
          { name: project.title, path: `/projects/${project.slug}` },
        ])}
      />
    </article>
  );
}

/* =========================================================
   COMPONENTS
========================================================= */

function SectionEyebrow({
  children,
  icon: Icon,
}: {
  children: ReactNode;
  icon?: ComponentType<{
    className?: string;
  }>;
}) {
  return (
    <div
      className="
        inline-flex items-center gap-2
        font-mono text-[0.75rem] uppercase
        tracking-[0.18em] text-(--accent)
      "
    >
      {Icon && <Icon className="h-4 w-4" />}
      {children}
    </div>
  );
}

function StoryCard({
  number,
  eyebrow,
  title,
  text,
  icon: Icon,
  delay = 0,
}: {
  number: string;
  eyebrow: string;
  title: string;
  text: string;
  icon: ComponentType<{
    className?: string;
  }>;
  delay?: number;
}) {
  return (
    <FadeIn
      delay={delay}
      className="
        group relative overflow-hidden rounded-3xl
        border border-(--line) bg-(--panel) p-7
        transition duration-300
        hover:-translate-y-1
        hover:border-(--line-strong)
      "
    >
      <div
        aria-hidden
        className="
          absolute -right-16 -top-16 h-40 w-40
          rounded-full bg-(--accent-soft)
          opacity-0 blur-3xl transition duration-500
          group-hover:opacity-100
        "
      />

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-4">
          <div
            className="
              grid h-11 w-11 place-items-center
              rounded-2xl border border-(--line)
              bg-(--surface)
            "
          >
            <Icon className="h-4 w-4 text-(--accent)" />
          </div>

          <span className="font-mono text-[0.75rem] text-(--body-copy)">
            {number}
          </span>
        </div>

        <div
          className="
            mt-8 font-mono text-[0.6875rem] uppercase
            tracking-[0.18em] text-(--accent)
          "
        >
          {eyebrow}
        </div>

        <h3
          className="
            mt-3 max-w-xl text-2xl font-semibold
            leading-tight tracking-[-0.035em]
            text-(--foreground)
          "
        >
          {title}
        </h3>

        <p
          className="
            mt-4 max-w-xl text-sm leading-7
            text-(--body-copy) sm:text-[0.9375rem]
          "
        >
          {text}
        </p>
      </div>
    </FadeIn>
  );
}

function ScreenshotCard({
  src,
  alt,
  index,
  label,
  priority = false,
}: {
  src: string;
  alt: string;
  index: string;
  label: string;
  priority?: boolean;
}) {
  return (
    <figure>
      <div
        className="
          group relative aspect-video w-full overflow-hidden
          rounded-3xl border border-(--line)
          bg-(--panel)
          shadow-[0_22px_70px_rgba(0,0,0,0.08)]
        "
      >
        <Image
          src={src}
          alt={alt}
          fill
          priority={priority}
          className="
            object-contain object-center
            transition duration-700
            group-hover:scale-[1.006]
          "
          sizes="(max-width: 1024px) 100vw, 1200px"
        />
      </div>

      <figcaption
        className="
          mt-3 flex items-center justify-between
          gap-4 px-1
        "
      >
        <span
          className="
            text-sm font-medium text-(--foreground)
          "
        >
          {label}
        </span>

        <span
          className="
            font-mono text-[0.6875rem] uppercase
            tracking-[0.18em] text-(--body-copy)
          "
        >
          {index}
        </span>
      </figcaption>
    </figure>
  );
}

function ArchitectureStep({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description?: string;
}) {
  return (
    <div
      className="
        group relative rounded-2xl border border-(--line)
        bg-(--surface) p-5 transition duration-300
        hover:border-(--line-strong)
      "
    >
      <div className="flex items-center justify-between gap-4">
        <span
          className="
            grid h-9 w-9 place-items-center rounded-full
            border border-(--line) bg-(--background)
            font-mono text-[0.6875rem] text-(--accent)
          "
        >
          {number}
        </span>

        <ArrowRight
          className="
            h-4 w-4 text-(--body-copy)
            transition-transform group-hover:translate-x-1
          "
        />
      </div>

      <h3
        className="
          mt-5 text-base font-semibold
          tracking-[-0.025em] text-(--foreground)
        "
      >
        {title}
      </h3>

      {description && (
        <p className="mt-2 text-sm leading-6 text-(--body-copy)">
          {description}
        </p>
      )}
    </div>
  );
}

function TechGroup({
  title,
  items,
  icon: Icon,
  delay = 0,
}: {
  title: string;
  items: string[];
  icon: ComponentType<{
    className?: string;
  }>;
  delay?: number;
}) {
  return (
    <FadeIn
      delay={delay}
      className="
        rounded-3xl border border-(--line)
        bg-(--panel) p-6
      "
    >
      <div
        className="
          grid h-11 w-11 place-items-center
          rounded-2xl border border-(--line)
          bg-(--surface)
        "
      >
        <Icon className="h-4 w-4 text-(--accent)" />
      </div>

      <div
        className="
          mt-6 font-mono text-[0.6875rem] uppercase
          tracking-[0.18em] text-(--body-copy)
        "
      >
        {title}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {items.map((item) => (
          <Badge key={item}>{item}</Badge>
        ))}
      </div>
    </FadeIn>
  );
}

function OutcomePoint({
  number,
  text,
}: {
  number: string;
  text: string;
}) {
  return (
    <div
      className="
        rounded-2xl border border-(--line)
        bg-(--surface) p-4
      "
    >
      <div className="font-mono text-[0.6875rem] text-(--accent)">
        {number}
      </div>

      <p
        className="
          mt-3 text-sm leading-6
          text-(--foreground)
        "
      >
        {text}
      </p>
    </div>
  );
}

function ProjectLinkCard({
  href,
  title,
  subtitle,
  icon: Icon,
}: {
  href: string;
  title: string;
  subtitle: string;
  icon: ComponentType<{
    className?: string;
  }>;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="
        group flex items-center justify-between
        rounded-2xl border border-(--line)
        bg-(--panel) p-5 transition duration-300
        hover:border-(--line-strong)
      "
    >
      <div className="flex items-center gap-3">
        <div
          className="
            grid h-11 w-11 place-items-center
            rounded-xl border border-(--line)
            bg-(--surface)
          "
        >
          <Icon className="h-4 w-4 text-(--accent)" />
        </div>

        <div>
          <div
            className="
              text-sm font-medium
              text-(--foreground)
            "
          >
            {title}
          </div>

          <div className="mt-1 text-xs text-(--body-copy)">
            {subtitle}
          </div>
        </div>
      </div>

      <ArrowUpRight
        className="
          h-4 w-4 text-(--accent)
          transition-transform
          group-hover:-translate-y-0.5
          group-hover:translate-x-0.5
        "
      />
    </a>
  );
}
