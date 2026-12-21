#!/usr/bin/env node
// selftest.mjs — prove every gate has teeth.
//
// A gate that never fires is worse than no gate: it reports green forever while
// the rule it claims to enforce is violated. This script implants a known-bad
// fixture per rule and asserts that the rule actually reports it.
//
//   node scripts/selftest.mjs            run all cases
//   node scripts/selftest.mjs --json     machine-readable
//   node scripts/selftest.mjs TXT-001    only these rule IDs

import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { loadJSON, loadPages, parseSidebarLinks, KIT_ROOT } from "./lib/harness.mjs"
import { runRules } from "./lib/runner.mjs"

const argv = process.argv.slice(2)
const asJSON = argv.includes("--json")
const only = argv.filter((a) => !a.startsWith("--"))

const catalog = loadJSON(
  existsSync(join(KIT_ROOT, ".agent", "rules", "catalog.json"))
    ? join(KIT_ROOT, ".agent", "rules", "catalog.json")
    : join(KIT_ROOT, "rules", "catalog.json")
)

const GOOD_PAGE = `---
title: 标题
description: 一句话说明。
---

# 标题

## 一句话结论

结论。

## 主体

正文。

| 项目 | 值 | 说明 |
|---|---|---|
| A | 1 | 说明 |

## 常见误区

- 误区一
- 误区二

## TL;DR

要点。

## 参考资料

- [x](https://example.com)
`

const BASE_CONFIG = {
  contentDir: "src/pages",
  sidebarConfig: "vocs.config.ts",
  pageTypes: { default: { match: ["**/*"], requireSections: [], maxLines: 300 } },
  thresholds: { maxLines: 300, maxHeadingDepth: 4, maxConsecutivePoints: 5 },
  bannedTerms: ["赋能"],
  noteismTerms: ["本轮"],
  allowedFenceLangs: ["js", "bash", "text"],
  headingPunctuation: ["，"],
  requireSections: { extendedReading: ["延伸阅读"], chapterSummary: ["本章小结"], references: ["参考资料"] },
}

function makeFixture({ files, sidebar = "/index", config = {}, spec = null }) {
  const dir = mkdtempSync(join(tmpdir(), "harness-selftest-"))
  for (const f of files) {
    const abs = join(dir, "src", "pages", f.rel)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, f.text, "utf8")
  }
  const links = sidebar.split(",").filter(Boolean)
  writeFileSync(
    join(dir, "vocs.config.ts"),
    `export default { sidebar: [ ${links.map((l) => `{ text: '${l}', link: '${l}' }`).join(",")} ] }`,
    "utf8"
  )
  if (spec !== null) writeFileSync(join(dir, "structure.md"), spec, "utf8")
  const merged = {
    ...BASE_CONFIG,
    ...(spec !== null ? { structureSpec: "structure.md" } : {}),
    ...config,
  }
  writeFileSync(join(dir, "harness.config.json"), JSON.stringify(merged, null, 2), "utf8")
  return { dir, config: merged }
}

function runFixture(dir, config) {
  const { pages } = loadPages(dir, config)
  const routes = new Set(pages.map((p) => p.route))
  const sidebarLinks = parseSidebarLinks(readFileSync(join(dir, "vocs.config.ts"), "utf8"))
  return runRules({ root: dir, config, catalog, pages, routes, sidebarLinks }).findings
}

