# 云端大模型推理手册 · 工作说明

> 本文件是本仓库的**唯一入口**：任何 agent（OpenCode / Claude Code / Codex / Cursor…）读到这个仓库，
> 先读这里，再按需读 `rules/` 与 `skills/`。人也按这套流程维护。

## 这是什么

《云端大模型推理：从模型原理到 MaaS 平台》的 Vocs 文档站。

- 页面：`src/pages/**/*.mdx`，路由 = 路径去掉 `.mdx`（`part1/index.mdx` → `/part1`）
- 导航：`vocs.config.ts` 的 sidebar 是**唯一权威**（顺序、命名、归属）
- 规划：`structure.md` 是**写作意图**；与实际页面冲突时以页面与 sidebar 为准
- 规模：4 部分 23 章 + 深挖/延伸篇 + 附录 A–G + API 参考

## 动手前必读

| 做什么 | 读哪个文件 |
|---|---|
| 判断页面归属、类型、骨架 | `rules/01-architecture.md` |
| 写正文（语气、可扫读、可验证结果） | `rules/02-content.md` |
| 事实、引用、性能口径、单一事实来源 | `rules/03-sources.md` |
| frontmatter、MDX、链接、排版 | `rules/04-format-mdx.md` |
| 提交前校验 | `rules/05-validation.md` |

**skills（本仓库自带，按需加载）**

| 何时用 | 读这个文件 |
|---|---|
| 新增或重写一页 | `skills/write-page/SKILL.md` |
| 评审已有页面 | `skills/review-page/SKILL.md` |
| 核验事实与性能数字 | `skills/fact-check/SKILL.md` |

## 硬约束（不可协商）

1. **新增页面必须登记 `vocs.config.ts`**，否则孤儿页校验报错（IA-001）。
2. frontmatter 必含 `title` / `description` / `sidebar_position`；H1 与 title 语义一致。
3. **代码块外不得出现 `{` `}` `<Tag>`** —— MDX 会当表达式/组件解析，直接构建失败（FMT-004）。
4. 代码块必须标语言；围栏必须闭合。
5. 中文与英文/数字之间留一个空格；中文引号用 ASCII 双引号 `"`；中文语境用全角标点。
6. **性能数字必须标口径**（测量条件 + 来源 + SLO 口径）；版本敏感项标「以官方文档为准」。
7. 章节/深挖/延伸页结尾保留「小结」与「参考资料」；部件导言页保留「章节导航」。
8. 一个事实只在权威出处定义，其余页面给链接，不复制全文。
9. **改标题 = 改锚点**：所有指向它的链接必须同步更新。
10. 不擅自改 `structure.md` 的规划意图；结构确需变更时先说明再改。

## 常用命令

```bash
node scripts/validate.mjs             # 全量校验（error 阻断提交，warn 提示）
node scripts/validate.mjs --json      # 机器可读
node scripts/new-page.mjs <part> <slug> "标题"   # 建页 + 登记侧边栏
node scripts/sync-sidebar.mjs --check # 报告四处导航漂移
node scripts/stats.mjs                # 页数 / 行数 / 字数
npm run dev                           # 本地预览（需要先 npm install）
```

## 提交前

```bash
node scripts/validate.mjs    # 必须 0 error
```

再过一遍 `rules/05-validation.md` 第 3 节的人工清单（9 条）。

## 边界

- 本仓库**只放文档**；附录 F 规划的 `code/` 实验目录尚未创建。
- 脚本零依赖、Node ≥ 18；**不要为了脚本引入依赖**。
- 仓库目前没有 CI，校验靠本地执行。
