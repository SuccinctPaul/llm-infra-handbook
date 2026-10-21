/**
 * harness 公共工具：侧边栏解析、sidebar_position 自然序、页面收集。
 * 三个脚本共用，保证同一套解析逻辑，避免各处正则漂移。
 */

import { readdirSync, statSync } from 'node:fs'

/**
 * sidebar_position 用「部分号.序号」表示，序号是整数序列而不是小数
 * （3.9 < 3.10 < 3.16），所以必须按分段整数比较，不能用 Number 直接比。
 */
export const posParts = (v) => String(v).split('.').map((n) => Number(n) || 0)

export function comparePos(a, b) {
  const A = posParts(a)
  const B = posParts(b)
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const x = A[i] ?? 0
    const y = B[i] ?? 0
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

/** 序号 +1：3.16 → 3.17 */
export function nextPos(v) {
  const p = posParts(v)
  p[p.length - 1] = (p[p.length - 1] ?? 0) + 1
  return p.join('.')
}

/**
 * 解析 vocs.config.ts 的 sidebar。
 * 返回 { groups: [{name, items:[{text,link}]}], entries: Map<route,{text}> }
 *
 * 只解析 `sidebar:` 段——topNav 里也有 text/link 结构，不能混进来。
 */
export function parseSidebar(configText) {
  const lines = configText.split('\n')
  const start = lines.findIndex((l) => /^\s*sidebar:\s*\[\s*$/.test(l))
  const sidebarLines = start >= 0 ? lines.slice(start + 1) : lines

  const groups = []
  const entries = new Map()
  let pending = null // 等待 items: [ 的分组
  let current = null // 正在收集条目的分组
  let topLevel = null // sidebar 数组顶层的单项（如 { text: '首页', link: '/' }）

  for (const line of sidebarLines) {
    const groupHead = line.match(/^\s*text:\s*'([^']*)',\s*$/)
    const itemsHead = line.match(/^\s*items:\s*\[\s*$/)
    const item = line.match(/\{[^{}]*?text:\s*'([^']*)'[^{}]*?link:\s*'([^']*)'[^{}]*?\}/)
    const groupEnd = line.match(/^\s*\],?\s*$/)

    if (groupHead && !current) {
      pending = { name: groupHead[1], items: [] }
      groups.push(pending)
      continue
    }
    if (itemsHead && pending) {
      current = pending
      pending = null
      continue
    }
    if (groupEnd && current) {
      current = null
      continue
    }
    if (item) {
      const [, text, link] = item
      const target = current ?? (topLevel ??= { name: '（顶层）', items: [] })
      if (!current && !groups.includes(topLevel)) groups.push(topLevel)
      target.items.push({ text, link })
      if (link.startsWith('/')) entries.set(link === '/' ? '/' : link.replace(/\/$/, ''), { text })
    }
  }
  return { groups, entries }
}

/** 递归收集 .mdx 文件 */
export function collectPages(pagesDir) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = `${dir}/${name}`
      if (statSync(p).isDirectory()) walk(p)
      else if (p.endsWith('.mdx')) out.push(p)
    }
  }
  walk(pagesDir)
  return out.sort()
}

/** 路由 = 路径去掉 .mdx；目录内 index.mdx 映射到目录本身 */
export function routeOf(file, pagesDir) {
  let r = '/' + file.replace(pagesDir + '/', '').replace(/\.mdx$/, '')
  if (r.endsWith('/index')) r = r.slice(0, -'/index'.length)
  return r || '/'
}
