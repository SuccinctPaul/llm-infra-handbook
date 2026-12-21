// Rule runner — shared by validate.mjs (CLI) and selftest.mjs (teeth check).
// Keeping the execution path in one place is what makes the self-test
// meaningful: the self-test exercises exactly the code the CLI runs.

import { RULES } from "./rules.mjs"

export function runRules({ root, config, catalog, pages, routes, sidebarLinks }, onlyRules = null) {
  const findings = []
  const ctx = {
    root,
    config,
    catalog,
    pages,
    routes,
    sidebarLinks,
    add(id, file, line, msg, extra = {}) {
      const rule = catalog.rules.find((r) => r.id === id)
      findings.push({
        id,
        name: rule?.name ?? "unknown",
        // A repo may raise or lower a rule's severity:
        //   "rules": { "TXT-003": "warn", "MDX-009": "error" }
        severity: config.rules?.[id] ?? rule?.severity ?? "error",
        file,
        line,
        message: msg,
        ...extra,
      })
    },
  }

  const enabled = config.rules?.enabled
  const disabled = new Set(config.rules?.disabled || [])
  const toRun = Object.keys(RULES).filter((id) => {
    if (onlyRules) return onlyRules.includes(id)
    if (disabled.has(id)) return false
    if (!enabled) return true
    return enabled.includes(id)
  })

  for (const id of toRun) {
    try {
      RULES[id](ctx)
    } catch (err) {
      findings.push({
        id,
        name: "rule-crash",
        severity: "error",
        file: null,
        line: 0,
        message: `规则执行崩溃: ${err.message}`,
      })
    }
  }

  // Per-file, per-rule exemptions:
  //   "ignore": ["docs/pages/a.md#MDX-001", "docs/pages/b.md#TXT-003"]
  const ignore = config.ignore || []
  const kept = findings.filter((f) => {
    if (!f.file) return true
    return !ignore.some((entry) => {
      const [file, rule] = entry.split("#")
      if (file && file !== f.file) return false
      if (rule && rule !== f.id) return false
      return true
    })
  })

  return { findings: kept, toRun }
}

/** Build a runnable context from raw file contents — used by the self-test. */
export function contextFromFixture({ root = "/fixture", config = {}, catalog, files = [], sidebar = "" }) {
  const pages = files.map((f) => ({
    abs: `${root}/${f.rel}`,
    rel: f.rel,
    route: "/" + f.rel.replace(/\.mdx?$/, ""),
    text: f.text,
    body: f.text,
    lines: f.text.split("\n").length,
    frontmatter: f.frontmatter ?? null,
    profile: f.profile ?? "default",
    segments: f.segments ?? [],
  }))
  return { root, config, catalog, pages, routes: new Set(pages.map((p) => p.route)), sidebarLinks: new Set(sidebar.split(",").filter(Boolean)) }
}
