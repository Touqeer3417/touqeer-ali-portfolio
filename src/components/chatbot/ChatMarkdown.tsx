"use client";

import { createElement, type ComponentProps } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

type Tag = "p" | "ul" | "ol" | "strong" | "code" | "pre" | "th" | "td";

/**
 * A markdown element rendered as `Tag` with fixed classes. react-markdown also
 * passes the syntax-tree `node`; it is dropped so it never reaches the DOM.
 */
function styled<T extends Tag>(tag: T, className: string) {
  return function StyledElement({
    node,
    ...props
  }: ComponentProps<T> & { node?: unknown }) {
    void node;
    return createElement(tag as string, { ...props, className });
  };
}

const heading = styled("p", "mb-1 font-semibold");

// Model output is untrusted. react-markdown does not render raw HTML, and its
// default URL transform drops unsafe protocols (javascript:, data:, ...). On top
// of that, images are disallowed and headings are flattened so an answer cannot
// restyle the chat panel.
const components: Components = {
  p: styled("p", "mb-2 last:mb-0"),
  ul: styled("ul", "mb-2 list-disc space-y-1 pl-5 last:mb-0"),
  ol: styled("ol", "mb-2 list-decimal space-y-1 pl-5 last:mb-0"),
  strong: styled("strong", "font-semibold"),
  code: styled(
    "code",
    "rounded bg-(--accent-soft) px-1 py-0.5 font-mono text-[0.85em]",
  ),
  pre: styled(
    "pre",
    "mb-2 overflow-x-auto rounded-lg border border-(--line) bg-(--background) p-2 font-mono text-xs last:mb-0",
  ),
  th: styled("th", "border border-(--line) px-2 py-1 text-left font-semibold"),
  td: styled("td", "border border-(--line) px-2 py-1 align-top"),
  h1: heading,
  h2: heading,
  h3: heading,
  h4: heading,
  h5: heading,
  h6: heading,
  table: ({ node, ...props }) => {
    void node;
    return (
      <div className="mb-2 overflow-x-auto last:mb-0">
        <table className="w-full border-collapse text-xs" {...props} />
      </div>
    );
  },
  a: ({ node, ...props }) => {
    void node;
    return (
      <a
        {...props}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-(--accent) underline underline-offset-2"
      />
    );
  },
};

export default function ChatMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={components}
      disallowedElements={["img"]}
    >
      {children}
    </ReactMarkdown>
  );
}
