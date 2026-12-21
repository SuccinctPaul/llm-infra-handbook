# MaaS 作为 SWE 案例：RSI 能力调研备忘

> 调研日期：2026-11-17
> 检索截止：2026-11-17（arXiv API、官方文档与博客）
> 目标：判断《云端大模型推理手册》是否新增一章，主题为「MaaS 作为 SWE 的一个案例，探索增加 RSI 能力」
> 结论：**已落为第六部分第 24 章（2026-11-17）；主线是「有界 RSI」，不是「平台自主进化」**

---

## 0. 一页纸结论

| 问题 | 结论 |
|---|---|
| 值不值得写 | 值得。它能把散在 0.6、0.7、23 章、评测闭环、压测、发布灰度里的东西接成一个闭环 |
| 写成什么 | 第六部分第 24 章，`sidebar_position: 24.1`，实际 382 行；Part 6 导言 `24.0` |
| 核心论点 | MaaS 是 SWE 的极端案例：可测量的目标、可回滚的变更、但验证成本高且流量非平稳；因此只做「可验证子空间里的有界 RSI」 |
| 最强证据 | SWE-RL / DGM / ELITE；ServerBench / Herschel / InfraRSI；RSI Tax / TRUST / Third Eye |
| 哪些环节能用 | 引擎参数、测试/故障复现、profile/RCA、告警阈值、离线缓存/路由/扩缩容搜索、IaC 草稿 |
| 哪些环节有条件 | 在线路由权重、PD 配比、KV 驱逐/TTL、kernel/算子替换（无独立正确性门时）、量化、投机解码、模型 canary、LoRA、租户配额、容量规划 |
| 哪些环节不能用 | 鉴权/API Key、租户隔离/缓存键、计费/定价/SLA、PII/Guardrail、DB schema、模型权重/tokenizer/template 替换、驱动/引擎大版本、多区域切流 |
| 最大风险 | 把 2026 年预印本当生产事实；把 benchmark 增益当能力扩展；把「自动调参」包装成「自我进化」 |
| 不建议 | 开放式自治的生产承诺；原「延伸篇 4.35」方案仅作备选记录 |
| 下一步 | 批准后 3 天写页 + 0.5 天校验；若要配实验，另加 3–5 天 |

一句话：**这一章的价值不在预测 RSI，而在给读者一套判据——哪些变更可以交给 agent 闭环、验证要花多少钱、自治到哪一级必须停。** 逐环节的判定矩阵、五道门与建设顺序见 §3.4–3.8；这里只给一页纸结论。

> **落地更新（2026-11-17）**：用户决定单独成篇，已落为 `src/pages/part6/` 的导言 + 第 24 章；全书「1–23」范围同步到「1–24」，服务商篇 6.x 不重排。§4 的 A/B 对比保留为决策记录，最终选 B（第 24 章）。应用案例见 24.1；瓶颈、突破点与研究空白见 24.10；硬件 RSI 与“芯片像 3D 打印”的验证见 24.11；完整难点/可行性/成本模型见 `part6/hardware-rsi-deep-dive`。

---

## 1. 问题定义：先拆掉三个歧义

### 1.1 「MaaS 作为 SWE 案例」有三层读法

| 读法 | 主体 | 反馈信号 | 与本书的关系 | 建议 |
|---|---|---|---|---|
| A. MaaS 平台本身是一个软件系统 | 引擎、网关、K8s 配置、调度策略 | benchmark、SLO、goodput、成本 | 主线：平台工程 | 作为本章主体 |
| B. MaaS 仓库是 SWE agent 的训练/评测环境 | coding agent | 任务通过率、隐藏测试 | 方法：怎么造任务、怎么验证 | 作为证据与实验方法，不喧宾夺主 |
| C. MaaS 平台获得自我改进能力 | agent + 平台 | 生产指标、变更结果 | 目标：RSI | 只写「有界」部分，开放式 RSI 标为开放问题 |

三者不是一回事。A 是「用 SWE 的视角看 MaaS」，B 是「把 MaaS 当 SWE benchmark」，C 是「让 MaaS 自己变强」。本章应把 A 作为骨架，B 作为验证手段，C 作为收敛后的工程问题。

### 1.2 RSI 的三个层次

RSI（Recursive Self-Improvement，递归自我改进）常被混用。按「改什么」拆成三层，边界立刻清楚：

| 层次 | 改什么 | 典型反馈 | 代表工作 | 本书是否覆盖 |
|---|---|---|---|---|
| 权重级 | 模型参数、训练配方 | loss、reward、benchmark | SWE-RL、SEAL、Absolute Zero | 不覆盖；属于训练书 |
| Harness 级 | 提示、工具、循环、上下文管理、记忆 | 任务通过率、token 成本 | DGM、ELITE、HarnessFlow、Meta² | 0.6 有基础；本章补闭环 |
| 平台级 | 引擎代码、算子、部署配置、调度/缓存策略、容量策略 | goodput、TTFT/ITL、成本、错误率 | ServerBench、Herschel、InfraRSI、AlphaEvolve | 散落在 part2–part4；本章补「怎么闭环」 |

本书是推理与 MaaS 工程书，不应写权重级 RSI。平台级是主战场，harness 级是平台级的一种特例（运维 agent 的 harness 也可以被优化）。

### 1.3 本章不承诺什么

写之前先把「不承诺」写进页首，能避免整章跑偏：

- 不承诺无人值守的生产变更；
- 不承诺「越跑越强」的单调曲线；
- 不承诺一个集群的最优配置能迁移到另一个集群；
- 不把 SWE-bench 分数当成 MaaS 生产能力；
- 不把「agent 能改配置」说成「平台会自我进化」。

---

## 2. 证据地图：哪些已经发生，哪些还没有

> 证据分级：A = 同行评审或生产系统论文；B = 预印本 + 可复现代码/实验；C = 预印本或立场文章，尚无独立复现。所有数字都带原始口径，不跨条件比较。

### 2.1 代码侧：SWE agent 已经能改「自己的 harness」

| 工作 | 设定 | 关键结果（原文口径） | 证明了什么 | 不能证明什么 |
|---|---|---|---|---|
| SWE-bench [S1] | 2,294 个真实 GitHub issue，12 个 Python 仓库 | 最强模型 Claude 2 仅解决 1.96% | 真实仓库级修复是可持续的评测对象 | 当时的模型能力不等于现在 |
| SWE-bench Verified [S2] | 500 个工程师确认可解的子集 | 人工验证，降低脏题 | 需要一个「可解性」过滤后的基准 | 仍是公开集，存在污染风险 |
| SWE-agent [S3] | 自定义 agent-computer interface（ACI） | SWE-bench pass@1 12.5% | harness/接口设计能显著改变 agent 表现 | 不能说明模型本身变强 |
| SWE-RL [S4] | 在开源软件演化数据上做 RL | Llama3-SWE-RL-70B 在 Verified 上 41.0% | 软件工程数据可以反哺推理能力 | 训练成本与数据管线未在本书范围 |
| DGM [S5] | agent 改自己的代码，按 benchmark 选择 | SWE-bench 20.0% → 50.0%；Polyglot 14.2% → 30.7% | 自我改代码 + 经验归档可以形成增益 | 有沙箱与人工监督；不是无人值守 |
| ELITE [S6] | 不做候选的下游任务评估，只做结构/运行有效性检查 | SWE-bench Pro 60.0% → 85.6%；DGM 86.7%、HGM 88.3%；相对 DGM/HGM 的演化墙钟时间降 8.8×/3.2× | 「评估税」可以用结构信号部分替代 | 只在特定基准与配置下成立 |

**判断**：代码侧的 RSI 证据最强，但强在「有明确测试、可反复执行、失败可回滚」的任务。MaaS 的平台变更恰好也有这三类特征，所以可迁移；但不能直接外推到生产流量。

### 2.2 系统侧：agent 已经能设计/优化 serving 系统

