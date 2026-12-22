#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const pagesRoot = path.join(root, 'src', 'pages')
const publicDiagrams = path.join(root, 'public', 'diagrams')
const distRoot = path.join(root, 'dist', 'public')

function walk(dir, predicate) {
  if (!fs.existsSync(dir)) return []
  const result = []
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name)
    const stat = fs.statSync(file)
    if (stat.isDirectory()) result.push(...walk(file, predicate))
    else if (predicate(file)) result.push(file)
  }
  return result
}

const diagrams = walk(publicDiagrams, (file) => file.endsWith('.svg'))
if (diagrams.length === 0) {
  throw new Error('public/diagrams 中没有 SVG 图表')
}

for (const file of diagrams) {
  const svg = fs.readFileSync(file, 'utf8')
  const rootTag = svg.match(/<svg\b[^>]*>/i)?.[0]
  if (!rootTag) throw new Error(`SVG 缺少根元素：${path.relative(root, file)}`)
  if (!/\bviewBox\s*=/.test(rootTag)) {
    throw new Error(`SVG 缺少 viewBox，可能导致响应式缩放异常：${path.relative(root, file)}`)
  }
  if (!/<\/svg>\s*$/i.test(svg)) {
    throw new Error(`SVG 没有正常闭合：${path.relative(root, file)}`)
  }
}

const pages = walk(pagesRoot, (file) => file.endsWith('.mdx'))
const sourceRefs = []
for (const page of pages) {
  const text = fs.readFileSync(page, 'utf8')
  for (const match of text.matchAll(/!\[[^\]]*\]\(([^)]+\.svg)(?:\s+[^)]*)?\)/g)) {
    const ref = match[1]
    if (!ref.includes('diagrams/')) continue
    const basename = ref.slice(ref.lastIndexOf('diagrams/') + 'diagrams/'.length)
    const target = path.join(publicDiagrams, basename)
    if (!fs.existsSync(target)) {
      throw new Error(`页面引用了不存在的图：${path.relative(root, page)} -> ${ref}`)
    }
    sourceRefs.push({ page, ref })
  }
}

if (fs.existsSync(distRoot)) {
  const htmls = walk(distRoot, (file) => file.endsWith('.html'))
  for (const html of htmls) {
    const text = fs.readFileSync(html, 'utf8')
    for (const match of text.matchAll(/(?:src|href)=["']([^"']*diagrams\/[^"']+\.svg)["']/g)) {
      const ref = match[1]
      const target = path.resolve(path.dirname(html), ref)
      if (!fs.existsSync(target)) {
        throw new Error(`构建页面引用了不存在的图：${path.relative(root, html)} -> ${ref}`)
      }
    }
  }
  console.log(`✓ diagrams：${diagrams.length} 个 SVG，${sourceRefs.length} 个源码引用，构建产物路径全部可解析`)
} else {
  console.log(`✓ diagrams：${diagrams.length} 个 SVG，${sourceRefs.length} 个源码引用，源文件路径全部可解析`)
}
