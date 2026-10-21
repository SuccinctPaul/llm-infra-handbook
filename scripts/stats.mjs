#!/usr/bin/env node
/**
 * 站点统计：页数、行数、字数、结构分布。
 * 这是本项目固定的质量门禁之一（另一个是 scripts/validate.mjs）。
 *
 * 用法：node scripts/stats.mjs [--json]
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CFG = JSON.parse(readFileSync(join(ROOT, 'harness.config.json'), 'utf8'))
const JSON_OUT = process.argv.includes('--json')

const pagesDir = join(ROOT, CFG.pagesDir)

function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) collect(p, out)
    else if (p.endsWith('.mdx')) out.push(p)
  }
  return out
}

const files = collect(pagesDir).sort()

const groups = new Map()
let totalLines = 0
let totalChars = 0
const perPage = []

for (const file of files) {
  const raw = readFileSync(file, 'utf8')
  const lines = raw.split('\n')
  const chars = raw.replace(/\s/g, '').length
  const group = relative(pagesDir, file).split('/')[0]
  const g = groups.get(group) ?? { pages: 0, lines: 0, chars: 0 }
  g.pages++
  g.lines += lines.length
  g.chars += chars
  groups.set(group, g)
  totalLines += lines.length
  totalChars += chars
  perPage.push({ page: relative(ROOT, file).split('\\').join('/'), lines: lines.length, chars })
}

const stats = {
  pages: files.length,
  lines: totalLines,
  chars: totalChars,
  avgLines: Math.round(totalLines / files.length),
  groups: Object.fromEntries([...groups].map(([k, v]) => [k, v])),
}

if (JSON_OUT) {
  console.log(JSON.stringify({ ...stats, perPage }, null, 2))
} else {
  console.log(`\n《云端大模型推理手册》站点统计  ${new Date().toLocaleString('zh-CN')}`)
  console.log('─'.repeat(64))
  console.log(`页面 ${stats.pages} · 总行数 ${stats.lines} · 去空白字符 ${stats.chars} · 平均 ${stats.avgLines} 行/页`)
  console.log('─'.repeat(64))
  console.log('分组'.padEnd(16) + '页数'.padStart(6) + '行数'.padStart(8) + '字符'.padStart(10))
  for (const [name, g] of [...groups].sort()) {
    console.log(name.padEnd(16) + String(g.pages).padStart(6) + String(g.lines).padStart(8) + String(g.chars).padStart(10))
  }
  console.log('─'.repeat(64))
  const longest = [...perPage].sort((a, b) => b.lines - a.lines).slice(0, 5)
  console.log('最长 5 页：')
  for (const p of longest) console.log(`  ${String(p.lines).padStart(4)} 行  ${p.page}`)
  console.log('')
}