| 工作 | 设定 | 关键结果（原文口径） | 对本章的意义 |
|---|---|---|---|
| ServerBench [S7] | 11 个 coding agent、3 种部署，让 agent 设计完整 LLM serving 系统 | Claude Sonnet 5.5 在 Gemma E4B 上 2.97 dollars-per-dollar，为 vLLM 参考实现的 4.87×；33 次运行中 22 次通过独立验证，13 次超过最强基线 | 最接近「MaaS 作为 SWE 案例」的直接证据：agent 能在 serving 任务上做设计、实验与被验证 |
| Herschel [S8] | 生产 MaaS 的按需 profiling + AI agent 改引擎/算子 | 6 个月约 17,000 条 trace、120+ 模型变体、10+ 加速器；23% 的 trace 发现低效模式；采集开销 TTFT <0.5%、TPOT 7%；变更经专家评审后部署 | 生产环境里已经有「agent 提议 + 人审 + 受控实验」的形态，但还不是自动合并 |
| ROCm InferaSim [S9] | 用少量 anchor 测量 + 解析模型 + 调优 agent 搜配置 | 穷举约 25,000 GPU-hours；11 个 anchor 用 9.1 GPU-hours 覆盖 226 个配置（实测 204 GPU-hours）；ITL 中位误差 8.1%；5 候选短名单落在最优可行配对的 12% 内 | 说明「搜索成本」可以被模型摊薄；但仿真误差需要被计入验收 |
| InfraRSI [S10] | 训练基础设施的五阶段 RSI 工作流 | 四个单机/多机 dense/MoE 负载，最高 2.75× 加速；平均 MFU 17.4% → 30.0% | 虽然对象是训练，但「固定任务契约 + 噪声校准 + 经验库 + 审计」的流程可直接搬到推理平台 |
| AlphaEvolve [S11] | 进化式 coding agent，改代码并用评估器打分 | 优化 Google 数据中心调度算法、简化加速器电路、加速自身训练；找到 4×4 复数矩阵 48 次标量乘法的算法 | 生产级基础设施的代码/算法可以被 agent 闭环改进 |
| BOXBOX [S12] | 长跑性能优化中递归修改 harness | PerfRace 上 Speedup@4h 1.70×，最强基线 1.54× | 「任务进行中改 harness」可行，但收益是有限的、按预算比较的 |

**判断**：系统侧的可行性已经从「论文 demo」走到「生产辅助」。Herschel 是最重要的锚点：它证明生产 MaaS 可以有 agent 参与优化，但关键定语是 **expert review before deployment**。本章应把这个定语写进架构，而不是省略。

### 2.3 运维侧：自愈还很远，RCA 是当前落点

| 工作 | 设定 | 关键结果 | 说明 |
|---|---|---|---|
| AIOpsLab [S13] | 微服务云环境、故障注入、负载、遥测、agent 评测框架 | 提出面向 AgentOps 的评测框架 | 运维 agent 需要「环境 + 故障 + 遥测 + 评分」四件套，不能只看聊天记录 |
| CloudIR-Bench [S14] | 5 个云系统的真实事故报告 | 首个公开的 incident report RCA/缓解基准，含 8 种 LLM 方法 | 事故文本是重要证据源，但公开数据仍少 |
| EviRCA [S15] | 把证据提取与 LLM 推理解耦 | OpenRCA 上正确率 40.6%–43.9%，此前基线最高 15.2%；token 降 15–26×、时间降 3–20× | 当前瓶颈是「判断已提取的证据」，不是「搜不到证据」 |

**判断**：运维侧可以写「RCA 助手 + 受控修复建议」，不能写「自愈闭环已成熟」。把 AIOps 当成 RSI 的入口，而不是 RSI 的证明。

### 2.4 反面证据：RSI 的税、不持久与统计陷阱

这一组是本章的「刹车」，也是区别于营销文的关键。

| 工作 | 发现（原文口径） | 工程含义 |
|---|---|---|
| RSI Tax [S16] | 六种方法、两个模型；bounded-note 基线在准确率上匹配或超过 Meta-Harness、EvoSkill、RRSI，总 token 省 65.6%–71.0%；三种 RSI 方法里验证占 RSI 税（token 成本）的 74.8%–93.6%；相当一部分成本花在后续不再使用的状态/工件上 | 不能只算「改进后的收益」，必须算「改进过程本身的成本」；验证是主成本 |
| TRUST [S17] | 贪心门把 45.59% 的劣质更新当成改进接受；统计门降到 2.78%，且最终分数更高 | 选择器比生成器更决定 RSI 的质量；要用序贯检验/多重比较，不是「涨了就收」 |
| Third Eye [S18] | 五个 3–8B 模型、数学/代码；立即选出的效用接近零，继续一次更新后平均再降 1.78 个百分点（95% 区间 [0.68, 2.88]）；候选平均的立即效用已经为负 | 要评估「更新后的更新」，不是只看选择时的分数；持久性是独立指标 |
| Elicitation or Expansion [S19] | harness 优化的 pass@1 优势在更大尝试预算下可能反转；聚合增益会掩盖困难任务上的缺口 | 要区分「把已有能力引出来」与「扩展能力边界」；只看平均值会高估 |
| SIRIS [S20] | 13 个前沿模型在 LLM serving 设计题上；识别出仿真器的局限，不等于能做出正确选择；自我复核能修复一些，也会引入新错误 | 仿真/回放不能替代真实决策；设计类变更必须留人审 |
| Conitzer [S21] | RSI 的定义、风险与博弈；作者认为我们还没有清晰的框架来思考 RSI 的可能结果 | 本章应避免给「RSI 会怎样」的宏观预测，只给工程判据 |

**判断**：2026 年的证据足以支持「有界 RSI 值得做」，但不足以支持「开放式 RSI 可以上生产」。本章的诚实感，正来自把这一组反证放在前面，而不是最后。

---

## 3. 可行性判断：能做、不能做、以及判据

### 3.1 现在可以做的（有直接或强迁移证据）

| 场景 | 为什么可行 | 证据 | 建议的自治级别 |
|---|---|---|---|
| 引擎配置/参数搜索（batch、并发、chunked prefill、PD 比例） | 目标可测、试验可重放、失败可回滚 | InferaSim [S9]、既有压测/调优页 | L2：agent 跑实验，人审合并 |
| 算子/kernel 生成与验证 | 正确性可用测试/形式化工具验证 | AlphaEvolve [S11]、LARK [S22] | L2；正确性门必须独立 |
| 回归测试生成、故障复现 | 失败信号明确、成本低 | SWE agent 系列 [S1–S6] | L2 |
| 运维 RCA 与修复建议 | 证据可结构化、建议可人审 | AIOpsLab [S13]、EviRCA [S15] | L1–L2 |
| 运维 agent 的 harness/提示/工具优化 | 有任务集、可 A/B | DGM/ELITE/HarnessFlow [S5–S6][S23] | L2 |
| 文档、runbook、告警规则的草稿 | 低风险、可审 | 工程常识 + 上述 | L1 |

### 3.2 暂时不能做的（无直接证据或爆炸半径过大）

- 生产流量下自动改路由/调度/限流策略；
- 自动改多租户隔离、配额、计费与鉴权；
- 无人工审批的 merge 到生产；
- 跨集群、跨模型直接迁移「最优配置」；
- 以单一 benchmark 分数为唯一目标；
- 让 agent 同时拥有「改代码 + 改配置 + 发布」三种权限。

### 3.3 决定可行性的五个变量

这五个变量建议直接做成章节里的判据表：

