# AGENTS.md — 云端大模型推理：从模型原理到 MaaS 平台

> 从 0 开始理解、搭建并优化一套高可用、高性能、低成本的 Model-as-a-Service 平台。
> 模型结构、硬件、算子、引擎、网关、缓存、调度，都是达成这一目的的手段；MaaS 工程是终点。
>
> 站点框架是 [Vocs](https://vocs.dev)。正文在 `src/pages/`，全书结构总纲在 `structure.md`。

## 0 · 硬约束（每次动手前先看）

1. **不手写页面文件** —— 一律 `npm run new <profile> <slug>`，模板是骨架的唯一来源。
2. **不跳过校验** —— 说「做完了」之前必须 `npm run check` 通过（exit 0）。
3. **不改门禁来让它通过** —— 改 `harness.config.json` 绕过等于删掉规则。
4. **不写占位符引用** —— `xxxx` / 截断的 DOI 是伪造指纹，比没引用更糟（SRC-004）。
5. **不改规则只改一处** —— `harness.config.json`（机器读）与 `.agents/rules/05-validation.md`（人读）必须同步改，`VAL-002` 会拦住漂移。
6. **每一页必须登记进 sidebar** —— Vocs 不自动收录页面，漏登记等于该页不存在（ARC-002）。
7. **章节号连续** —— 一个目录下的 `chapter-N.md` 编号不能跳号（ARC-004）。

## 1 · 地图

```
src/pages/
├── index.mdx              首页
├── introduction/          导言 · 全书地图 · 写作结构
├── part0/                 第零部分 理论基础层：LLM 算法原理 + 计算机系统（0.1–0.13）
├── part1/                 第一部分 地基层：推理与 LLM 基础原理
├── part2/                 第二部分 引擎层：把模型在硬件上跑快
├── part3/                 第三部分 平台层：把引擎变成可运营的 MaaS
├── part4/                 第四部分 生态实践层：业界怎么做 · 端到端调优
├── part5/                 第五部分 自建机房生产级 MaaS（Capstone，5.1–5.11）
├── part6/                 第六部分 RSI 自动化：系统迭代闭环（第 24 章）
├── delivery/              服务商篇：平台交付与代运营（6.1–6.10）
├── deploy-eng/            部署工程篇：交付现场技术参考（7.1–7.13）
├── labs/                  实战实验室：20 个从零到生产的实验
├── appendix/              附录 A–H：术语表、参考资料、开源清单、基准、学习路径、代码映射、FAQ、速查卡片
└── reference/             参考：API 索引、指标、连接器、配置词典、规格速查

public/diagrams/         理论层的 SVG 图（attention、Transformer、三要素、生命周期与总览）

structure.md               全书结构总纲（理论基础层 + 五部分 + 第六部分 RSI + 服务商篇 + 部署工程篇 + 附录 A–H），与实现同步
```

页面命名：

| 类型 | 命名 | 例子 |
|---|---|---|
| 章 | `partN/kebab-case.mdx` | `part1/modern-architectures.mdx` |
| 理论章 | `part0/0.N` 语义 | `part0/transformer-and-sequence-modeling.mdx`（title `0.1 …`） |
| 深挖页 | `partN/*-deep-dive.mdx` | `part1/attention-and-rope-deep-dive.mdx` |
| 部分导言 | `partN/index.mdx` | `part3/index.mdx` |

第零部分的 H1 是 `0.N 标题`，不是 `第 N 章`；它不参与 ARC-008 的 1–24 章对账，但必须登记 sidebar 与 `structure.md` §2.0.0。`0.10` 起的 `sidebar_position` 用引号保持两位小数。

## 2 · 命令

```bash
npm run check          # 通用层校验（harness）：信息架构 / 表达 / 来源 / MDX
npm run check:json     # 同上，机器可读
npm run check:strict   # warn 级也失败
npm run build          # 校验 + vocs 构建
npm run teeth          # 门禁自检：证明每个门禁真的会报错
npm run new <profile> <slug>   # 从模板脚手架
npm run sync-nav       # sidebar ↔ 内容树对账
npm run stats          # 内容统计
```

**提交前必跑**：`npm run check`。pre-commit hook 会自动跑。

`npm run check` 的失败项分三类：
- **error** —— 必须修
- **warn** —— 判断题，决定了就得做
- **known** —— 已登记的存量问题（`harness.baseline.json`），不拦但会报；新增同类问题会拦

## 3 · 规则（常驻，必须遵守）

`.agents/rules/` 五个文件，每次会话自动加载（`opencode.jsonc` → `instructions`）：

| 文件 | 管什么 | 规则 ID |
|---|---|---|
| `.agents/rules/01-architecture.md` | 放哪、叫什么、怎么登记 | ARC-* |
| `.agents/rules/02-content.md` | 怎么写、怎么让读者能验证 | TXT-* |
| `.agents/rules/03-sources.md` | 数字从哪来、同一指标口径是否一致 | SRC-* |
| `.agents/rules/04-format-mdx.md` | 怎么写才能构建通过 | MDX-* |
| `.agents/rules/05-validation.md` | 规则 ID 总表 + 人工清单 | VAL-* |

**本仓库的页面骨架**（`harness.config.json` → `pageTypes`）：

| profile | 必需段落 |
|---|---|
| `chapter` | 功能概述 · 核心内容 · 小结 · 参考资料 |
| `deep` | 小结 · 参考资料 |
| `part-index` | （无） |
| `appendix` / `reference` | （无） |

**版本敏感参数一律标注**「以官方文档为准」——引擎 flag、配置字段、API 参数都随版本变。

## 4 · Skills（按需加载）

用 `skill` 工具按 ID 加载，或在提示里写 `@skill-id`。

| Skill | 何时用 | 做什么 |
|---|---|---|
| `write-page` | 新建页面，或重写一个校验不过的页面 | 脚手架 → 填骨架 → 登记 sidebar → 校验 → 修 |
| `review-page` | 审阅既有页面，或发布前 | 结构 → 构建 → 来源 → 内容真伪，四层递进 |
| `fact-check` | 核实某个数字、引用、API flag | 回到一手来源，同时验证「存在」与「是这一篇」 |

## 5 · 流程

### 写一页

1. 读 `.agents/rules/02-content.md` 与 `.agents/rules/04-format-mdx.md`
2. `npm run new chapter <slug> --title "标题" --dir partN`
3. 填 frontmatter（`title` / `description` / `sidebar_position`）+ 骨架段落
4. `npm run sync-nav --write` 登记 sidebar
5. `npm run check` 修到全绿
6. `npm run build` 确认能构建

### 审一页

1. `npm run check` 看结构类问题
2. `review-page` skill 做四层审阅
3. 报告按严重度排序：Blocker / Should fix / Consider

### 核实一个论断

1. `fact-check` skill
2. 回到一手来源：**同时**验证「存在」与「是这一篇」
3. 核实不了的显式标「未核实」并给复查入口，不要猜

## 6 · 人工清单（机器查不出）

- [ ] 推导是否真的成立（RoPE / softmax 数值稳定性 / goodput 公式）
- [ ] 引擎行为描述是否与对应版本的官方文档一致
- [ ] 容量与成本估算的前提假设是否写明
- [ ] 页面归属的部分/章是否正确
- [ ] 语气是否像人写的