const CASES = [
  { rule: "ARC-002", files: [{ rel: "index.mdx", text: GOOD_PAGE }, { rel: "orphan.mdx", text: GOOD_PAGE }], sidebar: "/index" },
  { rule: "ARC-003", files: [{ rel: "index.mdx", text: GOOD_PAGE }], sidebar: "/index,/ghost" },
  {
    rule: "ARC-004",
    files: [
      { rel: "index.mdx", text: GOOD_PAGE },
      { rel: "chapter-1.md", text: GOOD_PAGE },
      { rel: "chapter-3.md", text: GOOD_PAGE },
    ],
    sidebar: "/index,/chapter-1,/chapter-3",
  },
  { rule: "TXT-001", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("结论。", "这是一站式赋能方案。") }] },
  { rule: "TXT-002", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("结论。", "本轮调研结论。") }] },
  { rule: "TXT-004", files: [{ rel: "index.mdx", text: GOOD_PAGE + "\n".repeat(400) }] },
  {
    rule: "TXT-008",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("|---|---|---|", "|---|---|---|---|") }],
  },
  { rule: "TXT-009", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("|---|---|---|\n", "") }] },
  {
    rule: "TXT-010",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("- 误区一\n- 误区二", "- 要点一\n- 要点二\n- 要点三\n- 要点四\n- 要点五\n- 要点六") }],
  },
  { rule: "SRC-001", files: [{ rel: "index.mdx", text: "# 无 frontmatter\n" }] },
  { rule: "SRC-002", files: [{ rel: "index.mdx", text: "---\ntitle: 只有标题\n---\n\n" + GOOD_PAGE }] },
  {
    rule: "SRC-004",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("https://example.com", "https://doi.org/10.1111/jrssb.2023.xxxx") }],
  },
  { rule: "SRC-007", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("结论。", "数据条数未核实，可用。") }] },
  {
    rule: "SRC-007",
    files: [
      {
        rel: "index.mdx",
        text: GOOD_PAGE.replace(
          "| A | 1 | 说明 |",
          "| A | 1 | 条数未核实 | 说明 |\n| B | 2 | 条数未核实 | **可用** |"
        ),
      },
    ],
  },
  { rule: "MDX-001", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("正文。", "正文 Safe{Wallet} 出现。") }] },
  { rule: "MDX-002", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("正文。", "正文 a<b 出现。") }] },
  { rule: "MDX-003", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("## TL;DR", "##### 太深了") }] },
  { rule: "MDX-004", files: [{ rel: "index.mdx", text: GOOD_PAGE + "\n```notalang\ncode\n```\n" }] },
  { rule: "MDX-005", files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("## 一句话结论", "## 一句话结论，带逗号") }] },
  { rule: "MDX-006", files: [{ rel: "index.mdx", text: GOOD_PAGE + "\n![x](https://example.com/a.png)\n" }] },
  {
    rule: "NAV-001",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("[x](https://example.com)", "[x](/ghost/page)") }],
  },
  {
    // 页面不在 knownDirs 内 → ARC-009
    rule: "ARC-009",
    files: [{ rel: "other/chapter-1.md", text: GOOD_PAGE }],
    sidebar: "/other/chapter-1",
    config: { knownDirs: ["tech"] },
  },
  {
    // 组内 sidebar_position 撞号 → ARC-010
    rule: "ARC-010",
    files: [
      { rel: "index.mdx", text: GOOD_PAGE },
      {
        rel: "part5/a.mdx",
        text: "---\ntitle: 5.1 甲\ndescription: d\nsidebar_position: 5.2\n---\n\n# 5.1 甲\n\n正文。\n",
      },
      {
        rel: "part5/b.mdx",
        text: "---\ntitle: 5.2 乙\ndescription: d\nsidebar_position: 5.2\n---\n\n# 5.2 乙\n\n正文。\n",
      },
    ],
    sidebar: "/index,/part5/a,/part5/b",
  },
  {
    // 正文有第 1 章，总纲章节表里没有 → ARC-008
    rule: "ARC-008",
    files: [
      { rel: "index.mdx", text: GOOD_PAGE },
      { rel: "chapter-1.md", text: GOOD_PAGE.replace("# 标题", "# 第 1 章：标题") },
    ],
    sidebar: "/index,/chapter-1",
    spec: "| 章节 | 标题 |\n|---|---|\n| 第 2 章 | 另一章 |\n",
  },
  {
    // 总纲标题与正文标题不一致 → ARC-008
    rule: "ARC-008",
    files: [
      { rel: "index.mdx", text: GOOD_PAGE },
      { rel: "chapter-1.md", text: GOOD_PAGE.replace("# 标题", "# 第 1 章：正文标题") },
    ],
    sidebar: "/index,/chapter-1",
    spec: "| 章节 | 标题 |\n|---|---|\n| 第 1 章 | 总纲标题 |\n",
  },
  {
    // 两个 H1 → TXT-011
    rule: "TXT-011",
    files: [{ rel: "index.mdx", text: GOOD_PAGE + "\n# 第二个 H1\n" }],
  },
  {
    // h2 → h4 跳级 → TXT-012
    rule: "TXT-012",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("## 主体", "#### 跳级了") }],
  },
  {
    // H1 与 frontmatter title 不一致 → SRC-010
    rule: "SRC-010",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("# 标题", "# 完全不同的标题") }],
  },
  {
    // 有性能断言但无口径标注 → SRC-011
    rule: "SRC-011",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("结论。", "延迟降低 30%。") }],
  },
  {
    // 版本敏感项无标注 → SRC-012
    rule: "SRC-012",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("结论。", "打开 --enable-flag 即可。") }],
  },
  {
    // 围栏未闭合 → MDX-008
    rule: "MDX-008",
    files: [{ rel: "index.mdx", text: GOOD_PAGE + "\n\u0060\u0060\u0060bash\nnever closed\n" }],
  },
  {
    // 围栏缺语言 → MDX-009
    rule: "MDX-009",
    files: [{ rel: "index.mdx", text: GOOD_PAGE + "\n\u0060\u0060\u0060\nno language\n\u0060\u0060\u0060\n" }],
  },
  {
    // 锚点不存在 → NAV-002
    rule: "NAV-002",
    files: [{ rel: "index.mdx", text: GOOD_PAGE.replace("[x](https://example.com)", "[x](#不存在的锚点)") }],
  },
  {
    // PromQL 引用未登记指标 → SRC-013
    rule: "SRC-013",
    files: [
      { rel: "reference/metrics-api.mdx", text: GOOD_PAGE + "\n```text\nvllm:num_requests_running\n```\n" },
      { rel: "part1/extra.mdx", text: GOOD_PAGE + "\n```text\nrate(vllm:ghost_metric_total[5m])\n```\n" },
    ],
    sidebar: "/reference/metrics-api,/part1/extra",
  },
  {
    // 页面未被本部分导言收录 → ARC-011
    rule: "ARC-011",
    files: [
      { rel: "index.mdx", text: GOOD_PAGE },
      { rel: "hidden.mdx", text: GOOD_PAGE },
    ],
    sidebar: "/index,/hidden",
  },
  {
    // 深挖页无公式/边界/验证 → SRC-014
    rule: "SRC-014",
    files: [{ rel: "part1/extra.mdx", text: GOOD_PAGE.replace("title: 标题", "title: 深挖 · 空谈页") }],
    sidebar: "/part1/extra",
  },
  {
    // 未登记的 CLI flag → SRC-015（注意坏 flag 要不同于白名单里的好 flag）
    rule: "SRC-015",
    files: [
      {
        rel: "part1/bad-flag.mdx",
        text: GOOD_PAGE.replace(
          "## 参考资料",
          "## 参考资料\n\n```bash\nvllm serve Qwen/Qwen3-30B-A3B --tensor-parallel-size 8 --expert-parallel-size 4\n```"
        ),
      },
    ],
    config: {
      cliFlagAllowlist: { serve: ["tensor-parallel-size"], bench: [], client: [], sglang: [] },
    },
    sidebar: "/part1/bad-flag",
  },
]

