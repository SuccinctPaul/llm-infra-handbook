# 05 · 校验

> 机器能查的交给机器，查不出的靠人。本文件是**校验的唯一权威**：
> 规则编号、检查语义、以及"改完怎么算过关"。实现以 `scripts/lib/rules.mjs` 的 RULES 注册表为准，级别以 `.agents/rules/catalog.json` 为准。

---

## 1. 怎么跑

```bash
node scripts/validate.mjs                 # 主校验器；error 存在时退出码 1
node scripts/validate.mjs --json          # 机器可读（{summary, findings}）
node scripts/validate.mjs --strict        # warn 也算失败
node scripts/validate.mjs --rule SRC-011  # 只跑指定规则
npm run check                             # validate + check-mdx（两步，见 package.json）
```

零依赖、Node ≥ 18，**不需要 npm install**。秒级跑完。

级别解析顺序（`scripts/lib/runner.mjs`）：`harness.config.json → rules[规则ID]`（本仓只用 `enabled`/`disabled`，未逐条改级别）→ `.agents/rules/catalog.json → severity` → 缺省 `error`。VAL-002 保证"RULES 注册表"与"catalog"双向一致，任一漂移即报。

最近一次全量构建实测：error 为 ARC-002、MDX-001；warn 为 SRC-011、SRC-012、TXT-010；info 为 SRC-008。查某条规则的当前级别：`node scripts/validate.mjs --rule <ID> --json`。

---

## 2. 机器规则表（与 `scripts/lib/rules.mjs` 逐条对应）

### ARC · 结构与总纲

| ID | 检查 | 怎么修 |
|---|---|---|
| ARC-001 | `contentDir` 不存在 | 检查 `harness.config.json` |
| ARC-002 | 孤儿页：未登记进 sidebar | 加 sidebar 条目（位置见 `.agents/rules/01-architecture.md` 第 5 节） |
| ARC-003 | sidebar 链接无对应文件 | 补页面或删链接 |
| ARC-004 | `chapter-N` 编号不连续/重复 | 补齐编号 |
| ARC-005 | 未匹配任何 page profile | 检查 `pageTypes` 的 match |
| ARC-006 | 总纲文件/声明文件不存在 | 补文件或改 `structureSpec` |
| ARC-007 | 总纲声明行数与实际漂移 | 更新总纲数字或正文 |
| ARC-008 | 总纲章节表 vs 正文第 N 章（漏登记 error / 待写 warn / 标题不一致 error） | 按三种情况分别修 |
| ARC-009 | 页面不在已知目录（本仓未配 `knownDirs`，不执行） | — |
| ARC-010 | `sidebar_position` 组内撞号，或与标题编号（`N.M`）不一致 | 按「01-architecture.md」§5 的编号表重排；标题号不许动（全书按它交叉引用） |

### TXT · 文本与表格

| ID | 检查 | 怎么修 |
|---|---|---|
| TXT-001 | 命中禁词（`bannedTerms`） | 删掉，改为事实或判断 |
| TXT-002 | 过程口语词（`noteismTerms`） | 删掉 |
| TXT-003 | 缺 profile 必备段落 | 补章节或调 profile |
| TXT-004 | 超 `maxLines` 且无"不拆页"理由 | 拆页或写明理由 |
| TXT-005 | 短于 `minLines`（本仓 profile 未设，不执行） | — |
| TXT-006 | 缺延伸阅读（本仓未启用，不执行） | — |
| TXT-007 | 缺本章小结/小结（chapter profile 启用） | 补 |
| TXT-008 | 表格列数与表头不一致 | 对齐列数 |
| TXT-009 | 表头下缺分隔行 | 补分隔行 |
| TXT-010 | 连续 6 个以上短要点（≤60 字） | 收进表格 |
| TXT-011 | H1 数量 ≠ 1 | 合并为一个 H1 |
| TXT-012 | 标题层级跳跃 | 补一级或降一级 |

### SRC · 来源与口径

| ID | 检查 | 怎么修 |
|---|---|---|
| SRC-001 | 缺 frontmatter | 补 |
| SRC-002 | 缺 `title`/`description` | 补字段 |
| SRC-003 | 数字断言无来源（本仓 `disabled` 已关） | 如启用则补来源 |
| SRC-004 | 占位符链接/截断 DOI | 换真链接 |
| SRC-005 | `见 N.M` / `第 N 章`指向不存在 | 修正引用 |
| SRC-006 | 取值不在 allowlist（本仓未配，不执行） | — |
| SRC-007 | 「未核实」与肯定判定同处 | 二选一 |
| SRC-008 | 「未核实」计数（info） | 核实或保留 |
| SRC-009 | 缺参考资料（deep/labs/chapter 启用） | 补 |
| SRC-010 | H1 与 frontmatter title 不一致 | 取同一标题 |
| SRC-011 | 性能断言无口径标注 | 补口径（见 `.agents/rules/03-sources.md` 第 3 节） |
| SRC-012 | 版本敏感项无「以官方文档为准」 | 同页加一次标注 |

