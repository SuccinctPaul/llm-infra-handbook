# Harness 说明书

> 面向**人**：想知道"这个仓库靠什么保证质量"时读这一页。
> 面向 **agent**：先读根目录 `AGENTS.md`，再按需读 `.agents/rules/` 与 `.agents/skills/`。

## 一句话

这个仓库把「写书」这件事拆成三层，各管一件事：

| 层 | 回答 | 位置 | 谁执行 |
|---|---|---|---|
| **rules** | 必须遵守什么 | `.agents/rules/*.md` | 人和 agent 都要读 |
| **skills** | 怎么做完一件事 | `.agents/skills/*/SKILL.md` | agent 按需加载 |
| **scripts** | 怎么机械验证 / 生成 | `scripts/*.mjs` | 机器跑 |

## 目录

```text
llm-infra-handbook/
├── AGENTS.md               # 唯一入口：地图 + 硬约束 + 流程 + skills 索引
├── .agents/                  # agent 约束与流程（本仓库唯一正本）
│   ├── rules/               #   约束（常驻，opencode.jsonc → instructions 自动加载）
│   │   ├── 01-architecture.md   #   信息架构：归属、类型、骨架、命名、导航编号
│   │   ├── 02-content.md       #   表达：语气、可扫读、可验证结果、空话黑名单
│   │   ├── 03-sources.md       #   数据来源：分级、引用、口径、单一事实来源
│   │   ├── 04-format-mdx.md    #   格式：frontmatter、MDX 安全、链接锚点、排版
│   │   └── 05-validation.md    #   校验：规则 ID 表 + 提交前人工清单
│   └── skills/              #   流程（按需加载，Agent Skills 标准格式，opencode.jsonc → skills 声明）
│       ├── write-page/SKILL.md
│       ├── review-page/SKILL.md
│       └── fact-check/SKILL.md
├── scripts/                # 执行（零依赖 Node ≥18）
│   ├── validate.mjs        #   主校验器：23 条规则，分级，error 阻断
│   ├── new-page.mjs        #   页面脚手架 + 自动登记侧边栏
│   ├── sync-sidebar.mjs    #   四处导航对账
│   ├── stats.mjs           #   页数 / 行数 / 统计
│   └── lib/harness.mjs     #   公共工具：侧边栏解析、sidebar_position 自然序
├── templates/              # 页面模板（new-page.mjs 与 write-page 共用）
├── harness.config.json     # 校验配置：规则级别、阈值、页面类型 profile
└── docs/harness.md         # 本文件
```

## 常用命令

```bash
node scripts/validate.mjs             # 全量校验（error → 退出码 1）
node scripts/validate.mjs --json      # 机器可读
node scripts/validate.mjs --strict    # warn 也算失败
node scripts/new-page.mjs part3 my-topic "延伸 · 我的主题" [--dry-run]
node scripts/sync-sidebar.mjs --check # 导航对账（--fix-nav 可自动补导航表）
node scripts/stats.mjs                # 站点统计
```

零依赖，**不需要 `npm install`**；只有 `npm run dev/build` 才需要装依赖。

## 校验规则一览

46 条规则，6 组。完整说明见 `.agents/rules/05-validation.md`。

| 组 | 覆盖 |
|---|---|
| `IA-*` | 信息架构：孤儿页、悬空链接、必备章节、页面过薄 |
| `CT-*` | 内容表达：H1 唯一性、标题一致、层级、空话、中英空格 |
| `SRC-*` | 数据来源：死链、锚点失效、引用格式、性能口径、版本标注 |
| `FMT-*` | 格式：frontmatter、代码围栏、语言标注、MDX 敏感字符、表格列数 |
| `VAL-*` | 导航：导言导航表覆盖率、`sidebar_position` 顺序 |

**级别**：`error` 阻断提交，`warn` 提示并在报告里逐条列出。

**配置**：级别、阈值、忽略项、页面类型 profile 全在 `harness.config.json`；
改规则先想清楚是**页面缺内容**还是**规则定错了**。

## Skills 与 rules 为什么放在 `.agents/`

`.agents/skills/<id>/SKILL.md` 用的是 [Agent Skills](https://agentskills.io) 开放标准（frontmatter `name` / `description` + Markdown 正文），
`.agents/rules/*.md` 通过 `opencode.jsonc` 的 `instructions` 常驻加载：

```jsonc
// opencode.jsonc
{
  "instructions": [".agents/rules/*.md"],
  "skills": [".agents/skills"]
}
```

`.agents/skills` 经 `skills` 字段显式声明，OpenCode 按 `description` 按需加载；
根 `AGENTS.md` 的索引表指向 `.agents/skills/`，其他工具（Claude Code / Codex / Cursor）同样可读。
本仓库只有一份正本，不放薄壳，不做多目录同步。

## 与既有内容的关系

- `.agents/rules/` 的规则来自本书的既有实践（页面骨架、引用惯例、版本标注口径）。
- 校验器在现有 64 页上的首跑结果：**0 error / 19 warn**，其中 19 条全部是真实问题，已在落地时逐条修复（标题不一致、缺章节、缺版本标注、`sidebar_position` 与侧边栏顺序不一致）。
- 仓库目前**没有 CI**，校验靠本地执行；接入 CI 只需在 `npm run check` 之上加一步。

## 演进约定

- 加规则：在 `scripts/lib/rules.mjs` 实现 → 在底部 RULES 注册 → 在 `.agents/rules/catalog.json` 加条目 → 在 `scripts/selftest.mjs` 加用例 → 在 `.agents/rules/05-validation.md` 补一行 → 跑全量确认无误报。
- 加 skill：新建 `.agents/skills/<id>/SKILL.md` → 在 `AGENTS.md` 的索引表加一行。
- 改规则先想清楚是**页面缺内容**还是**规则定错了**。
