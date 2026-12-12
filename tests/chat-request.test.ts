import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  getClientIp,
  parseChatRequest,
  readBodyCapped,
} from "../src/lib/chat-request.ts";

const user = (content: string) => ({ role: "user", content });
const assistant = (content: string) => ({ role: "assistant", content });
const parse = (messages: unknown) =>
  parseChatRequest(JSON.stringify({ messages }));
const alternating = (count: number) =>
  Array.from({ length: count }, (_, i) =>
    i % 2 === 0 ? user("hi") : assistant("hello"),
  );

describe("parseChatRequest", () => {
  it("rejects non-JSON and non-object payloads", () => {
    assert.equal(parseChatRequest("not json").ok, false);
    assert.equal(parseChatRequest("[]").ok, false);
    assert.equal(parseChatRequest('{"messages":"x"}').ok, false);
  });

  it("enforces 1-12 messages", () => {
    assert.equal(parse([]).ok, false);
    assert.equal(parse(alternating(13)).ok, false);
    assert.equal(parse(alternating(11)).ok, true); // 12 would end on an assistant turn
    assert.equal(parse([user("hi")]).ok, true);
  });

  it("requires the last message to be from the visitor", () => {
    const result = parse([assistant("hello")]);
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.error, "last_message_must_be_user");
  });

  it("applies the same length limits as the backend", () => {
    assert.equal(parse([user("x".repeat(500))]).ok, true);
    assert.equal(parse([user("x".repeat(501))]).ok, false);
    assert.equal(parse([assistant("y".repeat(5000)), user("hi")]).ok, true);
    assert.equal(parse([assistant("y".repeat(5001)), user("hi")]).ok, false);
  });

  it("counts characters by code point like Python's len()", () => {
    // 500 emoji are 1,000 UTF-16 units but 500 characters: must be accepted.
    assert.equal(parse([user("😀".repeat(500))]).ok, true);
    assert.equal(parse([user("😀".repeat(501))]).ok, false);
  });

  it("rejects empty, non-string and unknown-role messages", () => {
    assert.equal(parse([user("   ")]).ok, false);
    assert.equal(parse([{ role: "user", content: 5 }]).ok, false);
    assert.equal(parse([{ role: "system", content: "hi" }]).ok, false);
    assert.equal(parse(["hi"]).ok, false);
  });

  it("forwards only role and content", () => {
    const result = parse([
      { role: "user", content: "hi", admin: true, extra: { a: 1 } },
    ]);
    assert.ok(result.ok);
    assert.equal(
      result.body,
      JSON.stringify({ messages: [{ role: "user", content: "hi" }] }),
    );
  });
});

describe("getClientIp", () => {
  const original = process.env.TRUSTED_PROXY_HOPS;
  afterEach(() => {
    if (original === undefined) delete process.env.TRUSTED_PROXY_HOPS;
    else process.env.TRUSTED_PROXY_HOPS = original;
  });

  const ip = (headers: Record<string, string>) =>
    getClientIp(new Headers(headers));

  it("uses a single forwarded address", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(ip({ "x-forwarded-for": "203.0.113.7" }), "203.0.113.7");
  });

  it("ignores client-forged prefix entries (rightmost trusted hop wins)", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(
      ip({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 198.51.100.9" }),
      "198.51.100.9",
    );
  });

  it("honours TRUSTED_PROXY_HOPS and falls back to 1 for bad values", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    assert.equal(
      ip({ "x-forwarded-for": "9.9.9.9, 198.51.100.9, 10.0.0.1" }),
      "198.51.100.9",
    );
    process.env.TRUSTED_PROXY_HOPS = "abc";
    assert.equal(
      ip({ "x-forwarded-for": "9.9.9.9, 198.51.100.9" }),
      "198.51.100.9",
    );
  });

  it("never lets an arbitrary string become the rate-limit identity", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(ip({ "x-forwarded-for": "random-key-123" }), "unknown");
    assert.equal(ip({}), "unknown");
  });

  it("accepts IPv6, strips IPv4 ports and falls back to x-real-ip", () => {
    delete process.env.TRUSTED_PROXY_HOPS;
    assert.equal(ip({ "x-forwarded-for": "2001:db8::1" }), "2001:db8::1");
    assert.equal(ip({ "x-forwarded-for": "203.0.113.7:51234" }), "203.0.113.7");
    assert.equal(ip({ "x-real-ip": "192.0.2.5" }), "192.0.2.5");
  });
});

describe("readBodyCapped", () => {
  const request = (body: string, headers: Record<string, string> = {}) =>
    new Request("http://localhost/api/chat", { method: "POST", body, headers });

  it("returns bodies within the limit", async () => {
    assert.equal(await readBodyCapped(request("hello"), 10), "hello");
  });

  it("returns null once the limit is exceeded", async () => {
    assert.equal(await readBodyCapped(request("x".repeat(11)), 10), null);
  });

  it("rejects early on a declared oversized content-length", async () => {
    assert.equal(
      await readBodyCapped(request("hi", { "content-length": "99999" }), 10),
      null,
    );
  });

  it("limits bytes, not characters", async () => {
    assert.equal(await readBodyCapped(request("😀😀😀"), 10), null); // 12 bytes
  });
});