| 变量 | 在 MaaS 里怎么表现 | 判据（可写进验收） |
|---|---|---|
| 可验证性 | 有 benchmark、单测、正确性检查、SLO 门 | 变更是否能在沙箱内被独立验证？验证覆盖了哪些失败模式？ |
| 噪声 | GPU 抖动、多租户干扰、流量波动 | 重复次数、噪声地板、最小可检测效应（MDE）是否写明？ |
| 反馈延迟 | 一次压测几分钟到几小时；训练是几天 | 单次试验成本是否已知？预算是否封顶？ |
| 爆炸半径 | 一个配置可能影响全租户；一个 kernel 可能静默算错 | 能否 canary/影子流量？回滚时间是多少？ |
| 持久性 | 流量画像漂移后，昨天的增益今天是否还在 | 是否有 7/30 天复测？是否只看选择时分数？ |

**一句话判据**：只有当「验证成本 × 失败概率 × 爆炸半径」小于「增益 × 持久性」时，才值得把这一层交给 RSI。

### 3.4 我们的 MaaS 变更面：先把「能改什么」列成白名单

按本书[第 12 章](/part3/maas-architecture)与 [Part 5](/part5) 的参考架构，我们的 MaaS 不是「一个模型 + 一个网关」，而是十二层组件的组合。RSI 的讨论必须落到「哪一层、改哪个对象」，否则「平台自我改进」没有可执行含义。

| 层 | 组件（书内位置） | 可变对象 | 只读 / 禁区 |
|---|---|---|---|
| 接入层 | L4 LB、TLS 终结、WAF、长连接管理（[5.1](/part5/architecture)、12.2） | 超时、连接池、TLS 参数 | 证书/私钥、WAF 规则 |
| AI 网关 | 鉴权、租户配额、限流、SSE 扇出、语义缓存、模型/版本路由（[第 13 章](/part3/gateway-routing-tenancy)） | 路由权重、限流阈值、缓存开关 | API Key、租户白名单、计费口径 |
| 路由层 | prefix/PD/load/session/semantic 路由、级联（13.3） | 打分权重、亲和策略、级联阈值 | 租户隔离规则 |
| 引擎池 | vLLM/SGLang、TP/PP/EP、batching、chunked prefill、CUDA Graph、量化、投机解码（[第 8 章](/part2/engine-internals)、[第 10 章](/part2/pd-disaggregation)） | flags、并行度、batching、量化、投机 | 引擎大版本、驱动 |
| 算子层 | Triton/CUDA kernel、融合算子（[kernel 深挖](/part2/kernel-deep-dive)） | kernel 实现、tile/block、融合策略 | 数值语义与精度边界 |
| KV 层 | prefix cache、Radix、LMCache、Redis/Valkey、L0–L3、驱逐、缓存键（[第 14 章](/part3/kv-cache-infra)） | TTL、驱逐策略、分层阈值、预取 | 缓存键 schema、tenant 维度、salt |
| 调度/弹性 | K8s、Volcano、HPA/variant autoscaler、节点池、冷启动、drain（[第 15 章](/part3/scheduling-autoscaling)） | 副本数、扩缩阈值、冷却、PD 配比 | 节点池/配额上限、租户配额 |
| 模型/发布 | 注册表、权重、tokenizer、chat template、LoRA、canary、rollback（[4.10](/part4/model-release-canary)） | 发布策略、灰度比例、回滚判据 | 权重/tokenizer/template 的最终替换 |
| 控制面 | PostgreSQL、quota、config、audit、计量管道（12.5、[生产架构](/part3/production-maas-architecture)） | 配置项、只读查询、报表 | schema/migration、审计、账本 |
| 可观测 | metrics/logs/traces、告警、看板、SLO（[第 16 章](/part3/observability-slo)） | 告警阈值、看板、采样率 | SLO 合同、审计日志保留 |
| 安全/合规 | 多租户隔离、PII、Guardrails、审计（[安全治理](/part3/security-governance)） | 无（只读） | 所有策略 |
| 商业 | 定价、SLA、计费、合同（[第 17 章](/part3/cost-optimization)、[计量计费](/part3/metering-billing)） | 无（只读） | 所有 |

**三条纪律**：

1. **白名单而不是黑名单**：只有被显式列入变更面的对象才可写；其余只读。这条直接来自 InfraRSI 的 `init locks editable scope`，也是防止 agent「顺手改到隔壁」的最低成本手段。
2. **每个变更必须绑定验证器与回滚路径**：没有验证器的变更不进闭环；不能回滚的变更不自动合并。
3. **硬约束一票否决**：涉及安全、财务、正确性边界的变更，不参与收益评分，直接拒绝。

#### 自治级别定义

| 级别 | agent 能做什么 | 人做什么 | 典型环节 |
|---|---|---|---|
| L0 人工 | 无 | 分析、决策、执行 | 基线 |
| L1 助手 | 读、分析、提议 | 执行、审批 | RCA、profile 归因、文档 |
| L2 沙箱闭环 | 跑实验、改沙箱、出证据 | 审批合并/发布 | 配置搜索、kernel、缓存仿真 |
| L3 受监督自治 | 自动合并低风险变更 | 设边界、审计、处理异常 | 告警阈值、低风险配置 |
| L4 开放式 | 自改目标与架构 | 研究监督 | 不建议上生产 |

### 3.5 判定矩阵：可闭环、有条件、不可以

先区分三个词，否则会把「自动调参」写成「RSI」：

| 层次 | 定义 | 例子 | 算不算 RSI |
|---|---|---|---|
| 自动化 | 固定策略执行，不根据结果选点 | 定时跑脚本、固定网格 | 否 |
| 闭环优化 | 根据反馈选点，但优化器本身不变 | 贝叶斯调参、A/B 选配置 | 否，是 RSI 的前置 |
| RSI | 优化器/harness 根据经验改变，下一轮更强 | DGM、ELITE、经验库 | 是 |

A 表多数是「闭环优化」。要升级成 RSI，必须再加两件东西：**可复用的经验库**（记录为什么改、预测什么、结果如何）和**策略更新机制**（下一轮提案受上一轮影响）。没有这两件，叫「自动调参」更准确，也更不容易误导读者。

#### A. 可以闭环（建议 L1–L2）

| 环节 | 具体变更 | 验证器 | 为什么可以 | 上限 | 书内依据 |
|---|---|---|---|---|---|
| 引擎启动参数 | `max-num-seqs`、`gpu-memory-utilization`、`chunked prefill`、`max-model-len` | 固定负载压测 + 回放；重启即回滚 | 参数可枚举、结果可复现、失败可重启 | L2 | [第 8 章](/part2/engine-internals)、[配置搜索](/part3/config-search-methodology-deep-dive) |
| 并行/PD 配比 | TP/PP/EP、P:D 比例 | 联合搜索 + SLO 门；容量审批 | 交互项多，必须联合搜索；改配比影响一个池 | L2（提案 + canary） | [第 10 章](/part2/pd-disaggregation)、[配置搜索](/part3/config-search-methodology-deep-dive) |
| Kernel/算子 | Triton/CUDA 实现、融合策略 | 单测 + 形式化 + canary | 正确性可独立验证；单算子爆炸半径小 | L2，正确性门独立 | [LARK S22]、[AlphaEvolve S11] |
| 回归测试/故障复现 | 新增 test case、fixture | pass/fail + 人工抽样 | 失败信号明确、成本低；但测试本身可能错，不能自动改已有断言 | L2 | [S1–S6] |
| Profile 归因 | 只读分析 | perf counter + 回放 | 不改变生产；证据强 | L1 | [Herschel S8] |
| RCA/runbook | 只读分析、草稿 | 事故回放 + 人审 | 证据可结构化；建议可审 | L1 | [AIOpsLab S13]、[EviRCA S15] |
| 告警阈值/看板 | 阈值、查询、采样率 | 回放 + 低半径 | 影响面小、可回滚 | L1–L2 | 第 16 章 |
| 缓存 TTL/驱逐仿真 | 策略参数、分层阈值 | trace 回放 + 成本模型 | 仿真可复现；生产变更仍需 canary | L2（提案） | 14.2、14.8 |
| 路由权重离线搜索 | `score` 权重、亲和策略 | shadow + goodput | 离线可评估；上线需人审 | L2（提案） | 13.3、13.7 |
| 扩缩容参数整定 | 阈值、冷却、队列深度 | 回放 + 容量模型 | 可回放；节点层仍需人 | L2（提案） | 15.2 |
| IaC/配置生成 | manifest、Helm values、diff | dry-run + CI | 可 diff、可回滚 | L1–L2 | [控制面 API](/part3/control-plane-api) |
| 文档/检查单 | runbook、发布单 | 人审 | 低风险 | L1 | — |

