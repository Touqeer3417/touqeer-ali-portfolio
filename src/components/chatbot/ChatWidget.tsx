"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, RotateCcw, Send, Square, X } from "lucide-react";

import { useReducedMotion } from "@/hooks/useReducedMotion";

// Markdown rendering (react-markdown + remark-gfm) is only needed once the chat
// has an answer to show, so it is split out of the initial bundle and warmed up
// when the panel opens.
const loadChatMarkdown = () => import("./ChatMarkdown");
const ChatMarkdown = lazy(loadChatMarkdown);

// `error` marks an assistant message that failed (network, rate limit, or a
// backend failure reported mid-stream). Such messages are never sent back to the
// backend as conversation history and offer a retry.
type Msg = {
  id: number;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
};

// The backend appends this control character as the last byte of a stream that
// failed after the HTTP 200 had already been sent (see STREAM_ERROR_MARKER in
// backend/app/rag.py). It is stripped before display.
const STREAM_ERROR_MARKER = "\u001e";

function splitStreamError(text: string): { text: string; failed: boolean } {
  const index = text.indexOf(STREAM_ERROR_MARKER);
  return index === -1
    ? { text, failed: false }
    : { text: text.slice(0, index), failed: true };
}

const GREETING: Msg = {
  id: 0,
  role: "assistant",
  content:
    "Hi! I'm Touqeer's AI assistant. Ask me about his projects, skills or services. English ya Roman Urdu, dono chalega.",
};

const SUGGESTIONS = [
  "What has Touqeer built?",
  "Can he build a RAG chatbot for my business?",
  "Touqeer ki skills kya hain?",
  "How can I contact him?",
];

const PANEL_ID = "portfolio-chat-panel";

// The backend cites sources as "[Source: file.md]" (used for grounding/evals).
// Hide them in the UI, including a half-streamed "[Sour" at the end of the text.
function cleanAnswer(text: string): string {
  return text
    .replace(/[ \t]*\[Source:[^\]]*\]/g, "")
    .replace(/[ \t]*\[(?:S(?:o(?:u(?:r(?:c(?:e(?::[^\]]*)?)?)?)?)?)?)?$/, "")
    .replace(/[ \t]+\n/g, "\n")
    .trimEnd();
}

