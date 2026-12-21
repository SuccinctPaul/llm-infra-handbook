// Shared helpers for the harness scripts. Zero dependencies, Node >= 18.
// All path logic here is symlink-safe: scripts are symlinked into each repo,
// but Node resolves the real path, so __dirname-style anchors point at the kit.

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs"
import { join, relative, dirname, resolve, extname, basename } from "node:path"
import { fileURLToPath } from "node:url"

export const KIT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..")

/** Walk up from `start` looking for `marker`; return its dir or null. */
export function findRoot(start, marker) {
  let dir = resolve(start)
  for (;;) {
    if (existsSync(join(dir, marker))) return dir
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/**
 * Parse JSON that may contain comments and trailing commas (JSONC).
 * Config files carry explanatory comments; requiring strict JSON would make
 * them unreadable. String literals are preserved verbatim.
 */
export function parseJSONC(text) {
  let out = ""
  let i = 0
  let inStr = false
  let quote = ""
  while (i < text.length) {
    const c = text[i]
    if (inStr) {
      out += c
      if (c === "\\") {
        out += text[i + 1] ?? ""
        i += 2
        continue
      }
      if (c === quote) inStr = false
      i++
      continue
    }
    if (c === '"' || c === "'") {
      inStr = true
      quote = c
      out += c
      i++
      continue
    }
    if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++
      continue
    }
    if (c === "/" && text[i + 1] === "*") {
      i += 2
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++
      i += 2
      continue
    }
    out += c
    i++
  }
  // strip trailing commas
  out = out.replace(/,(\s*[}\]])/g, "$1")
  return JSON.parse(out)
}

export function loadJSON(path) {
  return parseJSONC(readFileSync(path, "utf8"))
}

/**
 * Load harness.config.json and .agent/rules/catalog.json.
 * `cwd` is where the command was invoked (the repo); the catalog is resolved
 * repo-local so each repo owns its own rule table.
 */
export function loadHarness(cwd = process.cwd()) {
  const root = findRoot(cwd, "harness.config.json")
  if (!root) {
    throw new Error(
      `harness.config.json not found in ${cwd} or any parent directory.\n` +
        `Run this command from inside a harness-enabled repo.`
    )
  }
  const config = loadJSON(join(root, "harness.config.json"))
  const catalogPath = config.rulesCatalog
    ? resolve(root, config.rulesCatalog)
    : existsSync(join(KIT_ROOT, ".agent", "rules", "catalog.json"))
      ? join(KIT_ROOT, ".agent", "rules", "catalog.json")
      : join(KIT_ROOT, "rules", "catalog.json")
  if (!existsSync(catalogPath)) {
    throw new Error(`rule catalog not found at ${catalogPath}`)
  }
  const catalog = loadJSON(catalogPath)
  return { root, config, catalog, catalogPath }
}

/** Recursively list files under `dir`, skipping `skip` names. */
export function walkFiles(dir, skip = [], exts = null) {
  const out = []
  if (!existsSync(dir)) return out
  const skipSet = new Set(skip)
  const visit = (d) => {
    for (const name of readdirSync(d).sort()) {
      if (skipSet.has(name)) continue
      const p = join(d, name)
      const st = statSync(p)
      if (st.isDirectory()) visit(p)
      else if (!exts || exts.includes(extname(p))) out.push(p)
    }
  }
  visit(dir)
  return out
}

/**
 * Split markdown into fenced-code and prose segments.
 * Returns [{kind:'code'|'prose', lines:[...]}]. Code fences are the only
 * place where MDX-dangerous characters are safe, so every MDX rule needs this.
 */
