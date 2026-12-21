// Rule implementations for the harness validation layer.
// Every rule is registered in RULES below. The registry is the "implementation
// side" of the catalog cross-check (VAL-002): a rule that exists here but is
// absent from .agent/rules/catalog.json is a documentation drift, and vice versa.

import { readFileSync, existsSync } from "node:fs"
import { join, resolve, relative, dirname } from "node:path"
import {
  stripInlineCode,
  visibleText,
  normalizeTitle,
  headingSlugs,
  hasUnclosedFence,
  proseLines,
  headings,
  tableBlocks,
  parseSidebarLinks,
  globToRegExp,
} from "./harness.mjs"

const ok = (ctx, id, file, line, msg, extra = {}) =>
  ctx.add(id, file, line, msg, extra)

// ── ARC ─────────────────────────────────────────────────────────────────────

function arc001(ctx) {
  const dir = resolve(ctx.root, ctx.config.contentDir)
  if (!existsSync(dir)) {
    ctx.add("ARC-001", null, 0, `contentDir 不存在: ${ctx.config.contentDir}`)
  }
}

function arc002(ctx) {
  for (const page of ctx.pages) {
    if (!ctx.sidebarLinks.has(page.route)) {
      ok(ctx, "ARC-002", page.rel, 0, `未登记进 sidebar（构建出来但无人可达）: ${page.route}`)
    }
  }
}

function arc003(ctx) {
  for (const link of ctx.sidebarLinks) {
    if (link === "/" || link === "") continue
    if (!ctx.routes.has(link)) {
      ok(ctx, "ARC-003", ctx.config.sidebarConfig || "vocs.config.ts", 0, `sidebar 链接无对应文件: ${link}`)
    }
  }
}

function arc004(ctx) {
  const byDir = new Map()
  for (const page of ctx.pages) {
    const m = page.rel.match(/^(.*?)chapter-(\d+)\.mdx?$/)
    if (!m) continue
    const dir = m[1]
    if (!byDir.has(dir)) byDir.set(dir, [])
    byDir.get(dir).push({ n: Number(m[2]), rel: page.rel })
  }
  for (const [dir, items] of byDir) {
    items.sort((a, b) => a.n - b.n)
    const nums = items.map((i) => i.n)
    const expected = []
    for (let i = 0; i < nums.length; i++) expected.push(nums[0] + i)
    if (nums.join(",") !== expected.join(",")) {
      ok(ctx, "ARC-004", dir, 0, `章节编号不连续: 实际 [${nums.join(",")}] 应为 [${expected.join(",")}]`)
    }
    const seen = new Set()
    for (const it of items) {
      if (seen.has(it.n)) ok(ctx, "ARC-004", it.rel, 0, `章节编号重复: ${it.n}`)
      seen.add(it.n)
    }
  }
}

function arc005(ctx) {
  const defaults = ctx.config.pageTypes && ctx.config.pageTypes.default
  for (const page of ctx.pages) {
    if (!page.profile) {
      ok(ctx, "ARC-005", page.rel, 0, `未匹配任何 page profile${defaults ? "，已按 default 处理" : ""}`)
    }
  }
}

