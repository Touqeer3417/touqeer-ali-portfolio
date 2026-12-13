import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  breadcrumbJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from "../src/lib/structured-data.ts";

const SITE = "https://touqeerali.dev";

describe("structured data", () => {
  it("builds a numbered breadcrumb trail starting at the home page", () => {
    const { itemListElement } = breadcrumbJsonLd(SITE, [
      { name: "Projects", path: "/projects" },
      { name: "Corrective RAG", path: "/projects/corrective-rag" },
    ]);

    assert.deepEqual(
      itemListElement.map(({ position, name, item }) => [position, name, item]),
      [
        [1, "Home", SITE],
        [2, "Projects", `${SITE}/projects`],
        [3, "Corrective RAG", `${SITE}/projects/corrective-rag`],
      ],
    );
  });

  it("names the website", () => {
    const website = websiteJsonLd(SITE, "Touqeer Ali");

    assert.equal(website["@type"], "WebSite");
    assert.equal(website.name, "Touqeer Ali");
    assert.equal(website.url, SITE);
  });

  it("cannot close the script element early", () => {
    const serialized = serializeJsonLd({ name: "</script><b>" });

    assert.ok(!serialized.includes("<"));
    assert.deepEqual(JSON.parse(serialized), { name: "</script><b>" });
  });
});
