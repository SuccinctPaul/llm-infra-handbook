#!/usr/bin/env node
// new-page.mjs — scaffold a new page from templates/page.mdx.
//
//   node scripts/new-page.mjs <profile> <slug> [--title "标题"] [--dir sub/dir]
//
// The template lives in the kit and is shared by this script and the
// write-page skill — one copy, no divergence.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs"
import { join, resolve, dirname } from "node:path"
import { loadHarness, KIT_ROOT } from "./lib/harness.mjs"

const argv = process.argv.slice(2)
const args = argv.filter((a) => !a.startsWith("--"))
const flag = (name, dflt = null) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : dflt
}

const [profileArg, slug] = args
if (!profileArg || !slug) {
  console.error("用法: node scripts/new-page.mjs <profile> <slug> [--title 标题] [--dir sub/dir]")
  console.error("可用 profile:", Object.keys(loadHarness(process.cwd()).config.pageTypes || {}).join(", "))
  process.exit(2)
}

const { root, config } = loadHarness(process.cwd())
const types = config.pageTypes || {}
const profile = types[profileArg]
if (!profile) {
  console.error(`未知 profile: ${profileArg}\n可用: ${Object.keys(types).join(", ")}`)
  process.exit(2)
}

const title = flag("title", slug)
const dir = flag("dir", "")
const ext = profile.extension || ".mdx"
const contentDir = resolve(root, config.contentDir)
const target = join(contentDir, dir, `${slug}${ext}`)

if (existsSync(target)) {
  console.error(`已存在，未覆盖: ${target}`)
  process.exit(1)
}

// Template resolution, most specific first:
//   1. <repo>/templates/<profile>.mdx      — repo-local override
//   2. <kit>/templates/<profile>.mdx       — profile-specific kit template
//   3. <kit>/templates/page.mdx            — the default
// One copy of each template: new-page.mjs and the write-page skill share it.
let templatePath = join(KIT_ROOT, "templates", "page.mdx")
const tplExt = ext === ".mdx" ? ".mdx" : ".md"
const localTpl = join(root, config.templatesDir || "templates", `${profileArg}${tplExt}`)
const kitTpl = join(KIT_ROOT, "templates", `${profileArg}${tplExt}`)
if (existsSync(localTpl)) templatePath = localTpl
else if (existsSync(kitTpl)) templatePath = kitTpl

let body = readFileSync(templatePath, "utf8")

const route = "/" + [dir, slug].filter(Boolean).join("/")
body = body
  .replace(/\{\{\s*title\s*\}\}/g, title)
  .replace(/\{\{\s*profile\s*\}\}/g, profileArg)
  .replace(/\{\{\s*route\s*\}\}/g, route)
  .replace(/\{\{\s*date\s*\}\}/g, new Date().toISOString().slice(0, 10))

// Per-profile extra frontmatter fields.
if (profile.frontmatter && Object.keys(profile.frontmatter).length) {
  const extra = Object.entries(profile.frontmatter)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n")
  body = body.replace(/^---\n/, `---\n${extra}\n`)
}

mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, body, "utf8")

console.log(`已创建: ${target}`)
console.log(`route:  ${route}`)
console.log(`\n下一步:`)
console.log(`  1. 编辑内容`)
console.log(`  2. 登记 sidebar（${config.sidebarConfig}）—— 漏登记 = ARC-002`)
console.log(`  3. npm run check`)