#### B. 有条件（人审 + canary）

| 环节 | 为什么不能自动 | 需要的人类保留点 | 书内依据 |
|---|---|---|---|
| prefix-cache-aware 路由权重/亲和 | 流量非平稳；亲和过头会打热实例、引发 thrashing；还要兼顾租户公平 | 离线评估 → shadow → 小流量 canary → kill switch | 13.3、13.7 |
| PD 配比/池划分 | 配比是负载的函数；KV 传输与冷启动会改变最优解 | 容量审批 + canary + 回滚窗口 | 15.2 |
| KV 驱逐/TTL/分层阈值 | 驱逐错了是静默错误；可能跨租户污染；缓存价值与公平性冲突 | 仿真 → 单租户 canary → 全量 | 14.2、14.8 |
| 语义缓存阈值 | 碰撞会被对抗操纵；跨租户命中直接泄露答案 | 红队 + 安全评审；不做自动调参 | [语义缓存](/part3/semantic-caching) |
| 量化方案 | 改精度等价于改版本；缓存键与精度验收都要同步 | 精度验收 + 发布流程 + 缓存失效 | 14.7.1 |
| 投机解码配置 | 接受率与质量都随模型/流量变；收益不是单调的 | benchmark + 质量门 + canary | [投机解码数学](/part1/spec-decoding-math)、[第 17 章](/part3/cost-optimization) |
| 模型路由/级联阈值 | 质量-成本-租户 SLA 三目标；错路由会静默降质 | 离线评估 + 小流量 canary | [模型路由](/part3/model-routing-and-cascade) |
| 模型版本 canary | 质量、合规、缓存失效、回滚都要求人签字 | 发布审 + 自动回滚判据 | [4.10](/part4/model-release-canary) |
| LoRA adapter 加载 | 租户隔离与质量都可能被破坏 | 租户级验证 + 灰度 | [多 LoRA](/part3/lora-adapter-serving) |
| 多租户配额/公平权重 | 涉及合同、公平与商业策略 | 业务审批 + 审计 | [多租户调度](/part3/multi-tenant-scheduling) |
| 容量规划 | 资本开支与长周期；不是一次实验能收敛 | 人做决策，agent 只出草稿 | [容量规划](/part3/capacity-planning) |

#### C. 不可以（硬禁止）

| 环节 | 为什么不可以 | 失败后果 | 书内依据 |
|---|---|---|---|
| 鉴权/API Key 签发与轮换 | 安全边界；明文只返回一次、只存哈希；不可逆 | 越权、密钥泄露 | 12.6、[生产架构](/part3/production-maas-architecture) |
| 租户隔离/缓存键 tenant 维度 | 跨租户读取是静默泄露；错一次就是事故 | 数据泄露、计量错误 | 14.7、[安全治理](/part3/security-governance) |
| 语义缓存跨租户共享 | 语义键可被对抗碰撞 | 直接泄露他人答案 | [语义缓存](/part3/semantic-caching) |
| 计量/计费/定价/SLA 赔付 | 财务正确性、合同与审计；不是性能旋钮 | 少收/多收、商务纠纷 | [计量计费](/part3/metering-billing) |
| PII 脱敏/保留期 | 法律与合规；脱敏必须在入模前 | 合规事故、数据残留 | 安全治理 §4.1 |
| Guardrail 策略/阈值 | 政策与法律；误杀/漏放都要人担责 | 有害内容、业务误伤 | [Guardrails](/part3/guardrails-serving) |
| 缓存键 schema/salt/version | 少一个维度就静默输出错误 | 串味、错误输出、回滚失效 | 14.7 |
| 控制面 DB schema/migration | 强一致、审计、数据迁移；失败不可逆 | 停机、丢数据 | [控制面 API](/part3/control-plane-api) |
| 模型权重/tokenizer/template 替换 | 质量、安全、缓存失效、合规 | 输出劣化、缓存污染 | [4.10](/part4/model-release-canary) |
| 驱动/CUDA/引擎大版本 | 全 fleet 爆炸半径；兼容性矩阵复杂 | 集群级故障 | Part 5、[部署工程](/deploy-eng) |
| 多区域切流/DR | RTO/RPO、数据驻留、监管 | 区域级事故 | [多区域](/part3/multi-region) |
| WAF/网络/密钥策略 | 安全边界 | 入侵、横向移动 | 安全治理 |

> C 表禁止的是「自动替换」，不禁止 agent 准备候选、跑评测、生成 canary 方案；B 表的「模型版本 canary」就是这个边界。

三张表的证据强度不同：A 表有直接或强迁移证据；B 表多数只有间接证据（serving 设计、profile、仿真），**没有生产级「路由/KV/扩缩容 RSI」论文**；C 表是硬约束，不需要证据。不要把 B 表写成已证明。

### 3.6 为什么：五道门 + 三条硬约束

把上面的表压成一句可复用的判据：**先看硬约束，再看五道门；硬约束一票否决，五道门决定自治级别。**

| 门 | 问什么 | 强信号 | 弱信号 | 不过会怎样 |
|---|---|---|---|---|
| G1 验证器 | 有没有独立、可重复、便宜的 oracle？ | 单测、形式化、隐藏测试 | 公开 benchmark、生产 SLO | RSI 税 > 收益 [S16] |
| G2 可逆性 | 能否在分钟级回滚？ | 配置、副本、路由权重 | schema、密钥、权重 | 一次错误长期污染 |
| G3 爆炸半径 | 影响 1 实例、1 租户，还是全 fleet？ | 单池、单租户 | 全租户、全 region | 小增益、大事故 |
| G4 可归因 | 能否把结果归因到这次变更？ | A/B + trace + 重复 | 单次观测、仿真 | 把噪声当增益 [S18–S20] |
| G5 责任 | 谁签字、谁审计、谁向租户解释？ | 可审计、可回滚 | 无人可签字 | 合规与合同风险 |

三条硬约束，独立于评分：

1. **安全边界**：鉴权、租户隔离、密钥、PII、Guardrails。目标是对抗性的，不是可优化的性能指标。
2. **财务/合同边界**：计量、计费、定价、SLA。要求的是正确性与可审计，不是「更便宜」。
3. **正确性边界**：缓存键、schema、模型版本。一次静默错误会让所有性能收益归零。

**用这五道门回看表格**：

- 引擎参数：G1 强（压测可复现）、G2 强（重启回滚）、G3 中（单池）、G4 中（需重复与噪声带）、G5 可人审 → L2。
- Kernel：G1 强（单测/形式化）、G2 强（单算子替换）、G3 小、G4 强（benchmark）、G5 可人审 → L2，但正确性门必须独立。
- 路由权重：G1 弱（流量会变）、G2 强、G3 中（租户）、G4 弱（多目标混杂）、G5 需人审 → 只能 L2 提案，不能 L3。
- KV 驱逐：G1 弱（静默错误难测）、G2 弱（缓存状态）、G3 中（租户）、G4 弱 → 只做仿真与 canary，不自动。
- 计费：G1 强（算术可对账），但 G5 与合同边界直接否决 → 不可以。
- 鉴权：G1 强（测试），但 G2/G3/G5 全部不过 → 不可以。
- 缓存键：G1 强，但属于正确性边界，且一次错误不可逆 → 不可以。

