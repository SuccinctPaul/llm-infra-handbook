---
name: write-page
description: 新增或重写《云端大模型推理手册》的页面时使用。覆盖页面归属与骨架判定、事实与引用规范、MDX 格式约束、校验与导航登记的完整流程。
---

# 写一页

## 0. 先读规则

| 需要 | 文件 |
|---|---|
| 这页放哪、属于哪类页、骨架 | `.agents/rules/01-architecture.md` |
| 语气、可扫读、可验证结果 | `.agents/rules/02-content.md` |
| 事实、引用、性能口径 | `.agents/rules/03-sources.md` |
| frontmatter、MDX、链接、排版 | `.agents/rules/04-format-mdx.md` |

规则与本文件冲突时，以 `.agents/rules/` 为准。

## 1. 定位置

1. **归属**：按 `.agents/rules/01-architecture.md` 第 2 节的五个问题依次判定，落到某个部分与页面类型。
2. **类型**：正文章节 / 部件导言 / 深挖篇 / 延伸篇 / 附录 / API 参考 → 决定必备 H2。
3. **slug**：kebab-case 英文、表达主题、短期不改（`kv-cache-infra`）。
4. **建页**：

   ```bash
   node scripts/new-page.mjs <profile> <slug> [--title "标题"] [--dir sub/dir]
   # 例：node scripts/new-page.mjs chapter quota-management --title "延伸 · 配额与准入治理" --dir part3
   # 例：node scripts/new-page.mjs deploy-eng network-and-ports --title "7.3 网络需求与端口清单"
   ```

   `<profile>` 取 `harness.config.json` 的 `pageTypes` 键（`chapter` / `deep` / `delivery` / `deploy-eng` / `labs` / `part-index` / `delivery-index` 等）；`--dir` 是 `src/pages/` 下的子目录，不给就落在内容根目录。
   脚本会生成 frontmatter + 骨架，并按 profile 给出 `sidebar_position` 建议；**侧边栏条目仍需人工在 `vocs.config.ts` 登记**（`npm run sync-nav` 可查出漏登记）。
   页面模板在 `templates/page.mdx`（profile 专用模板优先），需要调整改它，别改生成结果。

## 2. 写内容

- **结论先行**：开头一段说清这页解决什么、读完能做什么。
- **术语首现给一句大白话**，新术语登记进 `src/pages/appendix/glossary.mdx`。
- **每条命令后写"应该看到什么"**（退出码 / 日志行 / 指标 / 产物）。
- **对照表优先**于长段描述；并列事实用表格。
- **性能数字标口径**（硬件、引擎版本、并发、样本量、SLO 口径、来源）。
- **版本敏感项标「以官方文档为准」**。
- 踩坑路径前置：先说这条路会怎么失败。

## 3. 自检

```bash
node scripts/validate.mjs     # 必须 0 error
```

warn 逐条判定：真问题就修；误报就改 `harness.config.json` 的规则级别或 profile。

再过 `.agents/rules/05-validation.md` 第 3 节的人工清单（9 条）。

## 4. 收尾登记（漏了会被校验器报出来）

| 位置 | 何时要动 |
|---|---|
| `vocs.config.ts` sidebar | 每次新增页面（脚本已插入，确认位置与文案） |
| `src/pages/partN/index.mdx` 章节导航表 | 新页属于该部分时加一行 |
| `src/pages/appendix/code-mapping.mdx` | 该页有配套实验代码时登记 |
| `structure.md` | 结构真的变了才改，且先说明 |

## 5. 交付说明

输出三件事：

1. 这一页写了什么、放在哪个位置、属于什么类型；
2. `validate.mjs` 的结果（error / warn 数）；
3. 遗留 warn 与未核实项（写清"以官方文档为准"）。