// Rules that legitimately need repo-wide context or a real file tree, and are
// therefore covered by the repos' own check runs rather than by fixtures.
const REPO_SCOPED = new Set([
  "ARC-001", "ARC-005", "ARC-006", "ARC-007",
  "SRC-003", "SRC-005", "SRC-006", "SRC-008", "SRC-009",
  "TXT-003", "TXT-005", "TXT-006", "TXT-007",
  "MDX-007", "VAL-001", "VAL-002",
])

const results = []
for (const c of CASES) {
  if (only.length && !only.includes(c.rule)) continue
  const { dir, config } = makeFixture(c)
  try {
    const findings = runFixture(dir, config)
    const hit = findings.find((f) => f.id === c.rule)
    results.push({
      rule: c.rule,
      ok: Boolean(hit),
      message: hit ? hit.message : `未触发：${c.rule}`,
      otherFindings: findings.filter((f) => f.id !== c.rule).map((f) => f.id),
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const covered = new Set(results.map((r) => r.rule))
const uncovered = [...catalog.rules.map((r) => r.id)].filter((id) => !covered.has(id) && !REPO_SCOPED.has(id))
const failed = results.filter((r) => !r.ok)

if (asJSON) {
  console.log(JSON.stringify({ ok: failed.length === 0, covered: results.length, uncovered, results }, null, 2))
} else {
  console.log("\n  门禁自检（植入-断言）:\n")
  for (const r of results) {
    console.log(`    ${r.ok ? "✓" : "✗"} ${r.rule.padEnd(10)} ${r.ok ? "有牙齿" : "未触发 —— 这条门禁是空探针"}`)
    if (!r.ok && r.otherFindings.length) {
      console.log(`        （同时触发: ${r.otherFindings.join(", ")}）`)
    }
  }
  if (uncovered.length) console.log(`\n  未纳入自检: ${uncovered.join(", ")}`)
  console.log("")
  console.log(failed.length ? `  ✗ ${failed.length} 条门禁没有牙齿\n` : "  全部受检门禁都有牙齿\n")
}

process.exit(failed.length ? 1 : 0)