#### MaaS 与普通 SWE 的四个差异

这也是为什么不能直接把 SWE-bench 的结论搬到 MaaS 上：

| 维度 | 普通 SWE | 我们的 MaaS | 对 RSI 的含义 |
|---|---|---|---|
| 验证器 | 单测/编译，确定性强、秒级 | 压测/SLO/质量，统计性强、分钟到小时 | 必须重复、报噪声带与 MDE；验证成本本身就是主成本 [S16] |
| 状态 | Git 工作树，回滚是 revert | KV Cache、路由表、配额、在途请求 | 回滚要 drain + 失效缓存，不是「改回去」就完事 |
| 爆炸半径 | 一个仓库/一次构建 | 一个租户、一个池、全 fleet、甚至账单 | 必须 canary + 租户隔离 + 硬约束 |
| 正确性 | 测试通过 | 输出质量 + 租户隔离 + 计费 + 合规 | 正确性边界一票否决，不能用性能收益交换 |
| 成本 | CI 分钟 | GPU-hours + token + 人工评审 | 要有预算 governor，先算 RSI 税 |

#### 三类典型误判

| 误判 | 表现 | 证据 | 纠偏 |
|---|---|---|---|
| 把「elicitation」当「expansion」 | 公开 benchmark 涨了 10 个点，困难任务没变 | [S19] | 看 pass@k、困难任务切片与 held-out 流量，不只看均值 |
| 把「仿真」当「生产」 | 仿真显示 +8%，canary 只有 +0.5% | [S20] | shadow/canary 复核；仿真只用于剪枝与排序 |
| 把「一次增益」当「持久增益」 | 上线第一天 +5%，第 30 天回到基线 | [S18] | 7/30 天复测；按流量画像分层看 |
| 把「验证通过」当「值得做」 | 指标 +2%，但实验成本是收益的 3 倍 | [S16] | 记 RSI 税：GPU-hours + token + 人审分钟 / 接受变更数 |

#### 成本与反馈延迟：为什么有些环节只能离线

| 环节 | 单次试验成本 | 反馈延迟 | 需要样本 | 对 RSI 的含义 |
|---|---|---|---|---|
| 引擎参数 | GPU-分钟到小时 | 分钟到小时 | 每候选 3 次以上重复 | 可做小规模闭环；预算必须封顶 |
| Kernel | 秒级单测到小时级形式化 | 分钟到小时 | 每算子独立测试 | 正确性门可独立；性能门要 canary |
| 路由 | shadow 流量 | 小时到天 | 大量请求才够 | 离线可做；在线只能 canary |
| KV 驱逐 | 仿真分钟级 | 分钟 | trace 回放 | 仿真可做；生产要租户级 canary |
| 扩缩容 | 回放 + 容量模型 | 小时到天 | 至少一个峰谷周期 | 不能快速迭代；人审 |
| 模型 canary | 天级 | 天到周 | 质量评测样本 | 是发布流程，不是 RSI 循环 |
| 计费 | 不可实验 | 即时 | 精确对账 | 硬禁止 |

结论：**反馈延迟越长、单次试验越贵，越不应该放进自动闭环**。这不是意愿问题，是统计功效与预算问题。

#### 角色与签字

| 角色 | 负责 | 在 RSI 里的权力 |
|---|---|---|
| 平台工程师 | 变更面、验证器、实验设计 | 提议、执行沙箱实验 |
| SRE | canary、回滚、值班 | 上线/回滚签字 |
| 安全/合规 | 硬约束 | 一票否决 |
| 产品/商务 | 定价、SLA、配额 | 合同相关变更签字 |
| agent | 提案、跑实验、写记忆 | L1/L2 无生产写权限 |

### 3.7 建设顺序：先建「读」，再建「沙箱」，最后才建「canary」

| 波次 | 建什么 | 入口条件 | 退出条件（验收） |
|---|---|---|---|
| 第一波：只读 | RCA、profile 归因、文档、测试生成 | 有 trace、事故库、压测平台 | 建议采纳率、人工节省、零写权限 |
| 第二波：沙箱 | 配置搜索、kernel、缓存仿真、路由离线搜索 | 有回放、统计门、预算 | 可复现、RSI 税可算、零生产写 |
| 第三波：canary | 扩缩容参数、PD 配比、模型 canary、LoRA | 有 canary、回滚、SLO 门 | 误接受率、7 天持久性、回滚演练 |
| 永不 | 安全/财务/正确性硬约束 | — | — |

顺序不能跳：第一波建立「证据」，第二波建立「实验能力」，第三波才建立「生产信任」。直接上第三波，等于把没有验证器的变更直接放进生产。

### 3.8 五个具体案例：把判据用一遍

| 变更 | 判定 | 理由 | 正确的做法 |
|---|---|---|---|
| `max-num-seqs` 128 → 256 | 可以 L2 | 参数可枚举、压测可复现、重启可回滚；但 ITL P99 可能变差 | agent 跑 3 次对照，检查 goodput@SLO 与 ITL P99，人审合并 |
| prefix-cache-aware 权重 0.6 → 0.8 | 有条件 L2 | 命中率会升，但可能打热实例、引发 thrashing、伤租户公平 | 离线回放 → shadow → 1% canary → kill switch |
| 计费单价 0.5 → 0.4 | 不可以 | 财务/合同边界；不是性能旋钮 | 人改价，走合同与账单校验 |
| 缓存键增加 tenant 维度 | 不可以 | 正确性/安全边界；改错会串味或泄露 | 人设计迁移，agent 只写测试与校验脚本 |
| Triton kernel 替换 | 有条件 L2 | 正确性可验证，但必须有独立门；性能收益不是充分条件 | 单测 + 形式化/差分测试 + 单实例 canary；不过门不合并 |

#### 书内故障案例反推：为什么这些环节不能全自动

| 故障案例（[故障排查库](/part3/troubleshooting)） | 对应环节 | 反推的结论 |
|---|---|---|
| 案例 11：权重热更新后输出异常 | 模型版本 × 缓存键 | 缓存键少一个版本维度就是静默错误；不能靠 agent 自动改键 |
| 案例 4：前缀缓存命中率崩塌 | 路由/缓存 | 路由或缓存策略一变，命中率可能归零；必须 shadow + canary |
| 案例 9：PD 分离后反而变慢 | PD 配比 | 配比是负载函数；仿真最优不等于生产最优 |
| 案例 10：扩容后延迟无改善 | 扩缩容 | 副本加了、节点没加；节点层不是 agent 能自动决定的 |
| 案例 3：抢占风暴与 KV OOM | 调度/KV | 过载下的策略变化会放大故障；必须有人看住 |

这些案例共同说明：**MaaS 的失败模式经常是「状态错了」而不是「代码错了」**，所以不能把 SWE 的「测试通过就合并」直接搬过来。

### 3.9 能力缺口：要建 RSI，先补七件基础设施

「增加 RSI 能力」不是接一个更强的 coding agent，而是把**变更、实验、指标、成本**四件事连起来。按书内现有能力盘点，缺口如下：

| 缺口 | 现状（书内） | 要补什么 | 验收 |
|---|---|---|---|
| 变更-指标关联 | 有 metrics/traces，但没有把「这次变更」写进时间线 | 每个变更带 `change_id`，注入部署注解、trace span、看板竖线 | 能从一条 SLO 曲线反查到变更单 |
| 实验注册表 | 有压测报告、配置搜索，但结果散落 | 记录假设、候选、预测、实测、成本、结论 | 任一实验可复现；预测 vs 实测可对账 |
| 负结果库 | 有故障库与 runbook，但没有失败实验库 | 记录「试过但无效/更差」的候选与原因 | 不重复踩同一个坑；提案命中率可衡量 |
| 统计门服务 | 有 A/B、样本量、回归门禁，但不是一个可调用服务 | 序贯检验 + 多重比较 + 最小效应 + 非劣检验 | 误接受率、误拒绝率有基线 |
| 生产回放/影子沙箱 | 有压测平台、复现实验，但没有带租户隔离的真实 trace 回放 | 脱敏 trace 回放 + shadow 流量 + 单租户 canary | 仿真与 canary 的偏差可量化 |
| 预算 governor | 有成本账本，但没有按实验封顶 | GPU-hours + token + 人审分钟三类预算 | 单实验超预算自动停 |
| 权限与审批 | 有审计与控制面 API，但没有 agent 专用最小权限 | 变更面 allowlist + 短时令牌 + 双人审批 | agent 无法越界写；审批可追溯 |

