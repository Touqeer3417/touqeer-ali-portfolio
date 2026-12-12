import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { getProject, projects } from "../src/data/projects.ts";

const publicFile = (webPath: string) =>
  fileURLToPath(new URL(`../public${webPath}`, import.meta.url));

describe("project catalogue", () => {
  it("has unique, URL-safe slugs and indexes", () => {
    const slugs = projects.map((project) => project.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const slug of slugs) assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);

    const indexes = projects.map((project) => project.index);
    assert.equal(new Set(indexes).size, indexes.length);
  });

  it("resolves every project through getProject", () => {
    for (const project of projects) {
      assert.equal(getProject(project.slug), project);
    }
    assert.equal(getProject("does-not-exist"), undefined);
  });

  it("has the required copy and an image that exists in /public", () => {
    for (const project of projects) {
      for (const field of [
        "title",
        "eyebrow",
        "summary",
        "description",
        "problem",
        "solution",
        "outcome",
      ] as const) {
        assert.ok(project[field].trim(), `${project.slug}: ${field} is empty`);
      }
      assert.ok(project.stack.length > 0, `${project.slug}: empty stack`);
      assert.ok(project.architecture.length > 0, `${project.slug}: no architecture`);
      assert.ok(project.highlights.length > 0, `${project.slug}: no highlights`);
      assert.ok(
        existsSync(publicFile(project.image)),
        `${project.slug}: missing image ${project.image}`,
      );
    }
  });

  it("only links to https URLs, with GitHub links on github.com", () => {
    for (const project of projects) {
      for (const link of project.links) {
        const url = new URL(link.href);
        assert.equal(url.protocol, "https:", `${project.slug}: ${link.href}`);
        if (link.type === "github") {
          assert.equal(url.hostname, "github.com", `${project.slug}: ${link.href}`);
        }
      }
    }
  });
});

describe("project case studies", () => {
  const studies = projects.flatMap((project) =>
    project.caseStudy ? [{ project, study: project.caseStudy }] : [],
  );

  it("exist for at least one project (guards the data-driven page)", () => {
    assert.ok(studies.length > 0);
  });

  it("only describe architecture steps and highlights that exist", () => {
    for (const { project, study } of studies) {
      for (const step of Object.keys(study.architectureDetails ?? {})) {
        assert.ok(
          project.architecture.includes(step),
          `${project.slug}: architectureDetails key "${step}" matches no architecture step`,
        );
      }
      for (const highlight of Object.keys(study.highlightDetails ?? {})) {
        assert.ok(
          project.highlights.includes(highlight),
          `${project.slug}: highlightDetails key "${highlight}" matches no highlight`,
        );
      }
    }
  });

  it("never lists a technology that the project stack does not contain", () => {
    for (const { project, study } of studies) {
      for (const group of study.techGroups ?? []) {
        for (const item of group.items) {
          assert.ok(
            project.stack.includes(item),
            `${project.slug}: techGroups lists "${item}" which is not in stack`,
          );
        }
      }
    }
  });

  it("only claims a live deployment when a live link exists", () => {
    for (const { project, study } of studies) {
      if (study.deployed) {
        assert.ok(
          project.links.some((link) => link.type === "live"),
          `${project.slug}: marked deployed without a live link`,
        );
      }
    }
  });

  it("points screenshots at files that exist", () => {
    for (const { project, study } of studies) {
      for (const shot of study.screenshots ?? []) {
        assert.ok(shot.alt.trim() && shot.label.trim());
        assert.ok(
          existsSync(publicFile(shot.src)),
          `${project.slug}: missing screenshot ${shot.src}`,
        );
      }
    }
  });
});
