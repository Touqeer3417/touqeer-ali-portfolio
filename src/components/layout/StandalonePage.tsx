import type { ReactNode } from "react";

/**
 * Wraps home-page sections shown on their own route: adds room below the fixed
 * navbar and drops the divider above the first section.
 */
export function StandalonePage({ children }: { children: ReactNode }) {
  return (
    <div className="pt-8 [&>section:first-child]:border-t-0">{children}</div>
  );
}