function arc006_007(ctx) {
  const specRel = ctx.config.structureSpec
  if (!specRel) return
  const specPath = resolve(ctx.root, specRel)
  if (!existsSync(specPath)) {
    ctx.add("ARC-006", specRel, 0, `结构总纲不存在: ${specRel}`)
    return
  }
  const spec = readFileSync(specPath, "utf8")
  const claimed = new Map()
  for (const m of spec.matchAll(/\|[^|\n]*`([^`\n]+\.mdx?)`[^|\n]*\|\s*(\d+)\s*\|/g)) {
    claimed.set(m[1], Number(m[2]))
  }
  for (const [file, lines] of claimed) {
    const abs = resolve(ctx.root, file)
    if (!existsSync(abs)) {
      ok(ctx, "ARC-006", file, 0, `总纲声明的文件不存在（声明 ${lines} 行）`)
      continue
    }
    const actual = readFileSync(abs, "utf8").split("\n").length
    if (actual !== lines) {
      ok(ctx, "ARC-007", file, 0, `行数漂移: 总纲声明 ${lines}，实际 ${actual}`)
    }
  }
}

// 总纲的「章节表」必须与正文逐条对应：正文有而总纲无 = 漏登记（error）；
// 总纲有而正文无 = 待写章节（warn）；标题对不上 = 规范与现实漂移（error）。
// 这条规则是在一次批量重编号事故后补的：文件改了、structure.md 没改，
// 结果正文 30 章与总纲 23 章长期对不上，没有任何门禁发现。
function arc008(ctx) {
  const specRel = ctx.config.structureSpec
  if (!specRel) return
  const specPath = resolve(ctx.root, specRel)
  if (!existsSync(specPath)) return // ARC-006 负责报「总纲不存在」
  const spec = readFileSync(specPath, "utf8")

  // 总纲章节表：| 第 N 章 | 标题 | ... |
  const claimed = new Map()
  for (const line of spec.split("\n")) {
    const m = line.match(/^\|\s*第\s*(\d+)\s*章\s*\|\s*([^|]+?)\s*\|/)
    if (m && !claimed.has(Number(m[1]))) claimed.set(Number(m[1]), m[2].trim())
  }
  if (!claimed.size) return // 总纲没有章节表 → 不适用

  // 正文实际章节：取每个页面的一级标题
  const actual = new Map()
  for (const page of ctx.pages) {
    const h1 = page.text.split("\n").find((l) => /^#\s/.test(l)) ?? ""
    const m = h1.match(/^#\s*第\s*(\d+)\s*章\s*[：:]\s*(.+?)\s*$/)
    if (!m) continue
    actual.set(Number(m[1]), { title: m[2].trim(), rel: page.rel })
  }

  for (const [n, title] of claimed) {
    const a = actual.get(n)
    if (!a) {
      ok(ctx, "ARC-008", specRel, 0, `总纲列出第 ${n} 章，正文还没有这一章（若是待写章节可忽略）`, { severity: "warn" })
    } else if (a.title !== title) {
      ok(ctx, "ARC-008", specRel, 0, `第 ${n} 章标题不一致：总纲「${title}」 vs 正文「${a.title}」`)
    }
  }
  for (const [n, a] of actual) {
    if (!claimed.has(n)) {
      ok(ctx, "ARC-008", specRel, 0, `正文有第 ${n} 章（${a.rel}），总纲章节表里没有`)
    }
  }
}

// ── TXT ─────────────────────────────────────────────────────────────────────

function txt001(ctx) {
  const terms = ctx.config.bannedTerms || []
  if (!terms.length) return
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line)
      for (const term of terms) {
        if (text.includes(term)) {
          ok(ctx, "TXT-001", page.rel, n, `出现禁词「${term}」`)
          break
        }
      }
    }
  }
}

function txt002(ctx) {
  const terms = ctx.config.noteismTerms || []
  if (!terms.length) return
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line)
      for (const term of terms) {
        if (text.includes(term)) {
          ok(ctx, "TXT-002", page.rel, n, `书面语违规「${term}」：研究过程/口语判断不应留在正文`)
          break
        }
      }
    }
  }
}

function profileOf(ctx, page) {
  const types = ctx.config.pageTypes || {}
  return types[page.profile] || {}
}

function hasSection(page, names) {
  const hs = headings(page)
  return hs.some((h) => names.some((name) => h.text.includes(name)))
}

function txt003(ctx) {
  for (const page of ctx.pages) {
    const spec = profileOf(ctx, page)
    for (const sec of spec.requireSections || []) {
      const names = Array.isArray(sec) ? sec : [sec]
      if (!hasSection(page, names)) {
        ok(ctx, "TXT-003", page.rel, 0, `缺少骨架段落: ${names.join(" / ")}`)
      }
    }
  }
}

function txt004(ctx) {
  const limit = ctx.config.thresholds?.maxLines ?? 300
  const just = ctx.config.longPageJustification ?? /不拆页/
  for (const page of ctx.pages) {
    const spec = profileOf(ctx, page)
    const max = spec.maxLines ?? limit
    if (page.lines > max) {
      const hasReason = page.body.split("\n").some((l) => just.test(l))
      if (!hasReason) {
        ok(ctx, "TXT-004", page.rel, 1, `超过 ${max} 行（实际 ${page.lines}）且未写明不拆页理由`)
      }
    }
  }
}

function txt005(ctx) {
  for (const page of ctx.pages) {
    const spec = profileOf(ctx, page)
    const min = spec.minLines
    if (min && page.lines < min) {
      ok(ctx, "TXT-005", page.rel, 1, `短于下限 ${min} 行（实际 ${page.lines}），可能是占位页`)
    }
  }
}

function txt006(ctx) {
  const names = ctx.config.requireSections?.extendedReading ?? ["延伸阅读", "扩展阅读"]
  for (const page of ctx.pages) {
    const spec = profileOf(ctx, page)
    if (!spec.requireExtendedReading) continue
    if (!hasSection(page, names)) {
      ok(ctx, "TXT-006", page.rel, 0, `缺少「${names[0]}」段落`)
    }
  }
}

function txt007(ctx) {
  const names = ctx.config.requireSections?.chapterSummary ?? ["本章小结", "小结"]
  for (const page of ctx.pages) {
    const spec = profileOf(ctx, page)
    if (!spec.requireChapterSummary) continue
    if (!hasSection(page, names)) {
      ok(ctx, "TXT-007", page.rel, 0, `缺少「${names[0]}」段落`)
    }
  }
}

/** Count table columns, ignoring escaped pipes (\|) inside cells. */
function countCols(line) {
  return (line.replace(/\\\|/g, "").match(/\|/g) || []).length
}

function txt008(ctx) {
  for (const page of ctx.pages) {
    for (const block of tableBlocks(page)) {
      for (const row of block.rows) {
        const cols = countCols(row.line)
        if (cols !== block.cols) {
          ok(ctx, "TXT-008", page.rel, row.n, `表格竖线数不一致: 表头 ${block.cols}，本行 ${cols}`)
        }
      }
    }
  }
}

function txt009(ctx) {
  for (const page of ctx.pages) {
    for (const block of tableBlocks(page)) {
      if (!block.sep) {
        ok(ctx, "TXT-009", page.rel, block.header.n, "表头下缺 | --- | 分隔行")
      }
    }
  }
}

// A "wall of bullets" is a run of short one-liners, not a run of substantive
// bullets. Technical pages legitimately have long explanatory bullets; the
// thing worth collapsing into a table is a stack of terse parallel items.
function txt010(ctx) {
  const max = ctx.config.thresholds?.maxConsecutivePoints ?? 5
  const maxLen = ctx.config.thresholds?.pointLengthForCollapse ?? 60
  for (const page of ctx.pages) {
    let run = 0
    for (const { line, n } of proseLines(page)) {
      const m = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/)
      if (m && m[2].trim().length <= maxLen) {
        run++
        if (run > max) {
          ok(ctx, "TXT-010", page.rel, n, `连续 ${run} 个以上的短要点未收进表格或代码块`)
          run = 0 // report once per run, not once per line
        }
      } else {
        run = 0
      }
    }
  }
}

// ── SRC ─────────────────────────────────────────────────────────────────────

function src001(ctx) {
  const exts = ctx.config.frontmatterExtensions ?? [".mdx"]
  for (const page of ctx.pages) {
    const ext = page.rel.slice(page.rel.lastIndexOf("."))
    if (!exts.includes(ext)) continue
    if (!page.frontmatter) {
      ok(ctx, "SRC-001", page.rel, 1, "缺少 frontmatter")
    }
  }
}

function src002(ctx) {
  const required = ctx.config.requiredFrontmatter ?? ["title", "description"]
  const exts = ctx.config.frontmatterExtensions ?? [".mdx"]
  for (const page of ctx.pages) {
    const ext = page.rel.slice(page.rel.lastIndexOf("."))
    if (!exts.includes(ext)) continue
    if (!page.frontmatter) continue
    for (const field of required) {
      if (!page.frontmatter.data[field]) {
        ok(ctx, "SRC-002", page.rel, 1, `frontmatter 缺少字段: ${field}`)
      }
    }
  }
}

const SOURCE_MARKERS = /https?:\/\/|\]\(|\/part\d|\/appendix|\/reference|实测|本机|出处|来源|依据|venue|口径/i

function src003(ctx) {
  if (ctx.config.checkCitationTraceability === false) return
  for (const page of ctx.pages) {
    const lines = proseLines(page)
    for (let i = 0; i < lines.length; i++) {
      const { line, n } = lines[i]
      const hasNumber = /\d+(\.\d+)?\s*(%|×|x|ms|s|GB|MB|TB|K|B|nm|kDa)/i.test(line)
      if (!hasNumber) continue
      if (SOURCE_MARKERS.test(line)) continue
      const prev = lines[i - 1]
      const next = lines[i + 1]
      if ((prev && SOURCE_MARKERS.test(prev.line)) || (next && SOURCE_MARKERS.test(next.line))) continue
      ok(ctx, "SRC-003", page.rel, n, "带数字的断言无法在同页内对上来源")
    }
  }
}

function src004(ctx) {
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      for (const m of line.matchAll(/\]\(([^)]+)\)/g)) {
        const url = m[1]
        if (/x{3,}/i.test(url)) {
          ok(ctx, "SRC-004", page.rel, n, `占位符链接（伪造指纹）: ${url}`)
          continue
        }
        if (/doi\.org\/10\.[^\s]*[.\-]$/.test(url)) {
          ok(ctx, "SRC-004", page.rel, n, `DOI/URL 结尾被截断: ${url}`)
          continue
        }
        const doi = url.match(/10\.\d{4,9}\/([^\s]+)$/)
        if (doi && doi[1].length < 6) {
          ok(ctx, "SRC-004", page.rel, n, `DOI 段过短，疑似占位: ${url}`)
        }
      }
    }
  }
}

function src005(ctx) {
  const sections = new Set()
  const chapters = new Set()
  for (const page of ctx.pages) {
    const m = page.rel.match(/^(.*?)chapter-(\d+)\.mdx?$/)
    if (m) chapters.add(Number(m[2]))
    for (const h of headings(page)) {
      const sm = h.text.match(/^(\d+)\.(\d+)/)
      if (sm) sections.add(`${sm[1]}.${sm[2]}`)
      // A chapter may be identified by its filename OR by its own H1
      // ("# 第 07 章 · …"). Both count.
      const cm = h.text.match(/^第\s*(\d+)\s*章/)
      if (cm) chapters.add(Number(cm[1]))
    }
  }
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line)
      for (const m of text.matchAll(/见\s*(\d+)\.(\d+)/g)) {
        if (!sections.has(`${m[1]}.${m[2]}`)) {
          ok(ctx, "SRC-005", page.rel, n, `交叉引用指向不存在的小节: ${m[1]}.${m[2]}`)
        }
      }
      for (const m of text.matchAll(/第\s*(\d+)\s*章/g)) {
        if (!chapters.has(Number(m[1])) && !ctx.config.knownChapterNumbers?.includes(Number(m[1]))) {
          ok(ctx, "SRC-005", page.rel, n, `交叉引用指向不存在的章: 第 ${m[1]} 章`)
        }
      }
    }
  }
}

function src006(ctx) {
  const allow = ctx.config.numberAllowlist || []
  if (!allow.length) return
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line)
      for (const entry of allow) {
        if (!text.includes(entry.name)) continue
        const re = new RegExp(entry.pattern || entry.name, "g")
        const values = (text.match(re) || []).map((v) => v.trim())
        for (const v of values) {
          if (!entry.allowed.includes(v)) {
            ok(ctx, "SRC-006", page.rel, n, `${entry.name} 的取值「${v}」不在允许集合 [${entry.allowed.join(", ")}] 内`)
          }
        }
      }
    }
  }
}

// A positive verdict is only a violation when it is not negated and not
// qualified by a conservative caveat. "不可用" is not "可用"; "可用，需覆盖检查"
// is an honest conditional statement, not a packaged recommendation.
//
// Scope matters: a verdict is a *judgement offered to the reader*, so it is
// looked for in table verdict cells (same row as the 未核实 cell) and in prose
// where the verdict sits right next to the 未核实 marker. The word 可用 in
// "可用关键字" or "可用界面积" is not a verdict at all — a verdict is a
// standalone token, not the head of a longer phrase.
const NEGATED = /(不可用|未可用|尚不可用|不推荐使用|不能用|不建议|没有可用)/
const CONSERVATIVE = /(自建|只能实测|必须实测|不可外推|不能外推|不得|谨慎|淘汰|拒|未确认|待核|按未核实处理|不要|不能作为|仅作|仅供|需覆盖|需自查|需核对|先核|条件可用|分开报|需复核|待验证|以手册为准|才允许写)/
const VERDICT_TERMS = ["可用", "可以放心", "放心使用", "推荐使用", "通过率高", "足够可靠", "直接用于生产", "可上线", "性能良好", "效果显著", "可直接使用"]

/**
 * True when `text` contains a positive verdict as a standalone token.
 * A term followed by a CJK character is part of a longer word ("可用界面积"),
 * not a verdict.
 */
function hasPositiveVerdict(text) {
  if (!text) return false
  if (NEGATED.test(text) || CONSERVATIVE.test(text)) return false
  const stripped = text.replace(/\*/g, "").trim()
  for (const term of VERDICT_TERMS) {
    let idx = stripped.indexOf(term)
    while (idx !== -1) {
      const before = stripped.slice(Math.max(0, idx - 1), idx)
      const after = stripped.slice(idx + term.length, idx + term.length + 1)
      const standalone = after === "" || /[\s，,。；;：:、（）()「」""'']/.test(after)
      if (standalone && before !== "不" && before !== "未") return true
      idx = stripped.indexOf(term, idx + 1)
    }
  }
  return false
}

function src007(ctx) {
  for (const page of ctx.pages) {
    // (a) table rows: the 未核实 cell and the verdict cell are in the same row
    for (const block of tableBlocks(page)) {
      for (const row of block.rows.slice(1)) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(row.line)) continue // separator
        const cells = row.line.split("|").map((c) => c.trim())
        if (!cells.some((c) => c.includes("未核实"))) continue
        const verdict = cells.find((c) => hasPositiveVerdict(c))
        if (verdict) {
          ok(ctx, "SRC-007", page.rel, row.n, `同一行既有「未核实」又有肯定判定「${verdict.replace(/\*/g, "").slice(0, 20)}」`)
        }
      }
    }
    // (b) prose: the verdict sits right next to the 未核实 marker
    for (const { line, n } of proseLines(page)) {
      if (!line.includes("未核实")) continue
      const idx = line.indexOf("未核实")
      const window = line.slice(Math.max(0, idx - 25), idx + 30)
      if (hasPositiveVerdict(window)) {
        ok(ctx, "SRC-007", page.rel, n, "未核实标记紧邻肯定判定")
      }
    }
  }
}

function src008(ctx) {
  for (const page of ctx.pages) {
    const count = (page.body.match(/未核实/g) || []).length
    if (count) {
      ok(ctx, "SRC-008", page.rel, 0, `存在 ${count} 处「未核实」标记`, { count })
    }
  }
}

function src009(ctx) {
  const names = ctx.config.requireSections?.references ?? ["参考资料", "延伸阅读", "参考资源"]
  for (const page of ctx.pages) {
    const spec = profileOf(ctx, page)
    if (spec.requireReferenceSection === false) continue
    if (spec.requireReferenceSection === undefined && !ctx.config.defaultRequireReferenceSection) continue
    if (!hasSection(page, names)) {
      ok(ctx, "SRC-009", page.rel, 0, `缺少「${names[0]}」段落`)
    }
  }
}

// ── MDX ─────────────────────────────────────────────────────────────────────

function mdx001(ctx) {
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line).replace(/\\[{]/g, "")
      if (/[{}]/.test(text)) {
        ok(ctx, "MDX-001", page.rel, n, "代码块外出现裸 { 或 }，预渲染时会求值崩溃")
      }
    }
  }
}

function mdx002(ctx) {
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line)
      const m = text.match(/<[A-Za-z/]/)
      if (m && !/^<\/?br\s*\/?>/i.test(m[0])) {
        ok(ctx, "MDX-002", page.rel, n, `代码块外出现裸标签「${m[0]}」，MDX 解析失败`)
      }
    }
  }
}

function mdx003(ctx) {
  const max = ctx.config.thresholds?.maxHeadingDepth ?? 4
  for (const page of ctx.pages) {
    for (const h of headings(page)) {
      if (h.depth > max) {
        ok(ctx, "MDX-003", page.rel, h.n, `标题层级过深: ${"#".repeat(h.depth)} ${h.text}`)
      }
    }
  }
}

function mdx004(ctx) {
  const allowed = new Set(ctx.config.allowedFenceLangs || [])
  if (!allowed.size) return
  for (const page of ctx.pages) {
    for (const seg of page.segments) {
      if (seg.kind !== "code" || !seg.lang) continue
      const lang = seg.lang.toLowerCase()
      if (!allowed.has(lang)) {
        ok(ctx, "MDX-004", page.rel, 0, `代码围栏语言标签不在白名单: ${lang}`)
      }
    }
  }
}

function mdx005(ctx) {
  const punct = ctx.config.headingPunctuation || []
  if (!punct.length) return
  for (const page of ctx.pages) {
    for (const h of headings(page)) {
      for (const p of punct) {
        if (h.text.includes(p)) {
          ok(ctx, "MDX-005", page.rel, h.n, `标题含标点「${p}」，锚点 slug 不稳定: ${h.text}`)
          break
        }
      }
    }
  }
}

function mdx006(ctx) {
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      for (const m of line.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
        const src = m[1]
        if (/^https?:\/\//.test(src) || src.startsWith("/")) {
          ok(ctx, "MDX-006", page.rel, n, `图片用了绝对路径或外链: ${src}`)
        }
      }
    }
  }
}

function mdx007(ctx) {
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      const text = stripInlineCode(line)
      const m = text.match(/\$([^$\n]{2,})\$/)
      if (m && /[\\^_{}]/.test(m[1])) {
        ok(ctx, "MDX-007", page.rel, n, `成对 $...$ 含 LaTeX 特征符，会被当作数学公式: $${m[1]}$`)
      }
    }
  }
}

// ── NAV ─────────────────────────────────────────────────────────────────────

function nav001(ctx) {
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      for (const m of line.matchAll(/\]\((\/[^)\s#]*)(#[^)\s]*)?\)/g)) {
        const route = m[1].replace(/\/$/, "") || "/"
        if (!ctx.routes.has(route)) {
          ok(ctx, "NAV-001", page.rel, n, `站内链接指向不存在的页面: ${route}`)
        }
      }
    }
  }
}

/**
 * Anchor links must resolve. A renamed heading silently breaks every link
 * that pointed at it — "改标题 = 改锚点" is the rule, and this is the check.
 */
function nav002(ctx) {
  const slugsByRoute = new Map()
  const textsByRoute = new Map()
  for (const page of ctx.pages) {
    const hs = headingSlugs(page)
    slugsByRoute.set(page.route, new Set(hs.map((h) => h.slug)))
    // Tolerant fallback: the anchor written by hand often omits punctuation
    // the slugger drops, or vice versa.
    textsByRoute.set(
      page.route,
      new Set(hs.map((h) => h.text.replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-").toLowerCase()))
    )
  }
  for (const page of ctx.pages) {
    for (const { line, n } of proseLines(page)) {
      for (const m of line.matchAll(/\]\(([^)\s#]*)(#[^)\s]+)\)/g)) {
        const anchor = decodeURIComponent(m[2].slice(1)).toLowerCase()
        const target = m[1] || page.route
        const route = target.startsWith("/") ? target : page.route
        const slugs = slugsByRoute.get(route)
        if (!slugs) continue
        if (!slugs.has(anchor) && !textsByRoute.get(route).has(anchor)) {
          ok(ctx, "NAV-002", page.rel, n, `锚点不存在: ${target}#${m[2].slice(1)}`)
        }
      }
    }
  }
}

