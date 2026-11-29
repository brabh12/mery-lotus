// Bundles the admin service worker (src/sw/admin-sw.ts) into public/admin-sw.js.
// Runs automatically before `npm run build` ("prebuild").
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import { build } from "esbuild"

const root = fileURLToPath(new URL("..", import.meta.url))
const offlinePage = await readFile(`${root}public/admin-offline.html`)
// A new revision makes installed apps fetch the offline page again after it changes.
const revision = createHash("sha256").update(offlinePage).digest("hex").slice(0, 16)

await build({
  absWorkingDir: root,
  entryPoints: ["src/sw/admin-sw.ts"],
  outfile: "public/admin-sw.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  define: {
    "process.env.NODE_ENV": '"production"',
    __OFFLINE_REVISION__: JSON.stringify(revision),
  },
  logLevel: "warning",
})
