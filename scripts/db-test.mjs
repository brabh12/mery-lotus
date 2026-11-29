// Runs the Supabase migrations, the seed and the pgTAP tests in PGlite (Postgres compiled to
// WASM), so the database can be checked without Docker or a linked project.
//
//   npm run db:test
//
// It applies scripts/pglite/supabase-stub.sql first (roles, auth, storage, default privileges).
// The stub is close to Supabase but not identical: before launch, also run
// `supabase db reset && supabase test db` against a real local stack, or the tests against a
// staging project.
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { PGlite } from "@electric-sql/pglite"
import { pgtap } from "@electric-sql/pglite-pgtap"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const sqlFiles = async (dir) =>
  (await readdir(dir, { recursive: true }))
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => path.join(dir, f))

const db = new PGlite({ extensions: { pgtap } })

async function run(file) {
  const sql = await readFile(file, "utf8")
  try {
    return await db.exec(sql)
  } catch (error) {
    console.error(`\n✗ ${path.relative(root, file)}\n  ${error.message}`)
    if (error.where) console.error(`  where: ${error.where}`)
    if (error.position) {
      const pos = Number(error.position)
      console.error(`  near: ${JSON.stringify(sql.slice(Math.max(0, pos - 120), pos + 80))}`)
    }
    process.exit(1)
  }
}

await run(path.join(root, "scripts/pglite/supabase-stub.sql"))
for (const file of await sqlFiles(path.join(root, "supabase/migrations"))) {
  await run(file)
  console.log(`applied ${path.relative(root, file)}`)
}
await run(path.join(root, "supabase/seed.sql"))
console.log("applied supabase/seed.sql")

let failed = 0
let passed = 0
for (const file of await sqlFiles(path.join(root, "supabase/tests"))) {
  const results = await run(file)
  const lines = results
    .flatMap((r) => r.rows)
    .flatMap((row) => Object.values(row))
    .filter((v) => typeof v === "string")
    .flatMap((v) => v.split("\n"))
    .filter((v) => /^(not ok|ok|#|1\.\.)/.test(v))

  const bad = lines.filter((l) => l.startsWith("not ok") || /Looks like|planned/.test(l))
  const good = lines.filter((l) => l.startsWith("ok"))
  passed += good.length
  console.log(`\n${path.relative(root, file)}: ${good.length} ok, ${bad.filter((l) => l.startsWith("not ok")).length} not ok`)
  if (bad.length) {
    failed += 1
    // Print each failure with the diagnostics that follow it.
    lines.forEach((l, i) => {
      if (l.startsWith("not ok") || /Looks like|planned/.test(l)) {
        console.log(`  ${l}`)
        for (let j = i + 1; j < lines.length && lines[j].startsWith("#"); j++) console.log(`  ${lines[j]}`)
      }
    })
  }
}

console.log(failed ? `\nFAILED (${failed} file(s))` : `\nall ${passed} assertions passed`)
process.exit(failed ? 1 : 0)