// ── Merged rules (from the per-repo harness, generalised) ──────────────────

/** Exactly one H1 per page. */
function txt011(ctx) {
  for (const page of ctx.pages) {
    const h1 = headings(page).filter((h) => h.depth === 1)
    if (h1.length !== 1) {
      ok(ctx, "TXT-011", page.rel, h1[0]?.n ?? 1, `H1 数量为 ${h1.length}（应为 1）`)
    }
  }
}

/** H1 text and frontmatter title should say the same thing. */
function src010(ctx) {
  for (const page of ctx.pages) {
    if (!page.frontmatter?.data?.title) continue
    const h1 = headings(page).find((h) => h.depth === 1)
    if (!h1) continue
    if (normalizeTitle(h1.text) !== normalizeTitle(page.frontmatter.data.title)) {
      ok(ctx, "SRC-010", page.rel, h1.n, `H1「${h1.text}」与 frontmatter title「${page.frontmatter.data.title}」不一致`)
    }
  }
}

/** Heading levels must not jump (h2 → h4). */
function txt012(ctx) {
  const maxJump = ctx.config.thresholds?.maxHeadingJump ?? 1
  for (const page of ctx.pages) {
    let prev = 0
    for (const h of headings(page)) {
      if (prev && h.depth > prev + maxJump) {
        ok(ctx, "TXT-012", page.rel, h.n, `标题层级跳跃: h${prev} → h${h.depth}`)
      }
      prev = h.depth
    }
  }
}