export function splitFences(text) {
  const lines = text.split("\n")
  const out = []
  let buf = []
  let bufStart = 1
  let mode = "prose"
  let fenceChar = null
  let fenceLen = 0
  let lang = null
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const m = line.match(/^\s*(`{3,}|~{3,})\s*([A-Za-z0-9_+.-]*)\s*$/)
    if (m) {
      const marker = m[1]
      if (mode === "prose") {
        out.push({ kind: "prose", lines: buf, start: bufStart })
        buf = []
        bufStart = i + 2
        mode = "code"
        fenceChar = marker[0]
        fenceLen = marker.length
        lang = m[2] || null
      } else if (marker[0] === fenceChar && marker.length >= fenceLen) {
        // A closing fence must use the same character and be at least as long
        // as the opening one. A shorter fence is content (nested code blocks
        // use four backticks to wrap a three-backtick block).
        out.push({ kind: "code", lines: buf, start: bufStart, lang })
        buf = []
        bufStart = i + 2
        mode = "prose"
        fenceChar = null
        fenceLen = 0
        lang = null
      } else {
        buf.push(line)
      }
      continue
    }
    buf.push(line)
  }
  out.push({ kind: mode, lines: buf, start: bufStart, lang })
  return out
}

/** Remove inline code spans (`...`) from a line. */
export function stripInlineCode(line) {
  return line.replace(/`+[^`]*`+/g, " ")
}

/**
 * Visible text of a line: inline code and link/image targets removed, link
 * text kept. Link targets can contain `{` or `<` (URLs, query strings) and
 * would otherwise trigger false MDX positives.
 */
export function visibleText(line) {
  return line
    .replace(/`+[^`]*`+/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " $1 ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, " $1 ")
}

/**
 * Vocs / GitHub style slug: lowercase, drop punctuation, spaces to hyphens.
 * Duplicates get a numeric suffix, matching how the site generator resolves
 * them, so anchor checks match the real rendered anchors.
 */
export function slugify(text, seen = new Map()) {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim() // punctuation removal can leave edge whitespace (e.g. "🚀 快速开始")
    .replace(/\s+/g, "-")
  const n = seen.get(base) ?? 0
  seen.set(base, n + 1)
  return n === 0 ? base : `${base}-${n}`
}

/**
 * Normalize a heading for comparison against a frontmatter title.
 * Ignores "第 N 章", separators and parenthetical asides.
 */
export function normalizeTitle(s = "") {
  return s
    .replace(/（[^）]*）/g, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/第\s*\d+\s*章/g, "")
    .replace(/[\s·・:：,，.。、/|—-]/g, "")
    .toLowerCase()
}

/** All heading slugs of a page, in document order. */
export function headingSlugs(page) {
  const seen = new Map()
  const out = []
  for (const h of headings(page)) {
    const slug = slugify(h.text, seen)
    out.push({ slug, text: h.text, depth: h.depth, n: h.n })
  }
  return out
}

/** Parse YAML-ish frontmatter. Returns {raw, data} or null. */
export function parseFrontmatter(text) {
  if (!text.startsWith("---")) return null
  const end = text.indexOf("\n---", 3)
  if (end === -1) return null
  const raw = text.slice(4, end)
  const data = {}
  for (const line of raw.split("\n")) {
    const m = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/)
    if (m) data[m[1]] = m[2].replace(/^["']|["']$/g, "").trim()
  }
  return { raw, data }
}

/** Route for a content file: 'part1/index.mdx' -> '/part1', 'a/b.md' -> '/a/b'. */
export function routeOf(relPath) {
  let r = "/" + relPath.replace(/\.mdx?$/, "")
  if (r === "/index") r = "/"
  if (r.endsWith("/index")) r = r.slice(0, -6) || "/"
  return r
}

/** Extract sidebar link routes from a vocs.config.ts file. */
export function parseSidebarLinks(configText) {
  const links = new Set()
  // 只取 sidebar 数组里的 link：vocs.config.ts 里还有 socials 等其它 link 字段，
  // 把它们当成站内路由会误报死链。
  const start = configText.indexOf("sidebar:")
  if (start < 0) return links
  const rest = configText.slice(start)
  const endMatch = rest.slice(1).search(/^\s{2}\w[\w]*:/m)
  const block = endMatch > 0 ? rest.slice(0, endMatch + 1) : rest
  for (const m of block.matchAll(/link:\s*['"`]([^'"`]+)['"`]/g)) {
    links.add(m[1])
  }
  return links
}

/**
 * Match a file against the configured page profiles.
 * Profiles are tried in declaration order; the first matching glob wins.
 * `default` (if present) is the fallback.
 */
export function matchProfile(relPath, pageTypes) {
  const entries = Object.entries(pageTypes || {}).filter(([name]) => name !== "default")
  for (const [name, spec] of entries) {
    for (const glob of spec.match || []) {
      if (globToRegExp(glob).test(relPath)) return name
    }
  }
  return pageTypes && pageTypes.default ? "default" : null
}

/** Minimal glob -> RegExp: supports **, *, ?, and character classes. */
export function globToRegExp(glob) {
  let re = ""
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === "*") {
      if (glob[i + 1] === "*") {
        re += ".*"
        i++
        if (glob[i + 1] === "/") i++
      } else {
        re += "[^/]*"
      }
    } else if (c === "?") re += "[^/]"
    else if (c === "[") {
      const close = glob.indexOf("]", i)
      if (close === -1) re += "\\["
      else {
        re += glob.slice(i, close + 1)
        i = close
      }
    } else if ("\\^$.|+(){}".includes(c)) re += "\\" + c
    else re += c
  }
  return new RegExp("^" + re + "$")
}

