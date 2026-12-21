#!/usr/bin/env node
// stats.mjs — content tree statistics.
//
//   node scripts/stats.mjs          human-readable
//   node scripts/stats.mjs --json   machine-readable

import { loadHarness, loadPages } from "./lib/harness.mjs"

const asJSON = process.argv.includes("--json")
const { root, config } = loadHarness(process.cwd())
const { pages } = loadPages(root, config)

const byProfile = new Map()
for (const p of pages) {
  const k = p.profile || "(none)"
  if (!byProfile.has(k)) byProfile.set(k, { pages: 0, lines: 0 })
  const e = byProfile.get(k)
  e.pages++
  e.lines += p.lines
}

const totalLines = pages.reduce((s, p) => s + p.lines, 0)
const longest = [...pages].sort((a, b) => b.lines - a.lines).slice(0, 10)

if (asJSON) {
  console.log(
    JSON.stringify(
      {
        root,
        contentDir: config.contentDir,
        pages: pages.length,
        totalLines,
        avgLines: pages.length ? Math.round(totalLines / pages.length) : 0,
        byProfile: Object.fromEntries(byProfile),
        longest: longest.map((p) => ({ file: p.rel, lines: p.lines, profile: p.profile })),
      },
      null,
      2
    )
  )
  process.exit(0)
}

console.log(`\n  ${config.contentDir} — ${pages.length} 页 / ${totalLines} 行`)
console.log(`  平均 ${pages.length ? Math.round(totalLines / pages.length) : 0} 行\n`)
console.log("  按 profile:")
for (const [k, v] of [...byProfile].sort((a, b) => b[1].lines - a[1].lines)) {
  console.log(`    ${k.padEnd(16)} ${String(v.pages).padStart(4)} 页  ${String(v.lines).padStart(7)} 行`)
}
console.log("\n  最长 10 页:")
for (const p of longest) {
  console.log(`    ${String(p.lines).padStart(5)}  ${p.rel}`)
}
console.log("")