/** A page with performance/benefit claims must state its measurement caliber. */
function src011(ctx) {
  const markers = ctx.config.caliberMarkers || ["实测", "自测", "测量", "口径", "数据来源", "以官方文档为准"]
  const claim = ctx.config.perfClaimPattern || /\d+(\.\d+)?\s*(%|ms|µs|ns|tps|qps|req\/s|GB\/s|倍|倍速|x)/i
  for (const page of ctx.pages) {
    let hasClaim = false
    let hasMarker = false
    for (const { line } of proseLines(page)) {
      const text = visibleText(line)
      if (claim.test(text)) hasClaim = true
      if (markers.some((m) => text.includes(m))) hasMarker = true
    }
    if (hasClaim && !hasMarker) {
      ok(ctx, "SRC-011", page.rel, 0, "页面有性能/收益断言，但没有口径标注")
    }
  }
}

/** Version-sensitive content must carry the "以官方文档为准" marker. */
function src012(ctx) {
  const markers = ctx.config.versionMarkers || ["以官方文档为准", "以官方仓库为准", "以官方文档与仓库为准"]
  const sensitive = ctx.config.versionSensitivePattern || /(flag|开关|配置项|默认开启|默认关闭|--[a-z][a-z-]{2,}|\bv\d+\.\d+)/
  for (const page of ctx.pages) {
    let hasSensitive = false
    let hasMarker = false
    for (const { line } of proseLines(page)) {
      const text = visibleText(line)
      if (sensitive.test(text)) hasSensitive = true
      if (markers.some((m) => text.includes(m))) hasMarker = true
    }
    if (hasSensitive && !hasMarker) {
      ok(ctx, "SRC-012", page.rel, 0, "页面含版本敏感项，但没有「以官方文档为准」标注")
    }
  }
}

