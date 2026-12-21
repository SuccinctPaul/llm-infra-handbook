#!/usr/bin/env node
// sync-sidebar.mjs — reconcile vocs.config.ts sidebar with the content tree.
//
//   node scripts/sync-sidebar.mjs            report only (exit 1 if drift)
//   node scripts/sync-sidebar.mjs --write    insert missing links
//
// Vocs does not auto-discover pages, so an unregistered page is unreachable and
// an over-registered link is a 404. This keeps the two in sync.

import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { loadHarness, loadPages, parseSidebarLinks } from "./lib/harness.mjs"

const write = process.argv.includes("--write")
const { root, config } = loadHarness(process.cwd())
const { pages } = loadPages(root, config)

const sidebarRel = config.sidebarConfig || "vocs.config.ts"
const sidebarPath = resolve(root, sidebarRel)
let text = readFileSync(sidebarPath, "utf8")

const registered = parseSidebarLinks(text)
const onDisk = new Map()
for (const p of pages) onDisk.set(p.route, p)

const missing = [...onDisk.keys()].filter((r) => !registered.has(r))
const dead = [...registered].filter((r) => r !== "/" && !onDisk.has(r))

if (!missing.length && !dead.length) {
  console.log(`✓ sidebar 与内容树一致（${onDisk.size} 条）`)
  process.exit(0)
}

if (dead.length) {
  console.log(`\n  sidebar 指向不存在的页面（ARC-003）:`)
  for (const r of dead) console.log(`    ✗ ${r}`)
}

if (missing.length) {
  console.log(`\n  内容文件未登记进 sidebar（ARC-002）:`)
  for (const r of missing) console.log(`    ! ${r}`)
}

if (write && missing.length) {
  // Insert a flat block of links just before the closing bracket of the
  // sidebar array. Conservative: we only append, we never reorder.
  const marker = config.sidebarInsertMarker
  let inserted = 0
  if (marker) {
    const idx = text.indexOf(marker)
    if (idx === -1) {
      console.error(`\n  未找到插入锚点 "${marker}"，未写入`)
      process.exit(1)
    }
    const block = missing.map((r) => `    { text: '${r}', link: '${r}' },`).join("\n")
    text = text.slice(0, idx) + block + "\n" + text.slice(idx)
    inserted = missing.length
  } else {
    console.log(`\n  未配置 sidebarInsertMarker，未写入（避免破坏既有结构）`)
    console.log(`  在 ${sidebarRel} 中设置 harness.config.json 的 sidebarInsertMarker 后重试`)
    process.exit(1)
  }
  writeFileSync(sidebarPath, text, "utf8")
  console.log(`\n  已插入 ${inserted} 条链接到 ${sidebarRel}`)
  process.exit(0)
}

console.log(`\n  加 --write 可自动插入缺失链接`)
process.exit(1)