**结论**：这七件是 RSI 的实验基础设施，不是 RSI 本身。没有它们，agent 只能做 L1 助手；有了它们，才谈得上 L2 闭环。第 3 章的顺序也由此而来：先补观测与实验，再谈自动。

---

## 4. 章节提案

### 4.1 放置：A/B 对比（决策记录）

| 方案 | 改动面 | 编号风险 | 适合度 | 工作量 |
|---|---|---|---|---|
| A. 第四部分延伸篇 `part4/maas-as-swe-rsi`，`sidebar_position: 4.35` | 3 处登记：`vocs.config.ts`、`part4/index.mdx`、`structure.md` §5.2；新增 1 页 | 无（不占正文章号） | 高：主题时效强、可独立更新 | 3 天 |
| B. 新增「第 24 章」 | 除上述外，还要改 `structure.md` 章节表与多处「1–23」、`AGENTS.md`、`.agents/rules/01-architecture.md`、入门/索引页、`appendix/code-mapping` 等 15 个上下文件、30 余处引用 | 高：ARC-008 对账、交叉引用、全书「23 章」叙事都要同步 | 中：更像主干，但会把探索性内容锁进编号 | 5–6 天，且后续每次改主题都要维护 |
| C. 并入第 23 章新增 23.7 节 | 1 页内改 | 低 | 低：23 章是「开放问题清单」，放不下机制、证据与分级 | 1 天，但会稀释 23 章 |

当时的推荐是 A（延伸篇 4.35），理由是 RSI 的边界还会快速变化，延伸篇可以按「前沿」维护。**最终决策为 B（Part 6 第 24 章）**：用户明确要求单独成篇；改动面已在 2026-11-17 执行——新增 `part6` 导言与第 24 章，全书「1–23」范围同步到「1–24」，服务商篇 6.x 不重排。A 方案保留为备选：若未来要把 RSI 降级为前沿专题，可再迁回 Part 4。

### 4.2 建议的页面元数据

```yaml
title: 第 24 章 · RSI 工程：让 MaaS 的系统迭代自动化
description: 把系统迭代拆成可验证闭环：变更面白名单、实验注册表、统计门、canary 与经验库；给出可自动/有条件/不可自动的逐环节判定与 90 天落地路线。
sidebar_position: 24.1
```

Part 6 导言用 `sidebar_position: 24.0`；H1 与 title 经 `normalizeTitle` 后一致。最终页面在 `src/pages/part6/rsi-iteration-automation.mdx`。

### 4.3 建议目录（8 节，200–260 行）

| 节 | 内容 | 行数 | 必须有的东西 |
|---|---|---|---|
| `## 定位与边界` | MaaS 为什么是 SWE 的极端案例；本章不承诺什么 | 25 | 一张「三层读法」表 |
| `## RSI 的三层：权重、harness、平台` | 定义、边界、本书只写后两层 | 30 | 三层对照表；术语首现解释 |
| `## 证据：从 SWE-bench 到 serving 系统` | 代码、系统、运维三组证据 + 反证 | 45 | 证据地图表（10–12 行） |
| `## MaaS 的可验证面` | 十二层变更面、三类判定、五道门 | 40 | 变更矩阵（10–12 行）+ 硬约束清单 |
| `## 闭环：提案 → 实验 → 验证 → 合并 → 记忆` | 参考架构、角色、工件 | 35 | ASCII 闭环图 + 最小工件清单 |
| `## 账本：增益、RSI 税与爆炸半径` | 成本公式、统计门、持久性 | 30 | 公式 + 验收阈值示例 |
| `## 分级自治：L0–L3 与验收标准` | 成熟度模型、升级条件、kill switch、七件基础设施 | 30 | L0–L3 表 + 缺口清单 |
| `## 反例、安全与开放问题` | 奖励黑客、基准污染、供应链、责任 | 20 | 「不要做」清单 |

实际页面已扩展到 24.11：24.1 增加应用案例，24.10 增加瓶颈、突破点与研究空白，24.11 增加硬件 RSI 与定制芯片规划；延伸篇骨架里的「定位与边界」「配置与命令参考」分别由第 1 节与 §4.5 的最小实验承接；结尾按仓库骨架补 `## 小结` 与 `## 参考资料`。

### 4.4 核心图：闭环不要画成「模型自己变强」

建议用下面这种「工件流」画法，读者一眼能看出人审和回滚在哪里：

```text
              ┌────────────────────────────────────────────┐
              │  变更面清单（代码/配置/策略；其余只读）      │
              └──────────────────┬─────────────────────────┘
                                 │
   基线 + 噪声校准 ──► 提案（agent）──► 沙箱实验（回放/影子）
                                 │                 │
                                 │                 ▼
                                 │        验证电池（正确性/SLO/成本/安全）
                                 │                 │
                                 │                 ▼
                                 └──── 统计门（非劣 + 最小效应 + 多重比较）
                                                   │
                                     ┌─────────────┴─────────────┐
                                     ▼                           ▼
                              拒绝（记录负结果）            接受（canary）
                                                                 │
                                                                 ▼
                                                     合并/回滚 + 经验库（记忆）
```

图下要写一句：**「递归」发生在经验库与下一轮提案之间，不发生在生产流量上。**

### 4.5 最小闭环示例：不要只讲架构

延伸篇骨架要求「配置与命令参考」。建议给一个可复现的最小实验，而不是伪代码：

1. 固定 workload：200 条请求，ISL 2K / OSL 256，泊松到达；同一模型、同一卡型。
2. 候选空间：`max-num-seqs`、`gpu-memory-utilization`、`enable-prefix-caching`、chunked prefill、TP、PD 比例，任选 2–3 个维度。
3. 每候选重复 3 次，记录 TTFT P95、ITL P95、goodput@SLO、错误率、GPU-hours。
4. 统计门：先做非劣检验（错误率/正确性），再做最小效应检验（goodput 提升 > 噪声带），最后做多重比较校正。
5. 记录「RSI 税」：本轮总 GPU-hours + agent token + 人工评审分钟数；除以被接受的变更数。
6. 对照：随机搜索、网格、贝叶斯优化、人工专家；不要只和自己比。

预期结果不一定是「更快」。这个实验的价值是让读者看到：**接受率、单次接受成本、7 天复测是否仍成立**，这三件事比「提升百分比」更能判断 RSI 是否值得。

### 4.6 与现有页面的分工

| 现有页面 | 已覆盖 | 本章新增 | 不重复 |
|---|---|---|---|
| [0.6 智能体与上下文工程](/part0/agents-and-context-engineering) | harness 六职责、失败模式、多轮成本 | 把 harness 放进 RSI 闭环；记忆/经验库 | 不重复工具调用、MCP |
| [0.7 评测、基准与 LLM-as-a-Judge](/part0/evaluation-and-benchmarks) | 指标、偏差、基准污染 | 统计门、持久性评估、接受/拒绝规则 | 不重复指标定义 |
| [第 23 章 开放问题](/part4/open-problems) | 自调优、agentic 调度等开放问题 | 把「开放问题」变成可执行闭环与判据 | 不重复清单 |
| [展望 2027](/part4/outlook-2027) | 自调优、agentic 原生架构的推演 | 当下的工程证据与边界 | 不写预测 |
| [推理评测与质量闭环](/part4/eval-quality-loop) | 三层评测、A/B、回归门禁 | 把评测当作 RSI 的选择器 | 不重复 A/B 统计 |
| [端到端性能调优手册](/part4/performance-playbook) | 调优七步、P0–P3、ADR | agent 如何自动跑这七步 | 不重复调优清单 |
| [性能压测平台与方法](/part4/load-testing-platform) | 开环/闭环、goodput、报告模板 | 实验预算、噪声校准、成本核算 | 不重复压测工具 |
| [模型发布、灰度与回滚](/part4/model-release-canary) | 灰度、版本向量、自动回滚 | 自动合并的 guardrail 与责任边界 | 不重复发布流程 |
| [推理可观测平台建设](/part4/observability-platform) | 四层信号、PromQL、看板 | 作为 RSI 的反馈源与证据链 | 不重复指标采集 |