/**
 * 深挖页六要素的可机器检查子集：深挖页（标题含「深挖」）必须有
 * ①公式/代码块 ②「边界」小节或段落 ③验证手段（bash 围栏或验证措辞）。
 * 背景：审计指出 deep-dive-standard 定义了六要素但没有门禁，深挖页
 * 可以只讲故事不给出账而无任何报错。缺一报 warn。
 */
function src014(ctx) {
  for (const page of ctx.pages) {
    const title = page.frontmatter?.data?.title || ""
    if (!title.includes("深挖")) continue
    const hasFormula = page.segments.some((s) => s.kind === "code" && s.lang !== "text")
    const hasBoundary = page.segments.some((s) =>
      s.lines.some((l) => /边界|不适用|失效条件|适用条件/.test(l)),
    )
    const hasVerify = page.segments.some((s) => s.kind === "code" && (s.lang === "bash" || s.lang === "sh")) ||
      page.segments.some((s) => s.lines.some((l) => /验证|复算|自检|对账/.test(l)))
    const missing = []
    if (!hasFormula) missing.push("公式/代码块")
    if (!hasBoundary) missing.push("边界")
    if (!hasVerify) missing.push("验证手段")
    if (missing.length) {
      ok(ctx, "SRC-014", page.rel, 0, `深挖页缺少六要素中的：${missing.join("、")}（见 deep-dive-standard）`)
    }
  }
}

