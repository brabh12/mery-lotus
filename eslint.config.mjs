import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    // Agent tooling, not app code.
    ".claude/**",
    ".impeccable/**",
    "docs/**",
    "next-env.d.ts",
    // Generated service worker bundle (scripts/build-sw.mjs).
    "public/admin-sw.js",
  ]),
]);

export default eslintConfig;
