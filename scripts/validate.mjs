#!/usr/bin/env node
/**
 * 云端大模型推理手册 · 文档校验器
 *
 * 零依赖，Node >= 18。用法：
 *   node scripts/validate.mjs            # 人读报告，error 时退出码 1
 *   node scripts/validate.mjs --json     # 机器可读
 *   node scripts/validate.mjs --strict   # warn 也算失败
 *
 * 规则编号与 rules/05-validation.md 一一对应；级别可在 harness.config.json 覆盖。
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseSidebar, comparePos } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CFG_PATH = join(ROOT, 'harness.config.json')
const CFG = JSON.parse(readFileSync(CFG_PATH, 'utf8'))

const ARGS = process.argv.slice(2)
const JSON_OUT = ARGS.includes('--json')
const STRICT = ARGS.includes('--strict')

/* ------------------------------------------------------------------ 基础工具 */

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (p.endsWith('.mdx')) out.push(p)
  }
  return out
}

const rel = (p) => relative(ROOT, p).split('\\').join('/')

/** Vocs/GitHub 风格 slug：小写 → 去标点 → 空格转连字符 */
const slugify = (text, seen = new Map()) => {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
  const n = seen.get(base) ?? 0
  seen.set(base, n + 1)
  return n === 0 ? base : `${base}-${n}`
}

/** 标题/标题文本归一化，用于比较 H1 与 frontmatter title */
const normalizeTitle = (s = '') =>
  s
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/第\s*\d+\s*章/g, '')
    .replace(/[\s·・:：,，.。、/|—-]/g, '')
    .toLowerCase()

