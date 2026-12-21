// Baseline — known pre-existing violations.
//
// A gate adopted into a repo with existing content will immediately fail on
// everything that was already broken. That is not useful: it gets disabled on
// day one. So each known violation is recorded here, and the gate reports it
// as "known" instead of blocking.
//
//   { "file": "path/relative/to/contentDir", "rule": "SRC-004", "count": 2 }
//
// count is optional — without it, any number of findings for that
// (file, rule) pair is tolerated. The point of the count is to catch NEW
// occurrences of the same problem: if the file grows from 2 known violations
// to 3, the third one blocks.
//
// Regenerate with:  node scripts/validate.mjs --write-baseline

import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { join, relative } from "node:path"

export function loadBaseline(root, config) {
  const rel = config.baselineFile || "harness.baseline.json"
  const path = join(root, rel)
  if (!existsSync(path)) return { path, entries: new Map(), file: rel }
  let parsed
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"))
  } catch (err) {
    throw new Error(`baseline 文件解析失败 ${rel}: ${err.message}`)
  }
  const entries = new Map()
  for (const e of parsed.entries || []) {
    entries.set(`${e.file}|${e.rule}`, { count: e.count ?? null, seen: 0, message: e.message })
  }
  return { path, entries, file: rel }
}

/**
 * Apply the baseline: a finding matching a known entry is downgraded to
 * 'known' severity (reported, not blocking) and the entry's counter advances.
 * Findings beyond the recorded count stay at their original severity.
 */
export function applyBaseline(findings, baseline) {
  const known = []
  const fresh = []
  for (const f of findings) {
    const key = `${f.file}|${f.id}`
    const entry = baseline.entries.get(key)
    if (entry) {
      entry.seen++
      if (entry.count === null || entry.seen <= entry.count) {
        known.push({ ...f, severity: "known", baseline: true })
        continue
      }
    }
    fresh.push(f)
  }
  return { known, fresh }
}

export function writeBaseline(root, config, findings) {
  const rel = config.baselineFile || "harness.baseline.json"
  const counts = new Map()
  for (const f of findings) {
    const key = `${f.file}|${f.id}`
    if (!counts.has(key)) counts.set(key, { file: f.file, rule: f.id, count: 0, message: f.message })
    counts.get(key).count++
  }
  const entries = [...counts.values()].sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule))
  const out = {
    $comment:
      "Known pre-existing violations. Reported by `npm run check` as known, not blocking. " +
      "A new occurrence beyond the recorded count blocks. Regenerate: npm run check:baseline",
    entries,
  }
  writeFileSync(join(root, rel), JSON.stringify(out, null, 2) + "\n", "utf8")
  return { path: join(root, rel), count: entries.length }
}
