"use client";

import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Fades the new route in. The old route has to leave the DOM in the same commit:
 * `AnimatePresence` kept it around for a few frames (already showing the new
 * page), so scroll animations measured a document twice as tall, never fired,
 * and left sections invisible until a reload.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const [firstPathname] = useState(pathname);
  const [hasNavigated, setHasNavigated] = useState(false);

  // No fade on first load, so the server-rendered page is visible right away.
  if (!hasNavigated && pathname !== firstPathname) setHasNavigated(true);

  return (
    <motion.div
      key={pathname}
      initial={hasNavigated && !reducedMotion ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