/** 去掉行内代码、链接目标，保留可见文本（链接整体用空格包围，避免与前字形成假阳性） */
const visibleText = (line) =>
  line
    .replace(/`[^`]*`/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, ' $1 ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' $1 ')

/* ------------------------------------------------------------------ 结果收集 */

const DEFAULT_SEVERITY = {
  'IA-001': 'error', 'IA-002': 'error', 'IA-003': 'error', 'IA-004': 'warn', 'IA-005': 'warn',
  'CT-001': 'error', 'CT-002': 'warn', 'CT-003': 'warn', 'CT-004': 'warn', 'CT-005': 'warn',
  'SRC-001': 'error', 'SRC-002': 'error', 'SRC-003': 'warn', 'SRC-004': 'warn', 'SRC-005': 'warn',
  'FMT-001': 'error', 'FMT-002': 'error', 'FMT-003': 'warn', 'FMT-004': 'error', 'FMT-005': 'warn',
  'VAL-001': 'warn', 'VAL-002': 'warn',
}

const severityOf = (id) => CFG.rules?.[id] ?? DEFAULT_SEVERITY[id] ?? 'warn'
const isIgnored = (file, rule) =>
  (CFG.ignore ?? []).some((entry) => {
    const [f, r] = entry.split('#')
    return (!f || f === file) && (!r || r === rule)
  })

const findings = []
const add = (rule, file, line, msg) => {
  if (isIgnored(file, rule)) return
  findings.push({ rule, severity: severityOf(rule), file, line, message: msg })
}

/* ------------------------------------------------------------------ 读取页面 */

const pagesDir = join(ROOT, CFG.pagesDir)
const files = walk(pagesDir).sort()

/* --- 侧边栏（权威命名与顺序）：先解析，供页面类型判定使用 --- */
const sidebarConfigPath = join(ROOT, CFG.sidebarConfig)
const sidebarConfig = readFileSync(sidebarConfigPath, 'utf8')
const { groups: sidebarGroups, entries: sidebarEntries } = parseSidebar(sidebarConfig)
const sidebarLinks = [...sidebarEntries.keys()]
const sidebarSet = new Set(sidebarLinks)

/** route: 去掉 .mdx；目录内的 index.mdx 映射到目录本身 */
const routeOf = (file) => {
  let r = '/' + relative(pagesDir, file).split('\\').join('/').replace(/\.mdx$/, '')
  if (r.endsWith('/index')) r = r.slice(0, -'/index'.length)
  return r || '/'
}

const pages = new Map() // route -> page

for (const file of files) {
  const raw = readFileSync(file, 'utf8')
  const lines = raw.split('\n')
  const relPath = rel(file)

  /* --- frontmatter --- */
  let frontmatter = {}
  let bodyStart = 0
  if (lines[0]?.trim() === '---') {
    const end = lines.indexOf('---', 1)
    if (end > 0) {
      for (const l of lines.slice(1, end)) {
        const m = l.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
        if (m) frontmatter[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
      }
      bodyStart = end + 1
    }
  }
  if (bodyStart === 0) add('FMT-001', relPath, 1, '缺少 frontmatter（--- 包裹的 YAML 头）')
  else {
    if (!frontmatter.title) add('FMT-001', relPath, 1, 'frontmatter 缺少 title')
    if (!frontmatter.description) add('FMT-001', relPath, 1, 'frontmatter 缺少 description')
    if (!frontmatter.sidebar_position) add('FMT-001', relPath, 1, 'frontmatter 缺少 sidebar_position')
    const maxDesc = CFG.thresholds?.maxDescriptionLength ?? 120
    if (frontmatter.description && frontmatter.description.length > maxDesc) {
      add('FMT-001', relPath, 2, `description 过长（${frontmatter.description.length} > ${maxDesc}），影响搜索与 SEO 摘要`)
    }
  }

  /* --- 逐行扫描 --- */
  const headings = [] // {level, text, line, slug}
  const slugSeen = new Map()
  const links = [] // {text, target, line}
  const tables = [] // {line, headerCells, rows:[{line, cells}]}
  const fences = [] // {line, lang, closed}
  const codeSpans = new Set() // 代码块内的行号（1-based）
  const claims = [] // {line, text} 性能/收益类断言
  const versionSensitive = [] // {line, text} 版本敏感项
  const fillerHits = [] // {line, word}

  let inFence = false
  let fenceLang = ''
  let fenceStart = 0

  lines.forEach((line, idx) => {
    const n = idx + 1
    const fence = line.match(/^\s*```(.*)$/)
    if (fence) {
      if (!inFence) {
        inFence = true
        fenceLang = fence[1].trim()
        fenceStart = n
      } else {
        fences.push({ line: fenceStart, lang: fenceLang, closed: true })
        inFence = false
        fenceLang = ''
      }
      codeSpans.add(n)
      return
    }
    if (inFence) {
      codeSpans.add(n)
      return
    }

    const body = visibleText(line)

    /* 标题 */
    const h = line.match(/^(#{1,6})\s+(.*)$/)
    if (h) {
      headings.push({ level: h[1].length, text: h[2].trim(), line: n, slug: slugify(h[2], slugSeen) })
    }

    /* 链接 */
    for (const m of line.matchAll(/(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      links.push({ text: m[2], target: m[3], line: n, image: m[1] === '!' })
    }

    /* 表格 */
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const cells = splitRow(line)
      if (!tables.length || tables[tables.length - 1].end < n - 1) {
        tables.push({ start: n, end: n, header: cells, rows: [] })
      }
      const t = tables[tables.length - 1]
      t.end = n
      if (t.rows.length === 0 && cells.every((c) => /^:?-{2,}:?$/.test(c))) return // 分隔行
      if (t.rows.length === 0) t.header = cells
      else t.rows.push({ line: n, cells })
    }

    /* 断言与版本敏感项 */
    const CLAIM_RE =
      /(提升|降低|减少|增加|节省|下降|提高|加速|提速|缩减|省下|翻倍)[^。；\n]{0,20}?[0-9]+(\.[0-9]+)?\s*(%|％|倍|x|×)/i
    const CLAIM_TIME_RE = /(从|由)[^。；\n]{0,18}?[0-9]+(\.[0-9]+)?\s*(ms|s\b|秒|分钟|小时)/i
    const CLAIM_METRIC_RE =
      /(延迟|耗时|吞吐|TTFT|ITL|goodput|显存占用|成本|命中率|成功率)[^。；\n]{0,12}?[0-9]+(\.[0-9]+)?\s*(ms|s\b|秒|%|％|倍|GB|TB)/i
    // 示例性阈值、假设、目标值不算性能断言
    const CLAIM_EXCLUDE = /(例如|比如|目标|阈值|建议|假设|示例|量级|不低于|不高于|≤|≥|如 ITL|如 TTFT)/
    // 已经归因到一手来源的行不算"无口径"
    const CLAIM_ATTRIBUTED = /(据|来自|出自|公开|官方|论文|报告|实测|测量|基准|README)/
    const isClaim =
      (CLAIM_RE.test(body) || CLAIM_TIME_RE.test(body) || CLAIM_METRIC_RE.test(body)) &&
      !CLAIM_EXCLUDE.test(body) &&
      !CLAIM_ATTRIBUTED.test(body)
    if (isClaim) {
      claims.push({ line: n, text: body.trim() })
    }
    if (/(--[a-z][\w-]+)|(建议设置)/i.test(line)) {
      versionSensitive.push({ line: n, text: body.trim() })
    }

    /* 空话 */
    for (const word of CFG.fillerWords ?? []) {
      if (body.includes(word)) fillerHits.push({ line: n, word })
    }
  })

  if (inFence) {
    fences.push({ line: fenceStart, lang: fenceLang, closed: false })
    add('FMT-002', relPath, fenceStart, '代码围栏未闭合（``` 数量为奇数）')
  }

  /* --- 结构类规则 --- */
  const h1s = headings.filter((h) => h.level === 1)
  if (h1s.length !== 1) add('CT-001', relPath, h1s[0]?.line ?? 1, `H1 数量 = ${h1s.length}（应恰好 1 个）`)

  if (h1s.length === 1 && frontmatter.title) {
    const a = normalizeTitle(h1s[0].text)
    const b = normalizeTitle(frontmatter.title)
    if (a !== b) {
      const kind = a.startsWith(b) || b.startsWith(a) ? '（标题不完整，建议取全称）' : ''
      add('CT-002', relPath, h1s[0].line, `H1 与 frontmatter title 不一致${kind}：H1「${h1s[0].text}」 vs title「${frontmatter.title}」`)
    }
  }

  for (let i = 1; i < headings.length; i++) {
    const jump = headings[i].level - headings[i - 1].level
    if (jump > (CFG.thresholds?.maxHeadingJump ?? 1)) {
      add('CT-003', relPath, headings[i].line, `标题层级跳跃：h${headings[i - 1].level} → h${headings[i].level}`)
    }
  }

  for (const hit of fillerHits) {
    add('CT-004', relPath, hit.line, `空话/填充词：「${hit.word}」`)
  }

  /* 中英/中数之间缺空格（排除链接目标与行内代码） */
  for (const [idx, line] of lines.entries()) {
    if (codeSpans.has(idx + 1)) continue
    const body = visibleText(line)
    const m = body.match(/[\p{Script=Han}][A-Za-z0-9]|[A-Za-z0-9][\p{Script=Han}]/gu)
    if (m) add('CT-005', relPath, idx + 1, `中英文/数字之间缺空格：${m.join(' ')}`)
  }

  /* 代码块语言标注 */
  for (const f of fences) {
    if (!f.lang) add('FMT-003', relPath, f.line, '代码块缺少语言标注（如 ```bash / ```python / ```text）')
  }

  /* MDX 敏感字符 */
  for (const [idx, line] of lines.entries()) {
    if (codeSpans.has(idx + 1)) continue
    const body = visibleText(line)
    if (/[{}]/.test(body)) add('FMT-004', relPath, idx + 1, '代码块外出现 { 或 } （MDX 会当作表达式解析）')
    const jsx = body.match(/<\/?[A-Za-z][A-Za-z0-9]*(\s[^<>]*)?\/?>/g)
    if (jsx) add('FMT-004', relPath, idx + 1, `代码块外出现 JSX 标签：${jsx.join(' ')}（MDX 会当作组件解析）`)
  }

  /* 表格列数 */
  for (const t of tables) {
    const expected = t.header.length
    for (const row of t.rows) {
      if (row.cells.length !== expected) {
        add('FMT-005', relPath, row.line, `表格列数不一致：表头 ${expected} 列，本行 ${row.cells.length} 列`)
      }
    }
  }

  /* 页面过薄 */
  const minLines = CFG.thresholds?.minLines ?? 40
  if (lines.length < minLines) add('IA-005', relPath, 1, `页面过薄（${lines.length} 行 < ${minLines} 行），疑似占位空页`)

  /* 目录归属 */
  const isSiteIndex = relPath === `${CFG.pagesDir}/index.mdx`
  if (!isSiteIndex && !CFG.knownDirs.some((d) => relPath.startsWith(`${CFG.pagesDir}/${d}/`))) {
    add('IA-003', relPath, 1, `页面不在已知目录：${relPath}`)
  }

  /* 必备章节 */
  const profile = matchProfile(relPath, frontmatter.title)
  const h2s = new Set(headings.filter((h) => h.level === 2).map((h) => h.text))
  for (const section of profile.requiredSections ?? []) {
    if (!h2s.has(section)) {
      add('IA-004', relPath, 1, `缺少必备章节「${section}」（页面类型：${profile.id}）`)
    }
  }
  /* 参考资料条目格式：允许多个链接用 ｜ 排在同一行，也允许纯文字条目 */
  const refIdx = headings.findIndex((h) => h.level === 2 && h.text === '参考资料')
  if (refIdx >= 0) {
    const next = headings.find((h) => h.level === 2 && h.line > headings[refIdx].line)
    const end = next ? next.line : lines.length
    for (let n = headings[refIdx].line + 1; n < end; n++) {
      const l = lines[n - 1]?.trim()
      if (!l) continue
      if (!/^-\s+/.test(l)) {
        add('SRC-003', relPath, n, `参考资料条目应以 "- " 开头：${l.slice(0, 60)}`)
        continue
      }
      const body = l.replace(/^-\s+/, '')
      if (!body.includes('[')) continue // 纯文字引用，允许
      const chunks = body.split('｜').map((c) => c.trim()).filter(Boolean)
      const ok = chunks.every((c) => /^\[[^\]]+\]\([^)]+\)(（[^）]*）)?$/.test(c))
      if (!ok) {
        add('SRC-003', relPath, n, `参考资料条目格式不合规（应为 "- [标题](url)"，多个条目可用 ｜ 分隔）：${l.slice(0, 60)}`)
      }
    }
  }

  /* 性能数字口径 */
  const caliberMarkers = CFG.caliberMarkers ?? []
  const hasCaliber = caliberMarkers.some((m) => raw.includes(m))
  if (claims.length > 0 && !hasCaliber) {
    add('SRC-004', relPath, claims[0].line, `页面含 ${claims.length} 处性能/收益断言，但全页没有口径标注（${caliberMarkers.join(' / ')}）`)
  }

  /* 版本敏感标注 */
  const versionMarkers = CFG.versionMarkers ?? []
  const hasVersionNote = versionMarkers.some((m) => raw.includes(m))
  if (versionSensitive.length > 0 && !hasVersionNote) {
    add('SRC-005', relPath, versionSensitive[0].line, `页面含 ${versionSensitive.length} 处版本敏感项，但没有「以官方文档为准」类标注`)
  }

  pages.set(routeOf(file), {
    file: relPath,
    abs: file,
    route: routeOf(file),
    title: frontmatter.title ?? '',
    sidebarPosition: frontmatter.sidebar_position,
    frontmatter,
    headings,
    links,
    tables,
    fences,
    claims,
    versionSensitive,
    profile: profile.id,
    lineCount: lines.length,
    raw,
  })
}