// Plain-text version of an answer for the screen-reader announcement.
function toSpeech(text: string): string {
  return cleanAnswer(text)
    .replace(/[*_`#>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  // Text for the polite live region: the finished answer (or error), announced
  // once instead of re-announcing the growing text on every streamed token.
  const [announcement, setAnnouncement] = useState("");
  const reducedMotion = useReducedMotion();
  const warmed = useRef(false);
  const nextId = useRef(1);
  // Controller of the in-flight request; aborting it cancels the whole chain
  // (browser fetch -> Next route -> FastAPI -> OpenAI).
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // wake the (free-tier) backend as soon as the visitor opens the chat, and
  // fetch the Markdown renderer so the first answer does not wait for it
  useEffect(() => {
    if (open && !warmed.current) {
      warmed.current = true;
      fetch("/api/chat").catch(() => {});
      void loadChatMarkdown();
    }
  }, [open]);

  // Move focus into the panel when it opens: the input for keyboard/mouse users,
  // the panel itself on touch devices (so the on-screen keyboard does not cover
  // the conversation).
  useEffect(() => {
    if (!open) return;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    (finePointer ? inputRef.current : panelRef.current)?.focus({
      preventScroll: true,
    });
  }, [open]);

  // cancel any in-flight stream if the widget unmounts (e.g. route change)
  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open]);

  function closeChat() {
    setOpen(false);
    // Hand focus back to the control that opened the dialog.
    toggleRef.current?.focus();
  }

  function stop() {
    abortRef.current?.abort();
  }

  // `base` is the conversation the question is appended to. It defaults to the
  // current messages; a retry passes the conversation without the failed turn.
  async function send(text: string, base: Msg[] = messages) {
    const question = text.trim();
    if (!question || loading) return;

    const history = [
      ...base.filter((m) => m !== GREETING && !m.error && m.content.trim()),
      { role: "user" as const, content: question },
    ]
      .slice(-10)
      .map(({ role, content }) => ({ role, content }));

    setMessages([
      ...base,
      { id: nextId.current++, role: "user", content: question },
      { id: nextId.current++, role: "assistant", content: "" },
    ]);
    setInput("");
    setLoading(true);
    setAnnouncement("Assistant is typing.");

    const controller = new AbortController();
    abortRef.current = controller;
    let acc = "";
    let shown = "";
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const showAssistant = (content: string, error = false) => {
      shown = content;
      setMessages((m) => [
        ...m.slice(0, -1),
        { ...m[m.length - 1], content, error: error || undefined },
      ]);
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: controller.signal,
      });
      if (res.status === 429) {
        throw new Error(
          res.headers.get("x-chat-limit") === "capacity" ? "capacity" : "rate",
        );
      }
      if (!res.ok || !res.body) throw new Error("upstream");

      reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const { text: visible, failed } = splitStreamError(acc);
        showAssistant(visible, failed);
      }
      acc += decoder.decode(); // flush a trailing partial multi-byte character
      const { text: finalText, failed } = splitStreamError(acc);
      if (!finalText.trim()) throw new Error("empty");
      showAssistant(finalText, failed);
    } catch (e) {
      const { text: partial } = splitStreamError(acc);
      if (controller.signal.aborted) {
        // Stopped by the visitor (or widget unmounted): keep what was streamed.
        showAssistant(partial.trim() ? partial : "Stopped.");
      } else if (partial.trim()) {
        // Stream broke mid-answer (network drop, server timeout): keep the partial text.
        showAssistant(`${partial}\n\n[Connection interrupted.]`, true);
      } else {
        const message = e instanceof Error ? e.message : "";
        showAssistant(
          message === "capacity"
            ? "The assistant has reached its daily capacity. Please use the contact section or try again tomorrow."
            : message === "rate"
              ? "Too many messages. Please wait a minute and try again."
              : message === "empty"
                ? "Sorry, I didn't get a response. Please try again."
                : "Sorry, I couldn't reach the server. Please try again in a moment.",
          true,
        );
      }
    } finally {
      // Release the connection if we left early; harmless when already finished.
      reader?.cancel().catch(() => {});
      if (abortRef.current === controller) abortRef.current = null;
      setLoading(false);
      setAnnouncement(toSpeech(shown));
    }
  }

  // Re-ask the last question without the failed answer (or the failed turn's
  // question) polluting the history sent to the backend.
  function retry() {
    if (loading) return;
    let lastUser = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "user") {
        lastUser = i;
        break;
      }
    }
    if (lastUser === -1) return;
    void send(messages[lastUser].content, messages.slice(0, lastUser));
  }

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent)";

  return (
    <div className="fixed bottom-4 right-4 z-[60] sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            id={PANEL_ID}
            role="dialog"
            aria-label="Chat with Touqeer's AI assistant"
            tabIndex={-1}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                closeChat();
              }
            }}
            initial={reducedMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
            className="absolute bottom-16 right-0 flex h-[min(70vh,33.75rem)] w-[min(calc(100vw-2rem),23.75rem)] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-(--line-strong) bg-(--panel-strong) text-(--foreground) shadow-[0_24px_80px_-20px_rgba(0,0,0,0.45)] backdrop-blur-xl focus:outline-none"
          >
            {/* header */}
            <div className="flex items-center justify-between border-b border-(--line) px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-(--foreground)">
                  Ask about Touqeer
                </p>
                <p className="text-xs text-(--body-copy)">
                  AI assistant · English / Roman Urdu
                </p>
              </div>
              <button
                type="button"
                onClick={closeChat}
                aria-label="Close chat"
                className={`rounded-full p-1.5 text-(--body-copy) transition hover:bg-(--accent-soft) hover:text-(--foreground) ${focusRing}`}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            {/* messages. data-lenis-prevent = wheel scrolls THIS box, not the page.
                Not a live region: streaming text would be re-announced on every
                token. The finished answer is announced via the status below. */}
            <div
              ref={listRef}
              data-lenis-prevent
              role="group"
              aria-label="Conversation"
              aria-busy={loading}
              className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4"
            >
              {messages.map((m, i) => {
                const isAssistant = m.role === "assistant";
                const text = isAssistant ? cleanAnswer(m.content) : m.content;
                return (
                  <div
                    key={m.id}
                    className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
                  >
                    <div
                      className={
                        "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed " +
                        (isAssistant
                          ? "border border-(--line) bg-(--surface) text-(--foreground)"
                          : "whitespace-pre-wrap bg-(--accent) text-(--background)")
                      }
                    >
                      {!text ? (
                        <span className="animate-pulse text-(--body-copy) motion-reduce:animate-none">
                          typing...
                        </span>
                      ) : isAssistant ? (
                        <Suspense
                          fallback={<span className="whitespace-pre-wrap">{text}</span>}
                        >
                          <ChatMarkdown>{text}</ChatMarkdown>
                        </Suspense>
                      ) : (
                        text
                      )}
                      {m.error && i === messages.length - 1 && !loading && (
                        <button
                          type="button"
                          onClick={retry}
                          className={`mt-2 flex items-center gap-1.5 rounded-full border border-(--line-strong) px-3 py-1 text-xs text-(--accent) transition hover:bg-(--accent-soft) ${focusRing}`}
                        >
                          <RotateCcw size={12} aria-hidden="true" />
                          Try again
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {messages.length === 1 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {SUGGESTIONS.map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => send(s)}
                      className={`rounded-full border border-(--line-strong) px-3 py-1 text-xs text-(--accent) transition hover:bg-(--accent-soft) ${focusRing}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Announces the finished answer / error once, politely. */}
            <div role="status" aria-live="polite" className="sr-only">
              {announcement}
            </div>

            {/* input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-center gap-2 border-t border-(--line) p-3"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                autoComplete="off"
                aria-label="Your message"
                placeholder="Ask anything about Touqeer..."
                className={`flex-1 rounded-full border border-(--line-strong) bg-(--surface) px-4 py-2 text-sm text-(--foreground) placeholder:text-(--muted) ${focusRing}`}
              />
              {loading ? (
                <button
                  type="button"
                  onClick={stop}
                  aria-label="Stop generating"
                  className={`grid h-9 w-9 place-items-center rounded-full bg-(--accent) text-(--background) transition ${focusRing}`}
                >
                  <Square size={14} fill="currentColor" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className={`grid h-9 w-9 place-items-center rounded-full bg-(--accent) text-(--background) transition disabled:opacity-40 ${focusRing}`}
                >
                  <Send size={16} aria-hidden="true" />
                </button>
              )}
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* floating button */}
      <button
        ref={toggleRef}
        type="button"
        onClick={() => (open ? closeChat() : setOpen(true))}
        aria-label={open ? "Close chat" : "Open chat"}
        aria-expanded={open}
        aria-controls={PANEL_ID}
        className={`grid h-14 w-14 place-items-center rounded-full bg-(--accent) text-(--background) shadow-[0_0_30px_var(--accent-soft)] transition-transform hover:scale-105 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 ${focusRing}`}
      >
        {open ? (
          <X size={22} aria-hidden="true" />
        ) : (
          <MessageCircle size={22} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
