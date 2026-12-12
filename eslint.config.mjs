import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Not part of the Next.js app: the Python backend (and its virtualenvs,
    // which contain thousands of vendored .js files), the nested reference copy
    // of the chatbot integration, and local tooling.
    "backend/**",
    "portfolio-rag-chatbot/**",
    ".claude/**",
  ]),
]);