/**
 * PromQL 代码块只能引用指标白名单里的名字。
 * 白名单来源：reference/metrics-api 页面（全书指标的唯一权威）里出现过的
 * 全部指标 token（裸名 + vllm: 前缀名），外加 config.promqlExtraMetrics。
 * 背景：审计发现参考页的 PromQL 全用裸名/伪指标，读者复制后全部返回空集。
 * 本规则保证任何页面想引用指标，必须先在 metrics-api 登记过。
 */
function src013(ctx) {
  const source = ctx.pages.find((p) => p.rel.includes("metrics-api"))
  if (!source) return
  const known = new Set()
  for (const seg of source.segments) {
    for (const line of seg.lines) {
      for (const m of line.matchAll(/vllm:([A-Za-z][A-Za-z0-9_]*)/g)) known.add(m[1])
      for (const m of line.matchAll(/\b([a-z][a-z0-9_]*_(?:total|seconds|bytes|count|sum|bucket|ratio|perc))\b/g)) known.add(m[1])
    }
  }
  for (const extra of ctx.config.promqlExtraMetrics || []) known.add(extra)
  // Histogram 基名（metrics-api 按 vllm:xxx_seconds 登记）在 PromQL 里以
  // _bucket/_count/_sum 后缀使用，全部放行。
  for (const base of [...known]) {
    if (!base.startsWith("vllm")) {
      known.add(`${base}_bucket`)
      known.add(`${base}_count`)
      known.add(`${base}_sum`)
    }
  }
  if (!known.size) return
  // vllm: 前缀名之外的 shell/Docker 语法里也有 "vllm:vllm" 这类冒号用法（chown），跳过
  const skipLang = /^(dockerfile|docker|bash|sh|shell|console|python|py|ini|toml)$/
  const promqlHint = /\brate\(|histogram_quantile\(|increase\(|vllm:[a-z]/
  for (const page of ctx.pages) {
    if (page.rel.includes("metrics-api")) continue
    for (const seg of page.segments) {
      if (seg.kind !== "code") continue
      if (seg.lang && skipLang.test(seg.lang)) continue
      if (!promqlHint.test(seg.lines.join("\n"))) continue
      seg.lines.forEach((line, i) => {
        const n = page.bodyStart + seg.start - 1 + i
        for (const m of line.matchAll(/vllm:([A-Za-z][A-Za-z0-9_]*)/g)) {
          if (!known.has(m[1])) ok(ctx, "SRC-013", page.rel, n, `指标「vllm:${m[1]}」未在 metrics-api 登记（PromQL 白名单）`)
        }
        // 裸名检查跳过紧跟在 vllm: 后面的（已由上一条覆盖），避免同一名字双重报告
        for (const m of line.matchAll(/(?<![:\w])([a-z][a-z0-9_]*_(?:total|seconds|bytes|count|sum|bucket|ratio|perc))\b/g)) {
          if (!known.has(m[1])) ok(ctx, "SRC-013", page.rel, n, `指标「${m[1]}」未在 metrics-api 登记（PromQL 白名单）`)
        }
      })
    }
  }
}

/**
 * 「命令可执行」门禁：vllm / sglang 命令行里的 --flag 必须命中白名单。
 * 白名单在 harness.config.json 的 cliFlagAllowlist，按命令上下文分组
 * （serve / bench / client / sglang）——审计防复发条目要求"代码块里的 flag
 * 应能在对应版本的 --help 中命中，至少对服务端与客户端参数做区分检查"。
 * 首跑战果：--expert-parallel-size（官方不存在——EP = TP × DP 自动算出）。
 * 新增 flag 的流程：先用官方 --help / 文档核实，再登记进 allowlist。
 */
function src015(ctx) {
  const allow = ctx.config.cliFlagAllowlist || {}
  const starts = [
    { re: /^vllm bench serve\b/, name: "bench" },
    { re: /^vllm (chat|complete|openapi)\b/, name: "client" },
    { re: /^vllm serve\b/, name: "serve" },
    { re: /^(?:python -m )?sglang[\s.]/, name: "sglang" },
  ]
  const shellLang = /^(bash|sh|shell|zsh|console)?$/
  for (const page of ctx.pages) {
    for (const seg of page.segments) {
      if (seg.kind !== "code") continue
      if (seg.lang && !shellLang.test(seg.lang)) continue
      let cur = null
      seg.lines.forEach((line, i) => {
        const l = line.trim()
        if (!l || l.startsWith("#")) return // 注释行不扫描也不中断续行
        const hit = starts.find((s) => s.re.test(l))
        if (hit) cur = hit.name
        else if (cur && !/\\$|&&\s*$/.test(l)) cur = null // 续行结束
        if (!cur) return
        const n = page.bodyStart + seg.start - 1 + i
        for (const m of l.matchAll(/(?<![\w-])(--[a-z][a-z0-9.-]*)/g)) {
          const base = m[1].split(".")[0].replace(/^-+/, "") // 去掉前导 --，与 allowlist 裸名对齐
          const list = allow[cur] || []
          if (!list.includes(base)) {
            ok(ctx, "SRC-015", page.rel, n, `flag「${base}」不在 ${cur} 命令白名单（先以官方 --help 核实，再登记 cliFlagAllowlist）`)
          }
        }
      })
    }
  }
}

/**
 * 每个 part 的 index（导言）必须收录同目录下的全部页面。
 * 背景：审计发现 part3/index 只列 26/32 页，漏的恰好是落地最弱的几块，
 * 且校验器没有「导言完整性」检查——读者从导言看不到这些页面。
 */
function arc011(ctx) {
  const scope = ctx.config.indexCompleteness || null
  const byDir = new Map()
  for (const page of ctx.pages) {
    const dir = dirname(page.rel) === "" ? "." : dirname(page.rel)
    if (!byDir.has(dir)) byDir.set(dir, [])
    byDir.get(dir).push(page)
  }
  for (const [dir, list] of byDir) {
    if (scope && !scope.includes(dir)) continue
    const index = list.find((p) => /(^|\/)index\.mdx?$/.test(p.rel))
    if (!index) continue
    const indexText = index.segments.map((s) => s.lines.join("\n")).join("\n")
    for (const p of list) {
      if (p === index) continue
      const slug = p.rel.replace(/\.mdx?$/, "").split("/").pop()
      if (slug && !indexText.includes(slug)) {
        ok(ctx, "ARC-011", p.rel, 0, `未被本部分导言（${index.rel}）收录，读者从导言无法发现该页`)
      }
    }
  }
}

/**
 * 结构总纲（structure.md）的「章节表」必须与正文逐条对应。
 * 正文有而总纲无 = 漏登记（error）；总纲有而正文无 = 待写章节（warn）；
 * 标题对不上 = 规范与现实漂移（error）。
 *
 * 这条规则是在一次批量重编号事故后补的：文件改了、structure.md 没改，
 * 结果正文 30 章与总纲 23 章长期对不上，没有任何门禁发现。
 */
/** Pages must live in a declared content directory. */
function arc009(ctx) {
  const known = ctx.config.knownDirs
  if (!known || !known.length) return
  for (const page of ctx.pages) {
    const rel = page.rel.replace(/\/+$/, "")
    const top = rel.includes("/") ? rel.split("/")[0] : ""
    if (top && !known.includes(top)) {
      ok(ctx, "ARC-009", page.rel, 0, `页面不在已知目录内（允许: ${known.join(", ")}）`)
    }
  }
}

// sidebar_position hygiene. Two drift classes this catches:
//   1) duplicate sequence numbers inside one group (same major number) —
//      silently reorders the reading path;
//   2) titles carrying a full "N.M" section number whose position disagrees —
//      breaks every "5.x / 6.x / 7.x" cross-reference in the book.
// Positions are a helper marker (vocs.config.ts is the ordering authority),
// but an unchecked marker drifts — this rule makes the drift loud.
function arc010(ctx) {
  const byGroup = new Map()
  for (const page of ctx.pages) {
    const fm = page.frontmatter
    const raw =
      fm && fm.data && fm.data.sidebar_position != null
        ? String(fm.data.sidebar_position).trim()
        : null
    if (raw == null) continue // 缺字段由 SRC-002 负责
    const m = raw.match(/^(\d+)\.(\d+)$/)
    if (!m) {
      ok(ctx, "ARC-010", page.rel, 0, `sidebar_position 应为 <部分号>.<序号>，实际: ${raw}`)
      continue
    }
    const title = ((fm.data && fm.data.title) || "").trim()
    const tm = title.match(/^(\d+)\.(\d+)(?:\s|·|：)/)
    if (tm && (Number(tm[1]) !== Number(m[1]) || Number(tm[2]) !== Number(m[2]))) {
      ok(
        ctx,
        "ARC-010",
        page.rel,
        0,
        `sidebar_position ${raw} 与标题编号 ${tm[1]}.${tm[2]} 不一致——全书按标题号交叉引用`
      )
    }
    const key = `${m[1]}.${m[2]}`
    if (!byGroup.has(m[1])) byGroup.set(m[1], new Map())
    const seen = byGroup.get(m[1])
    if (seen.has(key)) {
      ok(
        ctx,
        "ARC-010",
        page.rel,
        0,
        `sidebar_position ${key} 组内重复（另一页: ${seen.get(key)}）——同组序号必须唯一`
      )
    } else {
      seen.set(key, page.rel)
    }
  }
}

/** An unclosed code fence silently swallows the rest of the page. */
function mdx008(ctx) {
  for (const page of ctx.pages) {
    if (hasUnclosedFence(page)) {
      ok(ctx, "MDX-008", page.rel, 0, "代码围栏未闭合")
    }
  }
}

/** Code blocks should declare their language. */
function mdx009(ctx) {
  for (const page of ctx.pages) {
    for (const seg of page.segments) {
      if (seg.kind !== "code") continue
      if (seg.lang) continue
      ok(ctx, "MDX-009", page.rel, seg.start, "代码块缺语言标注")
    }
  }
}

// ── VAL ─────────────────────────────────────────────────────────────────────

function val001(ctx) {
  const known = new Set(ctx.catalog.rules.map((r) => r.id))
  for (const id of ctx.config.rules?.enabled || []) {
    if (!known.has(id)) {
      ctx.add("VAL-001", "harness.config.json", 0, `启用了未知规则 ID: ${id}`)
    }
  }
}

function val002(ctx) {
  const known = new Set(ctx.catalog.rules.map((r) => r.id))
  for (const id of Object.keys(RULES)) {
    if (!known.has(id)) {
      ctx.add("VAL-002", ".agent/rules/catalog.json", 0, `规则 ${id} 已实现但未登记进 catalog`)
    }
  }
  for (const rule of ctx.catalog.rules) {
    if (!RULES[rule.id]) {
      ctx.add("VAL-002", ".agent/rules/catalog.json", 0, `规则 ${rule.id} 在 catalog 中但未实现`)
    }
  }
}

// ── Registry ────────────────────────────────────────────────────────────────

export const RULES = {
  "ARC-001": arc001,
  "ARC-002": arc002,
  "ARC-003": arc003,
  "ARC-004": arc004,
  "ARC-005": arc005,
  "ARC-006": arc006_007,
  "ARC-007": arc006_007,
  "ARC-008": arc008,
  "TXT-001": txt001,
  "TXT-002": txt002,
  "TXT-003": txt003,
  "TXT-004": txt004,
  "TXT-005": txt005,
  "TXT-006": txt006,
  "TXT-007": txt007,
  "TXT-008": txt008,
  "TXT-009": txt009,
  "TXT-010": txt010,
  "SRC-001": src001,
  "SRC-002": src002,
  "SRC-003": src003,
  "SRC-004": src004,
  "SRC-005": src005,
  "SRC-006": src006,
  "SRC-007": src007,
  "SRC-008": src008,
  "SRC-009": src009,
  "MDX-001": mdx001,
  "MDX-002": mdx002,
  "MDX-003": mdx003,
  "MDX-004": mdx004,
  "MDX-005": mdx005,
  "MDX-006": mdx006,
  "MDX-007": mdx007,
  "MDX-008": mdx008,
  "MDX-009": mdx009,
  "NAV-001": nav001,
  "NAV-002": nav002,
  "TXT-011": txt011,
  "TXT-012": txt012,
  "SRC-010": src010,
  "SRC-011": src011,
  "SRC-012": src012,
  "ARC-009": arc009,
  "ARC-010": arc010,
  "ARC-011": arc011,
  "SRC-013": src013,
  "SRC-014": src014,
  "SRC-015": src015,
  "VAL-001": val001,
  "VAL-002": val002,
}
