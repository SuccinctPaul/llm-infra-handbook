#!/usr/bin/env node
/**
 * 页面脚手架：按模板生成页面，并把条目插入 vocs.config.ts 的侧边栏。
 *
 * 用法：
 *   node scripts/new-page.mjs <part> <slug> "标题"
 *   node scripts/new-page.mjs part3 quota-management "延伸 · 配额与准入治理"
 *   node scripts/new-page.mjs part1 my-topic "第 7 章 · 新主题" --dry-run
 *
 * part 取值：introduction | part1..part4 | reference | appendix
 */

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSidebar, comparePos, nextPos } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CFG = JSON.parse(readFileSync(join(ROOT, 'harness.config.json'), 'utf8'))

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const positional = args.filter((a) => !a.startsWith('--'))
const [part, slug, rawTitle] = positional

if (!part || !slug || !rawTitle) {
  console.error(`用法：node scripts/new-page.mjs <part> <slug> "标题" [--dry-run]
  part: ${CFG.knownDirs.join(' | ')}`)
  process.exit(2)
}

if (!CFG.knownDirs.includes(part)) {
  console.error(`✗ 未知的 part「${part}」，可选：${CFG.knownDirs.join(' | ')}`)
  process.exit(2)
}

if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
  console.error(`✗ slug「${slug}」必须是 kebab-case 英文（^[a-z0-9]+(-[a-z0-9]+)*$）`)
  process.exit(2)
}

const title = rawTitle
const target = join(ROOT, CFG.pagesDir, part, `${slug}.mdx`)

if (existsSync(target)) {
  console.error(`✗ 页面已存在：${CFG.pagesDir}/${part}/${slug}.mdx`)
  process.exit(2)
}

/* -------------------------------------------------- 选模板 */

const isIndex = /^导言/.test(title)

const templateFile = isIndex
  ? join(ROOT, 'templates', 'part-index.mdx')
  : join(ROOT, 'templates', 'page.mdx')

const base = readFileSync(templateFile, 'utf8')

/* -------------------------------------------------- sidebar_position */

/** 该组内已有页面的最大 sidebar_position（自然序），新页接在后面 */
function nextPosition(partDir) {
  let max = null
  if (existsSync(partDir)) {
    for (const name of readdirSync(partDir)) {
      if (!name.endsWith('.mdx')) continue
      const t = readFileSync(join(partDir, name), 'utf8')
      const m = t.match(/^sidebar_position:\s*([\d.]+)/m)
      if (m && (max === null || comparePos(m[1], max) > 0)) max = m[1]
    }
  }
  return max === null ? '0.1' : nextPos(max)
}

/* -------------------------------------------------- 生成页面 */

const description = '一句话摘要：写清这页解决什么问题、读完能做什么。'

const body = base
  .replace(/^title:.*$/m, `title: ${title}`)
  .replace(/^description:.*$/m, `description: ${description}`)
  .replace(/^sidebar_position:.*$/m, 'sidebar_position: __POS__')
  .replace(/^# .*$/m, `# ${title}`)

const configPath = join(ROOT, CFG.sidebarConfig)
let config = readFileSync(configPath, 'utf8')

/* 找到该 part 所属的侧边栏分组（按已存在的 /<part>/ 链接判断），再把新条目插到组末 */
const { groups } = parseSidebar(config)
const group = groups.find((g) => g.items.some((it) => it.link.startsWith(`/${part}/`)))
if (!group) {
  console.error(`✗ 在 ${CFG.sidebarConfig} 里找不到「/${part}/」所属的侧边栏分组，请手动添加条目`)
  process.exit(1)
}

const partDir = join(ROOT, CFG.pagesDir, part)
const pos = nextPosition(existsSync(partDir) ? partDir : join(ROOT, CFG.pagesDir))
const entry = `        { text: '${title}', link: '/${part}/${slug}' },`

/* 按行定位分组头 → items 起始 → items 结束，插入到结束前 */
const cfgLines = config.split('\n')
const groupIdx = cfgLines.findIndex((l) => l.trim() === `text: '${group.name}',`)
if (groupIdx < 0) {
  console.error(`✗ 找不到侧边栏分组头：${group.name}`)
  process.exit(1)
}
const itemsIdx = cfgLines.findIndex((l, i) => i > groupIdx && /^\s*items:\s*\[\s*$/.test(l))
const closeIdx = cfgLines.findIndex((l, i) => i > itemsIdx && /^\s*\],?\s*$/.test(l))
if (itemsIdx < 0 || closeIdx < 0) {
  console.error(`✗ 无法定位侧边栏分组「${group.name}」的 items 区间`)
  process.exit(1)
}
cfgLines.splice(closeIdx, 0, entry)
const newConfig = cfgLines.join('\n')
const page = body.replace('__POS__', pos)

if (dryRun) {
  console.log('--- 预览（未写入）---')
  console.log(`页面：${CFG.pagesDir}/${part}/${slug}.mdx    sidebar_position: ${pos}`)
  console.log(`侧边栏条目：{ text: '${title}', link: '/${part}/${slug}' },`)
  console.log('--- 页面开头 ---')
  console.log(page.split('\n').slice(0, 12).join('\n'))
  process.exit(0)
}

writeFileSync(target, page)
writeFileSync(configPath, newConfig)

console.log(`✓ 已创建 ${CFG.pagesDir}/${part}/${slug}.mdx（sidebar_position: ${pos}）`)
console.log(`✓ 已插入侧边栏：${group.name} → ${title}`)
console.log('')
console.log('接下来：')
console.log(`  1. 按 rules/01-architecture.md 的骨架补内容`)
console.log(`  2. 在 src/pages/${part}/index.mdx 的「章节导航」表加一行`)
console.log(`  3. node scripts/validate.mjs`)
