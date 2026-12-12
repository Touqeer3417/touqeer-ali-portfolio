import { isIP } from "node:net";

/**
 * Request validation and client identification for the /api/chat proxy.
 * Kept free of Next.js types so it can be exercised in isolation.
 *
 * The limits mirror the FastAPI contract (backend/app/main.py): 1-12 messages,
 * visitor messages up to 500 characters, assistant history up to 5,000, and the
 * last message must come from the visitor. FastAPI stays the authority; this
 * layer only rejects clearly bad input before it is buffered and forwarded.
 */

export const MAX_BODY_BYTES = 32 * 1024;
const MAX_MESSAGES = 12;
const MAX_USER_CHARS = 500;
const MAX_ASSISTANT_CHARS = 5000;

type ChatRole = "user" | "assistant";
type ChatMessage = { role: ChatRole; content: string };

export type ParsedChatRequest =
  | { ok: true; body: string }
  | { ok: false; status: 400 | 413; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Character count by Unicode code point, matching Python's len(). */
function charCount(text: string): number {
  return Array.from(text).length;
}

/**
 * Validate the browser payload and return a normalised JSON body that contains
 * only `role` and `content` for each message (unknown fields are dropped).
 */
export function parseChatRequest(raw: string): ParsedChatRequest {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, error: "invalid_json" };
  }

  if (!isRecord(data) || !Array.isArray(data.messages)) {
    return { ok: false, status: 400, error: "invalid_request" };
  }
  if (data.messages.length < 1 || data.messages.length > MAX_MESSAGES) {
    return { ok: false, status: 400, error: "invalid_message_count" };
  }

  const messages: ChatMessage[] = [];
  for (const item of data.messages) {
    if (!isRecord(item)) {
      return { ok: false, status: 400, error: "invalid_message" };
    }
    const { role, content } = item;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") {
      return { ok: false, status: 400, error: "invalid_message" };
    }
    if (content.trim().length === 0) {
      return { ok: false, status: 400, error: "empty_message" };
    }
    const limit = role === "user" ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS;
    if (charCount(content) > limit) {
      return { ok: false, status: 400, error: "message_too_long" };
    }
    messages.push({ role, content });
  }

  if (messages[messages.length - 1].role !== "user") {
    return { ok: false, status: 400, error: "last_message_must_be_user" };
  }

  return { ok: true, body: JSON.stringify({ messages }) };
}

/**
 * Read a request body but stop (and report `null`) once it exceeds `maxBytes`,
 * so an oversized or endless body is never fully buffered in memory.
 */
export async function readBodyCapped(
  req: Request,
  maxBytes: number = MAX_BODY_BYTES,
): Promise<string | null> {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!req.body) return "";

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function cleanIp(candidate: string | undefined): string | null {
  if (!candidate) return null;
  let value = candidate.trim();
  // Some platforms append a port to IPv4 addresses ("203.0.113.7:51234").
  const v4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(value);
  if (v4WithPort) value = v4WithPort[1];
  return isIP(value) ? value : null;
}

/**
 * Best-effort client IP for per-visitor rate limiting.
 *
 * Each proxy in front of the app appends the address it saw to
 * `x-forwarded-for`, so entries on the LEFT are client-controlled and can be
 * forged. Only the entry added by the last *trusted* proxy is reliable, which is
 * counted from the right. `TRUSTED_PROXY_HOPS` is the number of trusted proxies
 * in front of this app (default 1: the hosting platform's edge). Platforms that
 * overwrite the header (e.g. Vercel) send a single value, which this also handles.
 *
 * Anything that is not a valid IP address maps to "unknown", so a visitor cannot
 * pick arbitrary strings as their rate-limit identity.
 */
export function getClientIp(headers: Headers): string {
  const parsedHops = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "1", 10);
  const hops = Number.isFinite(parsedHops) && parsedHops > 0 ? parsedHops : 1;

  const forwarded = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (forwarded.length > 0) {
    const index = Math.max(0, forwarded.length - hops);
    const fromForwarded = cleanIp(forwarded[index]);
    if (fromForwarded) return fromForwarded;
  }

  return cleanIp(headers.get("x-real-ip") ?? undefined) ?? "unknown";
}