这张表建议直接放进页面开头，替代空泛的「本章与其他章的关系」。

---

## 5. 写作风险与反方观点

### 5.1 时效性

本章的核心证据大量来自 2026 年预印本（见附录 A 的等级列）。写作时必须：

- 标注「预印本」与检索日期；
- 区分「论文报告的结果」与「本书的判断」；
- 不把单篇论文的数字写成行业共识；
- 对 2026 年的模型名/版本名加「以官方文档为准」。

### 5.2 过度承诺

最容易犯的错，是把「agent 能改配置」升级成「平台会自我进化」。建议在页首和结尾各放一次「不承诺」清单；所有架构图都画出人审与回滚。

### 5.3 指标污染

SWE-bench 系列存在训练数据污染与饱和风险；serving benchmark 也存在 workload 过拟合。本章应要求：

- 至少一个 held-out workload；
- 正确性/安全性门独立于性能门；
- 不把公开 benchmark 分数当作生产 SLA；
- 记录负结果与失败候选，避免「只报赢的」。

### 5.4 安全与责任

- agent 拥有代码执行、集群凭证、日志访问权限，必须沙箱 + 最小权限 + 审计；
- 供应链：skill/plugin 可读文件、发网络请求、执行命令（0.6 已提示）；
- 提示注入：日志、工单、issue 文本都可能带指令；
- 无限循环：IAL-Scan [S24] 在 6,549 个 agent 仓库中确认 68 个无限 agentic loop，91.9% 精确率；要有步数/预算/熔断；
- 责任：自动合并的变更谁签字、谁回滚、谁对租户解释，必须在页内写清。

### 5.5 与 23 章重复

23 章已经列了「自调优推理系统」开放问题。本章不要重复清单，而是回答：

- 自调优的「验证成本」怎么算？
- 哪些层可以自动，哪些层必须人审？
- 如何判断增益是持久的还是过拟合？
- 什么时候应该停止？

---

## 6. 建议的下一步

| 步骤 | 产出 | 时间 |
|---|---|---|
| 1. 批准形态 | 确认「延伸篇 4.35」而非第 24 章 | 0.5 天 |
| 2. 精读 4 篇锚点 | ServerBench、Herschel、InfraRSI、RSI Tax 的方法与口径 | 1 天 |
| 3. 写页 | 8 节、2 张表、1 张图、1 个最小实验 | 2 天 |
| 4. 校验 | `npm run check`、`npm run build`、导航登记 | 0.5 天 |
| 5. 可选实验 | 固定 workload 的配置搜索 + 统计门；产出「RSI 税 vs 增益」图 | +3–5 天 |

**验收标准**：

- `npm run check` 0 error；
- 至少 12 条一手引用，预印本全部标注；
- 所有性能/成本数字带测量条件；
- 页内至少一处「不要做」清单；
- 不出现「自主进化」「无人值守」这类承诺性表述。

---

## 附录 A：来源清单