/* ------------------------------------------------------------------ 链接与锚点 */

const anchorSet = (page) => new Set(page.headings.map((h) => h.slug))

for (const page of pages.values()) {
  for (const link of page.links) {
    const t = link.target
    if (/^(https?:|mailto:|tel:)/i.test(t)) continue
    if (t.startsWith('#')) {
      const a = decodeURIComponent(t.slice(1))
      if (!anchorSet(page).has(a)) add('SRC-002', page.file, link.line, `页内锚点不存在：${t}`)
      continue
    }
    const [pathPart, anchor] = t.split('#')
    const target = pathPart.startsWith('/')
      ? pathPart
      : ('/' + join(dirname(page.route), pathPart).split('\\').join('/')).replace(/\/{2,}/g, '/')
    const norm = target.replace(/\/$/, '') || '/'
    const dest = pages.get(norm)
    if (!dest) {
      add('SRC-001', page.file, link.line, `站内链接指向不存在的页面：${t}`)
      continue
    }
    if (anchor) {
      const a = decodeURIComponent(anchor)
      if (!anchorSet(dest).has(a)) add('SRC-002', page.file, link.line, `跨页锚点不存在：${t}`)
    }
  }
}

/* ------------------------------------------------------------------ 侧边栏对账 */

for (const page of pages.values()) {
  if (!sidebarSet.has(page.route)) {
    add('IA-001', page.file, 1, `孤儿页：${page.route} 未登记到 ${CFG.sidebarConfig}`)
  }
}
for (const link of sidebarSet) {
  if (!pages.has(link)) {
    add('IA-002', CFG.sidebarConfig, 0, `侧边栏链接无对应页面：${link}`)
  }
}

