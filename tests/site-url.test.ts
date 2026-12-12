import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { getSiteUrl } from "../src/lib/site.ts";

const env = process.env as Record<string, string | undefined>;
const original = {
  url: env.NEXT_PUBLIC_SITE_URL,
  nodeEnv: env.NODE_ENV,
};

function setEnv(url: string | undefined, nodeEnv: string) {
  if (url === undefined) delete env.NEXT_PUBLIC_SITE_URL;
  else env.NEXT_PUBLIC_SITE_URL = url;
  env.NODE_ENV = nodeEnv;
}

describe("getSiteUrl", () => {
  afterEach(() => {
    if (original.url === undefined) delete env.NEXT_PUBLIC_SITE_URL;
    else env.NEXT_PUBLIC_SITE_URL = original.url;
    if (original.nodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = original.nodeEnv;
  });

  it("uses NEXT_PUBLIC_SITE_URL and normalises it to an origin", () => {
    setEnv("https://example.org/some/path/", "production");
    assert.equal(getSiteUrl(), "https://example.org");
  });

  it("falls back to the real domain in production, never a placeholder", () => {
    setEnv(undefined, "production");
    assert.equal(getSiteUrl(), "https://touqeerali.dev");
    setEnv("   ", "production");
    assert.equal(getSiteUrl(), "https://touqeerali.dev");
  });

  it("ignores an invalid value instead of throwing", () => {
    setEnv("not a url", "production");
    assert.equal(getSiteUrl(), "https://touqeerali.dev");
  });

  it("falls back to localhost outside production", () => {
    setEnv(undefined, "development");
    assert.equal(getSiteUrl(), "http://localhost:3000");
  });
});
