#!/usr/bin/env node
// validate.mjs — the harness validation entry point.
//
//   node scripts/validate.mjs            human-readable, exit 1 on error-level
//   node scripts/validate.mjs --json     machine-readable (for agents / CI)
//   node scripts/validate.mjs --strict   warn-level also fails
//   node scripts/validate.mjs --rule TXT-001   only these rule IDs
//
// Zero dependencies, Node >= 18, fully offline.

import { readFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"
import { loadHarness, loadPages, parseSidebarLinks } from "./lib/harness.mjs"
import { runRules } from "./lib/runner.mjs"
import { loadBaseline, applyBaseline, writeBaseline } from "./lib/baseline.mjs"
import { RULES } from "./lib/rules.mjs"

const argv = process.argv.slice(2)
const asJSON = argv.includes("--json")
const strict = argv.includes("--strict")
const writeBaselineMode = argv.includes("--write-baseline")
const ruleIdx = argv.indexOf("--rule")
const onlyRules = ruleIdx >= 0 ? argv[ruleIdx + 1]?.split(",").map((s) => s.trim()) : null

const { root, config, catalog } = loadHarness(process.cwd())
const { pages } = loadPages(root, config)

const sidebarPath = config.sidebarConfig ? resolve(root, config.sidebarConfig) : null
const sidebarLinks =
  sidebarPath && existsSync(sidebarPath)
    ? parseSidebarLinks(readFileSync(sidebarPath, "utf8"))
    : new Set()

const routes = new Set(pages.map((p) => p.route))
const { findings, toRun } = runRules({ root, config, catalog, pages, routes, sidebarLinks }, onlyRules)

if (writeBaselineMode) {
  const res = writeBaseline(root, config, findings)
  console.log(`已写入 baseline: ${res.path}（${res.count} 条已知问题）`)
  process.exit(0)
}

const baseline = loadBaseline(root, config)
const { known, fresh } = applyBaseline(findings, baseline)

const order = { error: 0, warn: 1, info: 2, known: 3 }
const all = [...fresh, ...known].sort(
  (a, b) =>
    order[a.severity] - order[b.severity] ||
    (a.file || "").localeCompare(b.file || "") ||
    a.line - b.line
)

const counts = all.reduce((acc, f) => ({ ...acc, [f.severity]: (acc[f.severity] || 0) + 1 }), {})
const errors = counts.error || 0
const warns = counts.warn || 0
const infos = counts.info || 0
const knowns = counts.known || 0
const failed = errors > 0 || (strict && warns > 0)
const totalLines = pages.reduce((s, p) => s + p.lines, 0)

if (asJSON) {
  console.log(
    JSON.stringify(
      {
        root,
        contentDir: config.contentDir,
        pages: pages.length,
        totalLines,
        rulesRun: toRun.length,
        rulesAvailable: Object.keys(RULES).length,
        ok: !failed,
        strict,
        counts: { error: errors, warn: warns, info: infos, known: knowns },
        findings: all,
      },
      null,
      2
    )
  )
} else {
  const rel = root.endsWith(process.cwd()) ? "." : root
  console.log(`\n  harness validate — ${rel}`)
  console.log(`  内容根目录: ${config.contentDir}   页面 ${pages.length}   行数 ${totalLines}`)
  console.log(`  执行规则 ${toRun.length}/${Object.keys(RULES).length} 条\n`)

  if (!all.length) {
    console.log("  ✓ 全部通过\n")
  } else {
    let lastFile = null
    for (const f of all) {
      const mark = f.severity === "error" ? "✗" : f.severity === "warn" ? "!" : f.severity === "known" ? "·" : "·"
      const loc = f.file ? `${f.file}${f.line ? `:${f.line}` : ""}` : "(repo)"
      if (loc !== lastFile) {
        console.log(`  ${loc}`)
        lastFile = loc
      }
      console.log(`    ${mark} [${f.id}] ${f.message}${f.baseline ? "  (已知)" : ""}`)
    }
    console.log("")
  }
  console.log(`  error ${errors}   warn ${warns}   info ${infos}   known ${knowns}`)
  console.log(`  ${failed ? "✗ 未通过" : "✓ 通过"}${strict ? " (--strict)" : ""}\n`)
}

process.exit(failed ? 1 : 0)