/* 同一侧边栏分组内 sidebar_position 应递增（按自然序：3.9 < 3.10 < 3.16） */
for (const group of sidebarGroups) {
  const entries = group.items
    .map((it) => ({ link: it.link.replace(/\/$/, '') || '/', pos: pages.get(it.link.replace(/\/$/, '') || '/')?.sidebarPosition }))
    .filter((e) => e.pos !== undefined && e.pos !== '')
  for (let i = 1; i < entries.length; i++) {
    if (comparePos(entries[i].pos, entries[i - 1].pos) < 0) {
      add(
        'VAL-002',
        CFG.sidebarConfig,
        0,
        `侧边栏分组「${group.name}」内 sidebar_position 顺序异常：${entries[i - 1].pos}（${entries[i - 1].link}）→ ${entries[i].pos}（${entries[i].link}）`,
      )
    }
  }
}

/* 部件导言导航表覆盖率 */
for (const page of pages.values()) {
  if (!/^part[1-4]\/index\.mdx$/.test(page.file.replace(`${CFG.pagesDir}/`, ''))) continue
  const part = page.file.match(/part[1-4]/)[0]
  const expected = [...pages.values()]
    .filter((p) => p.file.startsWith(`${CFG.pagesDir}/${part}/`) && !p.file.endsWith('/index.mdx'))
    .map((p) => p.route)
  const listed = new Set(
    page.links.filter((l) => l.target.startsWith(`/${part}/`)).map((l) => l.target.split('#')[0]),
  )
  const missing = expected.filter((r) => !listed.has(r))
  if (missing.length) {
    add('VAL-001', page.file, 1, `导言导航表未覆盖 ${missing.length} 个页面：${missing.join('、')}`)
  }
}

