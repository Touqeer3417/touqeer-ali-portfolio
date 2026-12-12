import { NextRequest } from "next/server";

import {
  getClientIp,
  parseChatRequest,
  readBodyCapped,
} from "@/lib/chat-request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const API = process.env.RAG_API_URL;
const SECRET = process.env.RAG_API_SECRET ?? "";

// Hard cap for the whole upstream exchange, including the streamed body.
const UPSTREAM_TIMEOUT_MS = 55_000;

// GET = wake-up ping (free-tier backends sleep). Called when the chat opens.
export async function GET() {
  if (API) {
    try {
      await fetch(`${API}/health`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
    } catch {}
  }
  return new Response("ok");
}

export async function POST(req: NextRequest) {
  if (!API) return new Response("server_not_configured", { status: 500 });

  // Reject oversized / malformed payloads here, before buffering or forwarding
  // them. FastAPI still validates authoritatively.
  const rawBody = await readBodyCapped(req);
  if (rawBody === null) {
    return new Response("payload_too_large", { status: 413 });
  }
  const parsed = parseChatRequest(rawBody);
  if (!parsed.ok) {
    return new Response(parsed.error, { status: parsed.status });
  }

  // Per-visitor rate limiting on the backend keys off this value, so it is taken
  // from the trusted proxy hop, never from a client-supplied header prefix.
  const ip = getClientIp(req.headers);

  // Abort the upstream request when EITHER the browser disconnects (Stop button,
  // tab closed, navigation) OR the timeout fires. Without req.signal the backend
  // would keep generating (and paying for) tokens nobody is reading.
  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)]);

  let upstream: Response;
  try {
    upstream = await fetch(`${API}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": SECRET,
        "x-client-ip": ip,
      },
      body: parsed.body,
      cache: "no-store",
      signal,
    });
  } catch {
    // Client already left: nobody is listening, just end quietly.
    if (req.signal.aborted) return new Response(null, { status: 499 });
    return new Response("upstream_unreachable", { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    // The backend marks "today's global capacity is used up" so the widget can
    // tell it apart from a per-visitor rate limit.
    const capacityReached =
      upstream.status === 429 && upstream.headers.get("x-chat-limit") === "capacity";

    // Release the upstream connection instead of leaving the body unread.
    await upstream.body?.cancel().catch(() => {});

    if (upstream.status === 429) {
      return new Response(capacityReached ? "capacity_reached" : "rate_limited", {
        status: 429,
        headers: capacityReached ? { "X-Chat-Limit": "capacity" } : undefined,
      });
    }
    return new Response("upstream_error", { status: 502 });
  }

  const headers: Record<string, string> = {
    "Content-Type": "text/plain; charset=utf-8",
    // no-transform + X-Accel-Buffering stop proxies/CDNs from buffering tokens.
    "Cache-Control": "no-store, no-transform",
    "X-Accel-Buffering": "no",
  };
  const requestId = upstream.headers.get("x-request-id");
  if (requestId) headers["X-Request-ID"] = requestId;

  // Pass the body through untouched: it stays a live stream, and cancelling the
  // client response cancels the upstream body (closing the connection to FastAPI).
  return new Response(upstream.body, { headers });
}