/** Load every content page with parsed metadata. */
export function loadPages(root, config) {
  const contentDir = resolve(root, config.contentDir)
  const skip = config.skipDirs || ["node_modules", "dist", ".git", ".tmp", ".venv"]
  const exts = config.pageExtensions || [".md", ".mdx"]
  const files = walkFiles(contentDir, skip, exts)
  const pages = []
  for (const abs of files) {
    const rel = relative(contentDir, abs)
    const text = readFileSync(abs, "utf8")
    const fm = parseFrontmatter(text)
    const fmEnd = fm ? text.indexOf("\n---", 3) : -1
    const bodyStart = fm ? text.slice(0, fmEnd).split("\n").length + 2 : 1
    const stripped = fm ? text.slice(fmEnd + 4) : text
    pages.push({
      abs,
      rel,
      route: routeOf(rel),
      text,
      body: stripped,
      bodyStart,
      lines: stripped.split("\n").length,
      frontmatter: fm,
      profile: matchProfile(rel, config.pageTypes),
      segments: splitFences(stripped),
    })
  }
  return { contentDir, pages }
}

/** Prose-only lines of a page, with absolute 1-based line numbers in the file. */
export function proseLines(page) {
  const out = []
  for (const seg of page.segments) {
    if (seg.kind !== "prose") continue
    seg.lines.forEach((line, i) => out.push({ line, n: page.bodyStart + seg.start - 1 + i }))
  }
  return out
}

/** Headings of a page: [{depth, text, n}] */
export function headings(page) {
  const out = []
  for (const { line, n } of proseLines(page)) {
    const m = line.match(/^(#{1,6})\s+(.*)$/)
    if (m) out.push({ depth: m[1].length, text: m[2].trim(), n })
  }
  return out
}

/**
 * True when a code fence is never closed. The last segment is "code" when the
 * document ends inside a fence.
 */
export function hasUnclosedFence(page) {
  const last = page.segments[page.segments.length - 1]
  return last && last.kind === "code"
}

/** Table blocks: [{header, rows:[{line,n}], cols}] */
export function tableBlocks(page) {
  const blocks = []
  let cur = null
  for (const { line, n } of proseLines(page)) {
    if (/^\s*\|/.test(line)) {
      if (!cur) cur = { header: null, rows: [], n }
      cur.rows.push({ line, n })
    } else if (cur) {
      blocks.push(cur)
      cur = null
    }
  }
  if (cur) blocks.push(cur)
  return blocks.map((b) => {
    const first = b.rows[0]
    const sep = b.rows[1] && /^\s*\|[\s:|-]+\|\s*$/.test(b.rows[1].line)
    return { ...b, header: first, sep, cols: (first.line.match(/\|/g) || []).length }
  })
}