/* ------------------------------------------------------------------ 输出 */

function matchProfile(relPath, title) {
  const path = relPath.replace(`${CFG.pagesDir}/`, '')
  const navText = sidebarEntries.get(routeOf(join(pagesDir, path)))?.text ?? ''

  // 1) 路径优先：站点首页、部件导言、附录、参考
  for (const p of CFG.profiles) {
    if (p.path && new RegExp(p.path).test(path)) return p
  }
  // 2) 侧边栏命名优先（权威）：深挖 / 延伸 / 实战 / 正文章节
  for (const p of CFG.profiles) {
    if (p.nav && new RegExp(p.nav).test(navText)) return p
  }
  // 3) 退回 frontmatter title
  for (const p of CFG.profiles) {
    if (p.title && new RegExp(p.title).test(title ?? '')) return p
  }
  return { id: 'default', requiredSections: [] }
}

function splitRow(line) {
  let s = line.trim()
  s = s.replace(/^\|/, '').replace(/\|$/, '')
  const cells = []
  let cur = ''
  let inCode = false
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue }
    if (ch === '`') { inCode = !inCode; cur += ch; continue }
    if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = ''; continue }
    cur += ch
  }
  cells.push(cur.trim())
  return cells
}

const order = Object.keys(DEFAULT_SEVERITY)
const byRule = {}
for (const f of findings) byRule[f.rule] = (byRule[f.rule] ?? 0) + 1

const errors = findings.filter((f) => f.severity === 'error')
const warns = findings.filter((f) => f.severity === 'warn')
const totalLinks = [...pages.values()].reduce((n, p) => n + p.links.length, 0)
const totalAnchors = [...pages.values()].reduce((n, p) => n + p.links.filter((l) => l.target.includes('#')).length, 0)

if (JSON_OUT) {
  console.log(
    JSON.stringify(
      {
        summary: {
          pages: pages.size,
          links: totalLinks,
          anchors: totalAnchors,
          errors: errors.length,
          warnings: warns.length,
          byRule,
        },
        findings,
      },
      null,
      2,
    ),
  )
} else {
  const line = '─'.repeat(64)
  console.log(`\n《云端大模型推理手册》校验报告  ${new Date().toLocaleString('zh-CN')}`)
  console.log(line)
  console.log(`页面 ${pages.size} · 站内链接 ${totalLinks} · 锚点 ${totalAnchors} · error ${errors.length} · warn ${warns.length}`)
  console.log(line)
  if (!findings.length) console.log('✓ 全部通过')
  for (const [sev, list] of [['error', errors], ['warn', warns]]) {
    if (!list.length) continue
    console.log(`\n${sev === 'error' ? '✗ error' : '⚠ warn'} ${list.length}`)
    for (const f of list.sort((a, b) => a.rule.localeCompare(b.rule) || a.file.localeCompare(b.file) || a.line - b.line)) {
      console.log(`  ${f.rule.padEnd(8)} ${f.file}:${f.line}  ${f.message}`)
    }
  }
  console.log(`\n${line}`)
  console.log('按规则统计：' + order.map((r) => `${r} ${byRule[r] ?? 0}`).join(' · '))
  console.log('规则说明见 rules/05-validation.md\n')
}

process.exit(errors.length || (STRICT && warns.length) ? 1 : 0)
