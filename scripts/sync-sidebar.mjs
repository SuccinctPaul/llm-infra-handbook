#!/usr/bin/env node
/**
 * 导航对账：报告四处导航是否漂移
 *   1. vocs.config.ts 的 sidebar（权威）
 *   2. 各 partN/index.mdx 的「章节导航」表
 *   3. 附录 F（code-mapping）的代码目录登记
 *   4. structure.md 的篇目清单
 *
 * 用法：
 *   node scripts/sync-sidebar.mjs --check    # 只报告，不改
 *   node scripts/sync-sidebar.mjs --fix-nav  # 自动补「章节导航」表缺失行
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CFG = JSON.parse(readFileSync(join(ROOT, 'harness.config.json'), 'utf8'))
const MODE = process.argv.includes('--fix-nav') ? 'fix-nav' : 'check'

const pagesDir = join(ROOT, CFG.pagesDir)

/* -------------------------------------------------- 采集 */

function collect(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) collect(p, out)
    else if (p.endsWith('.mdx')) out.push(p)
  }
  return out
}

const files = collect(pagesDir).sort()
const routeOf = (file) => {
  let r = '/' + file.replace(pagesDir + '/', '').replace(/\.mdx$/, '')
  if (r.endsWith('/index')) r = r.slice(0, -'/index'.length)
  return r || '/'
}

const config = readFileSync(join(ROOT, CFG.sidebarConfig), 'utf8')
const sidebar = new Map()
for (const m of config.matchAll(/\{[^{}]*?text:\s*'([^']*)'[^{}]*?link:\s*'([^']*)'[^{}]*?\}/g)) {
  if (!m[2].startsWith('/')) continue
  sidebar.set(m[2] === '/' ? '/' : m[2].replace(/\/$/, ''), m[1])
}

const problems = []
const note = (where, msg) => problems.push({ where, msg })

/* -------------------------------------------------- 1. sidebar ↔ 页面 */

for (const file of files) {
  const route = routeOf(file)
  if (!sidebar.has(route)) note('sidebar', `孤儿页：${route}（${file.replace(ROOT + '/', '')}）未登记`)
}
for (const route of sidebar.keys()) {
  const exists = files.some((f) => routeOf(f) === route)
  if (!exists) note('sidebar', `悬空链接：${route} 没有对应页面`)
}

/* -------------------------------------------------- 2. 部件导言导航表 */

const partIndexes = files.filter((f) => /part[1-4]\/index\.mdx$/.test(f))
for (const idxFile of partIndexes) {
  const part = idxFile.match(/part[1-4]/)[0]
  const text = readFileSync(idxFile, 'utf8')
  const expected = files
    .filter((f) => f.includes(`/${part}/`) && !f.endsWith('/index.mdx'))
    .map((f) => routeOf(f))
  const listed = new Set(
    [...text.matchAll(/\[([^\]]*)\]\((\/[^)#\s]+)(#[^)]*)?\)/g)].map((m) => m[2]),
  )
  const missing = expected.filter((r) => !listed.has(r))
  const extra = [...listed].filter((r) => r.startsWith(`/${part}/`) && !expected.includes(r))

  if (missing.length) {
    note('章节导航', `${part} 导言缺少 ${missing.length} 个页面：${missing.join('、')}`)
    if (MODE === 'fix-nav') {
      const rows = missing
        .map((r) => {
          const f = files.find((x) => routeOf(x) === r)
          const t = readFileSync(f, 'utf8')
          const ttl = (t.match(/^title:\s*(.+)$/m) ?? [, r])[1].trim()
          return `| ${ttl} | [${r}](${r}) |`
        })
        .join('\n')
      // 在「章节导航」小节内，最后一个表格行之后插入
      const secStart = text.indexOf('## 章节导航')
      let patched = false
      let newText = text
      if (secStart >= 0) {
        const secEnd = text.indexOf('\n## ', secStart + 5)
        const section = text.slice(secStart, secEnd > 0 ? secEnd : text.length)
        const secLines = section.split('\n')
        let lastRow = -1
        for (let i = 0; i < secLines.length; i++) {
          if (/^\|.*\|\s*$/.test(secLines[i])) lastRow = i
        }
        if (lastRow >= 0) {
          secLines.splice(lastRow + 1, 0, ...rows.split('\n'))
          newText = text.slice(0, secStart) + secLines.join('\n') + (secEnd > 0 ? text.slice(secEnd) : '')
          patched = true
        }
      }
      if (patched) {
        writeFileSync(idxFile, newText)
        console.log(`✓ 已补 ${part} 导言导航 ${missing.length} 行`)
      } else {
        console.log(`⚠ 无法自动定位 ${part} 导言的「章节导航」表，请手动补`)
      }
    }
  }
  for (const e of extra) note('章节导航', `${part} 导言导航表指向了不存在的页面：${e}`)
}

/* -------------------------------------------------- 3. 附录 F 代码目录登记 */

const infos = []
const codeMapping = join(pagesDir, 'appendix', 'code-mapping.mdx')
if (existsSync(codeMapping)) {
  const text = readFileSync(codeMapping, 'utf8')
  const dirs = [...text.matchAll(/`(code\/[a-z0-9-]+)`/g)].map((m) => m[1])
  for (const d of new Set(dirs)) {
    if (!existsSync(join(ROOT, d))) {
      infos.push(`附录 F 登记的代码目录尚未创建（规划中）：${d}`)
    }
  }
}

/* -------------------------------------------------- 4. structure.md 篇目漂移 */

const structurePath = join(ROOT, 'structure.md')
if (existsSync(structurePath)) {
  const text = readFileSync(structurePath, 'utf8')
  const chapters = [...text.matchAll(/####\s*第\s*(\d+)\s*章\s*(.+)/g)].map((m) => ({
    no: Number(m[1]),
    name: m[2].trim(),
  }))
  const pageTitles = files.map((f) => readFileSync(f, 'utf8').match(/^title:\s*(.+)$/m)?.[1]?.trim() ?? '')
  for (const ch of chapters) {
    const hit = pageTitles.some((t) => t.includes(`第 ${ch.no} 章`) && t.includes(ch.name.split(/[：:（(]/)[0].trim()))
    if (!hit) note('structure.md', `规划里的第 ${ch.no} 章「${ch.name}」还没有对应页面`)
  }
}

/* -------------------------------------------------- 输出 */

console.log(`\n导航对账：sidebar ${sidebar.size} 项 · 页面 ${files.length} 页`)
if (infos.length) {
  console.log(`ℹ ${infos.length} 条提示（不计入漂移）`)
  for (const i of infos.slice(0, 5)) console.log(`  · ${i}`)
  if (infos.length > 5) console.log(`  · …其余 ${infos.length - 5} 条同理`)
  console.log('')
}
if (!problems.length) {
  console.log('✓ 四处导航一致\n')
  process.exit(0)
}
console.log(`⚠ 发现 ${problems.length} 处漂移\n`)
for (const p of problems) console.log(`  [${p.where}] ${p.msg}`)
console.log('')
process.exit(1)