### MDX · 格式

| ID | 检查 | 怎么修 |
|---|---|---|
| MDX-001 | 代码块外裸 `{`/`}` | 改行内代码或放进代码块 |
| MDX-002 | 代码块外裸 `<Tag>`（`br` 豁免） | 同上 |
| MDX-003 | 标题层级超深（>4） | 压平 |
| MDX-004 | 围栏语言不在白名单 | 换白名单内语言 |
| MDX-005 | 标题含标点（本仓未配，不执行） | — |
| MDX-006 | 图片用外链/绝对路径 | 改相对路径 |
| MDX-007 | `$...$` 含 LaTeX 特征符 | 改写法 |
| MDX-008 | 代码围栏未闭合 | 补齐 |
| MDX-009 | 代码块缺语言标注 | 补 `bash`/`python`/`text`… |

### NAV · 链接

| ID | 检查 | 怎么修 |
|---|---|---|
| NAV-001 | 站内链接指向不存在的页面 | 改路径或补页面 |
| NAV-002 | 锚点不存在 | 改锚点；标题改名同步所有引用 |

### VAL · 配置自检

| ID | 检查 | 怎么修 |
|---|---|---|
| VAL-001 | `rules.enabled` 含未知 ID（本仓 `enabled: null`，不执行） | 修正配置 |
| VAL-002 | RULES 注册表与 catalog 双向不一致 | 补注册或补 catalog 条目 |

---

## 3. 人工清单（机器查不出，提交前自己过）

按顺序过，每条都能答"是/否"：

1. **口径**：这页的数字有测量条件与来源吗？没有自测数据时，是否只写了方法与口径？
2. **可验证结果**：每条命令后面都写了"应该看到什么"吗？失败路径给了排查线索吗？
3. **术语首现**：新出现的英文术语都有一句大白话定义吗？都登记进附录 A 了吗？
4. **单一事实来源**：这段定义是不是在别处已经有权威出处？重复了就去掉、给链接。
5. **空话**：有没有"众所周知/显而易见/需要注意的是"这类填充句？
6. **锚点稳定**：这次改动有没有让别处的锚点失效？（改标题 = 改锚点）
7. **骨架对齐**：页面类型对应的必备 H2 齐了吗？`功能概述`/`核心内容` 写了吗？
8. **导航登记**：sidebar、部件导言导航表、附录 F 三处都同步了吗？
9. **改动留痕**：结构或口径发生变化时，在页内或提交信息里说清"为什么这么改"。

---

## 4. 调整规则本身

改开关、级别、忽略项，编辑 `harness.config.json`（机制见 `scripts/lib/runner.mjs`）：

```jsonc
{
  "rules": {
    "enabled": null,          // null = 全跑；设数组则只跑这些（VAL-001 校验 ID 有效）
    "disabled": ["SRC-003"],  // 本仓现状：SRC-003 已关
    "TXT-010": "warn"         // 逐条改级别：rules[ID] 优先于 catalog
  },
  // 忽略：文件（可加 #规则ID）
  "ignore": ["src/pages/appendix/benchmarks.mdx#MDX-009"],
  // 阈值
  "thresholds": {
    "maxLines": 700,              // TXT-004 缺省（profile 可覆盖）
    "maxHeadingDepth": 4,         // MDX-003
    "maxConsecutivePoints": 5,    // TXT-010
    "pointLengthForCollapse": 60  // TXT-010 短要点定义
  },
  // 页面类型 → 必备章节（注意键名是 pageTypes）
  "pageTypes": {
    "chapter": {
      "match": ["part*/*.mdx"],
      "requireSections": [["小结", "TL;DR"], ["参考资料", "延伸阅读"]],
      "requireChapterSummary": true,   // → TXT-007
      "requireReferenceSection": true  // → SRC-009
    }
  }
}
```

- profile 匹配逻辑见 `scripts/lib/harness.mjs`（loadPages）；改 `match` 前先确认命中情况。
- 改配置前先想清楚：**是页面缺内容，还是规则定错了**。

---

## 5. 新增一条规则的做法

1. 在 `scripts/lib/rules.mjs` 实现函数，并在底部 RULES 注册表登记。
2. 在 `.agents/rules/catalog.json` 加一条（含 severity），否则 VAL-002 报"已实现但未登记"。
3. 在 `scripts/selftest.mjs` 加一个 fixture 用例（`npm run teeth` 验证门禁真会报）。
4. 在本文件第 2 节补一行：检查什么、怎么修。
5. 跑一遍全量，确认没有误报（误报比漏报更伤——没人看的报告会直接被忽略）。