| 编号 | 来源 | 类型/等级 | 用途 |
|---|---|---|---|
| S1 | [SWE-bench: Can Language Models Resolve Real-World GitHub Issues?](https://arxiv.org/abs/2310.06770)（ICLR 2024） | 论文 / A | 真实仓库级 SWE 任务的定义与初始难度 |
| S2 | [Introducing SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)（2024-08-13） | 官方报告 / A- | 500 道人工确认可解子集 |
| S3 | [SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering](https://arxiv.org/abs/2405.15793) | 论文 / B | ACI/harness 对 agent 表现的影响 |
| S4 | [SWE-RL: Advancing LLM Reasoning via Reinforcement Learning on Open Software Evolution](https://arxiv.org/abs/2502.18449)（NeurIPS 2025） | 论文 / A | 软件演化数据上的 RL；Verified 41.0% |
| S5 | [Darwin Gödel Machine: Open-Ended Evolution of Self-Improving Agents](https://arxiv.org/abs/2505.22954) | 预印本 / B | 自改代码 + 归档；SWE-bench 20.0→50.0 |
| S6 | [Evaluation-Free Recursive Self-Improvement for Coding Agents](https://arxiv.org/abs/2611.21056)（2026-11-16） | 预印本 / B | ELITE；SWE-bench Pro 60.0→85.6 |
| S7 | [ServerBench: How can your coding agents design specialized LLM serving systems?](https://arxiv.org/abs/2611.06841)（2026-11-04） | 预印本 / B | agent 设计 serving 系统；2.97 $/$、4.87× vLLM、22/33 验证通过 |
| S8 | [Herschel: Continuous Optimization of Production LLM Inference through On-Demand Profiling](https://arxiv.org/abs/2609.40247)（2026-09-30） | 预印本 / B | 生产 MaaS 的 agent 辅助优化；17,000 traces、23% 低效、专家评审 |
| S9 | [ROCm InferaSim: Cut LLM Serving Trial Costs and Deploy the Best Configuration](https://arxiv.org/abs/2611.04032)（2026-11-02） | 预印本 / B | 配置搜索成本；9.1 vs 204 GPU-hours；8.1% 中位误差 |
| S10 | [InfraRSI: Harnessing Recursive Self-Improvement for Training Infrastructure](https://arxiv.org/abs/2611.11558)（2026-11-08） | 预印本 / B | 五阶段 RSI 工作流；2.75×、MFU 17.4→30.0 |
| S11 | [AlphaEvolve: A coding agent for scientific and algorithmic discovery](https://arxiv.org/abs/2506.13131) | 白皮书 / A- | 生产基础设施代码/算法优化；48 次乘法 |
| S12 | [BOXBOX: Recursive Harness Self-Improvement for Long-Running Performance Optimization](https://arxiv.org/abs/2611.09218)（2026-11-06） | 预印本 / B | 长跑任务中改 harness；Speedup@4h 1.70× |
| S13 | [AIOpsLab: A Holistic Framework to Evaluate AI Agents for Enabling Autonomous Clouds](https://arxiv.org/abs/2501.06706) | 预印本 / B | AgentOps 评测框架；故障注入 + 遥测 + 评分 |
| S14 | [CloudIR-Bench: A Benchmark for Root Cause Analysis and Mitigation of Cloud Incidents](https://arxiv.org/abs/2610.29185)（APSEC 2026） | 论文 / A | 事故报告 RCA 公开基准 |
| S15 | [EviRCA: Decoupling Evidence Extraction from Reasoning for Microservice Root-Cause Analysis](https://arxiv.org/abs/2609.19825) | 预印本 / B | OpenRCA 40.6–43.9%；证据提取是瓶颈 |
| S16 | [The RSI Tax: When Recursive Self-Improvement Is Not Worth the Cost](https://arxiv.org/abs/2611.13524)（2026-11-10） | 预印本 / B | 验证占 RSI 税 74.8–93.6%；bounded-note 省 65.6–71.0% |
| S17 | [Trustworthy Recursive Self-Improvement with Statistical Guarantees](https://arxiv.org/abs/2611.10787)（2026-11-07） | 预印本 / B | 贪心门 45.59% 劣质接受 → 统计门 2.78% |
| S18 | [Third Eye: Beyond Immediate Gains in Recursive Self-Improvement](https://arxiv.org/abs/2611.12988)（2026-11-08） | 预印本 / B | 立即增益不持久；继续更新再降 1.78pp |
| S19 | [Elicitation or Expansion? Demystifying Gains from Agent Harness Optimization](https://arxiv.org/abs/2610.27889) | 预印本 / B | pass@1 增益可能反转；聚合掩盖困难任务缺口 |
| S20 | [SIRIS: Can LLMs Tell When Simulation Errors Matter in AI-Driven Systems Research](https://arxiv.org/abs/2611.10329) | 预印本 / B | 仿真误差判断；自我复核会引入新错误 |
| S21 | [Is Recursive Self-Improvement Safe?](https://arxiv.org/abs/2611.10261)（IEEE Intelligent Systems，待刊） | 立场论文 / C | RSI 缺乏清晰评估框架；安全与博弈 |
| S22 | [LARK: Lean-Assisted Reasoning for LLM-Generated GPU Kernels](https://arxiv.org/abs/2611.02028) | 预印本 / B | kernel 形式化验证；9/10 生产 kernel 通过，发现 1 个数据竞争 |
| S23 | [HarnessFlow: MCTS-Guided Harness Optimization for LLM Agents](https://arxiv.org/abs/2611.06254) | 预印本 / B | harness 搜索；平均 69.48%，比 Meta-Harness 高 3.95pp |
| S24 | [When Agents Do Not Stop: Uncovering Infinite Agentic Loops in LLM Agents](https://arxiv.org/abs/2607.01641) | 预印本 / B | 6,549 仓库、68 个无限循环、91.9% 精确率 |
| S25 | [Measuring AI Ability to Complete Long Software Tasks](https://arxiv.org/abs/2503.14499)（NeurIPS 2025） | 论文 / A | 50% 时间视界约 50 分钟；约每 7 个月翻倍 |
| S26 | [Meta²: Precomputing Reusable Knowledge for Online Harness Evolution in Long-Horizon Agents](https://arxiv.org/abs/2611.05139) | 预印本 / B | 在线 harness 演化；Terminal-Bench 2.1 81.00% |
| S27 | [ParetoSaddler: Pareto-Guided Optimization of Agent Harnesses for Quality and Cost](https://arxiv.org/abs/2611.02079) | 预印本 / B | 质量-成本 Pareto；ClawMark 70.86→81.35、成本 $1.17→$1.01 |

### 补充阅读（不进正文引用）

- [SEAL: Self-Adapting Language Models](https://arxiv.org/abs/2506.10943)
- [Absolute Zero: Reinforced Self-play Reasoning with Zero Data](https://arxiv.org/abs/2505.03335)
- [Self-Rewarding Language Models](https://arxiv.org/abs/2401.10020)
- [MaD-RSI: Model-as-Data for Recursive Self-Improvement of Agent Harnesses](https://arxiv.org/abs/2610.28201)
- [HGM-Dual: Lineage-Aware Guided Agent Harness Optimization for Long-Horizon Planning](https://arxiv.org/abs/2610.30042)
- [Object-Oriented Harness: Evolving Agent Harnesses through Object-Oriented Design](https://arxiv.org/abs/2610.28380)
- [No Second Run: Does RSI Stop at Frontier Pre-training?](https://arxiv.org/abs/2611.10719)
- [From Repositories to Training Environments: Scaling Long-Horizon Coding Agents with Environment Evolution Loop](https://arxiv.org/abs/2611.21152)
- [LLMs in Cloud: A Discussion on Architecture, Orchestration, and Inference](https://arxiv.org/abs/2610.33475)

---

## 附录 B：关键数字速查

| 数字 | 含义 | 口径 | 来源 |
|---|---|---|---|
| 2,294 | SWE-bench 任务数 | 12 个 Python 仓库的真实 issue | S1 |
| 500 | SWE-bench Verified 任务数 | 工程师确认可解 | S2 |
| 1.96% | Claude 2 在 SWE-bench 的解决率 | 论文报告 | S1 |
| 12.5% | SWE-agent 在 SWE-bench 的 pass@1 | 论文报告 | S3 |
| 41.0% | Llama3-SWE-RL-70B 在 Verified 的解决率 | 论文报告 | S4 |
| 20.0% → 50.0% | DGM 在 SWE-bench 的提升 | 自改代码 + 归档；有沙箱/人审 | S5 |
| 60.0% → 85.6% | ELITE 在 SWE-bench Pro 的提升 | 不做候选任务评估 | S6 |
| 2.97 $/$ | ServerBench 的 dollars-per-dollar | Gemma E4B；Claude Sonnet 5.5 | S7 |
| 4.87× | 相对 vLLM 参考实现的倍数 | 同上 | S7 |
| 22/33 | 通过独立验证的运行数 | 11 个 agent、3 种部署 | S7 |
| 23% | Herschel 发现低效模式的 trace 占比 | 6 个月、17,000 traces | S8 |
| 9.1 vs 204 GPU-hours | anchor 测量 vs 实测 226 配置 | ROCm MI355X、vLLM/SGLang/ATOM | S9 |
| 2.75× | InfraRSI 最高加速 | 四个训练负载 | S10 |
| 17.4% → 30.0% | InfraRSI 的平均 MFU | 同上 | S10 |
| 48 | 4×4 复数矩阵乘法的标量乘法次数 | AlphaEvolve 找到的算法 | S11 |
| 1.70× vs 1.54× | BOXBOX 与最强基线的 Speedup@4h | PerfRace，匹配预算 | S12 |
| 74.8–93.6% | 验证占 RSI 税的比例 | 三种 RSI 方法 | S16 |
| 65.6–71.0% | bounded-note 相对 RSI 方法的总 token 节省 | 六方法、两模型 | S16 |
| 45.59% → 2.78% | 贪心门 vs 统计门的劣质接受率 | HotpotQA/DROP/APPS | S17 |
| 1.78pp | 继续更新后的效用下降 | 五个 3–8B 模型；95% 区间 [0.68, 2.88] | S18 |
| 40.6–43.9% | EviRCA 在 OpenRCA 的正确率 | 两个 LLM | S15 |
| 68 / 6,549 | 确认的无限 agentic loop / 扫描仓库数 | 91.9% 精确率 | S24 |
| ~50 分钟 | 前沿模型 50% 时间视界 | Claude 3.7 Sonnet | S25 |
| ~7 个月 | 时间视界翻倍周期 | 2019 年以来的趋势 | S25 |

---

## 附录 C：术语建议（若立页）

立页时至少把这三个词登记进 `appendix/glossary.mdx`，并在正文首现解释：

| 术语 | 建议写法 |
|---|---|
| RSI（递归自我改进） | 系统用自己产生的经验修改自身（代码、harness 或策略），并把修改结果保留到下一轮的闭环；本轮调研只讨论「有界 RSI」。 |
| RSI 税 | 自我改进过程本身消耗的成本（验证、探索、写入/记忆），要与任务执行成本分开记账；在 MaaS 里还包括 GPU-hours 与人工评审分钟。 |
| 有界 RSI | 只在可验证、可回滚、爆炸半径受限的变更面上做闭环改进；生产流量与高风险变更保留人审。 |

---

## 附录 D：判断清单（给审稿人）

- [ ] 是否把「平台级 RSI」与「权重级 RSI」分开？
- [ ] 是否给出验证成本，而不只是收益？
- [ ] 是否区分「立即增益」与「持久增益」？
- [ ] 是否说明统计门/多重比较，而不是「涨了就收」？
- [ ] 是否画出人审与回滚？
- [ ] 是否标注预印本与检索日期？
- [ ] 是否避免「自主进化」「无人值守」等承诺？
- [ ] 是否与 23 章、展望 2027、评测闭环划清分工？
