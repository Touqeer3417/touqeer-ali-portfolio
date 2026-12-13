import { Container } from "@/components/ui/Container";
import { SectionHeading, type HeadingTag } from "@/components/ui/SectionHeading";
import { FadeIn } from "@/components/animation/FadeIn";
import { ProjectShowcase } from "@/components/projects/ProjectShowcase";
import { projects } from "@/data/projects";

export function Projects({ headingAs }: { headingAs?: HeadingTag }) {
  return (
    <section
      id="work"
      className="section-space border-t border-[var(--line)]"
    >
      <Container>
        <FadeIn>
          <div className="mb-[2.7rem] flex flex-col gap-[1.8rem] lg:mb-[3.6rem] lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              as={headingAs}
              eyebrow="Selected work"
              title="Projects built as case studies, not logo collections."
              description="Each project explains the problem, engineering decisions, architecture and outcome — because the proof is in how the system works."
            />

            <div className="max-w-[19rem] font-mono text-[0.6875rem] uppercase leading-[1.7] tracking-[0.15em] text-[var(--body-copy)]">
              03 featured builds · RAG · agents · automation · full-stack
            </div>
          </div>
        </FadeIn>

        <ProjectShowcase
          projects={projects.filter((project) => project.featured)}
        />
      </Container>
    </section>
  );
}