#!/usr/bin/env node
// check-mdx.mjs — MDX 语法隐患静态检查（零依赖，Node >= 18）
//
// 背景：MDX 会把散文中的 `<` + 字母/数字/$/_ 当作 JSX 标签起始，
// 例如 "GPU 利用率低（<40%）" 会让 vocs dev 在构建搜索索引时直接崩溃，
// 且报错不带文件名（只有 line/column），极难定位。
// 本脚本复现该判定：跳过代码围栏与行内代码，只检查散文区域。
//
//   node scripts/check-mdx.mjs

import { readFileSync } from "node:fs"
import { execSync } from "node:child_process"
import { relative } from "node:path"

const root = process.cwd()
const files = execSync("find src/pages -name \"*.mdx\"", { cwd: root })
  .toString()
  .trim()
  .split("\n")
  .filter(Boolean)

let issues = 0
for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n")
  let inFence = false
  lines.forEach((line, idx) => {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      return
    }
    if (inFence) return
    const stripped = line.replace(/`[^`]*`/g, "") // 行内代码安全
    const m = stripped.match(/<[0-9a-zA-Z$_]/)
    if (m) {
      console.log(`${relative(root, file)}:${idx + 1}: ${line.trim().slice(0, 100)}`)
      issues++
    }
  })
}

if (issues > 0) {
  console.error(`\ncheck-mdx: 发现 ${issues} 处 MDX 隐患（< 后跟字母/数字，需改写为"小于/低于"或放入代码围栏）`)
  process.exit(1)
}
console.log(`check-mdx: OK（${files.length} 个页面，无 MDX 隐患）`)
