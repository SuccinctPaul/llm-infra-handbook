# 《云端大模型推理：从模型原理到 MaaS 平台》写作规划（v7）

> **主题定位**：本书聚焦**云端大模型推理**，一切内容围绕一个核心目标展开——
> **让读者能够从 0 开始理解、搭建并优化一套高可用、高性能、低成本的 Model-as-a-Service（MaaS）平台。**
> 模型结构、硬件、算子、引擎、网关、缓存、调度，都是达成这一目标的手段；MaaS 工程是终点。

> **对账快照（2026-11-17）**：本文件按 `src/pages` 与 `vocs.config.ts` 的 sidebar 逐条核对。当前 **250 页 / 51,983 行**（正文，不含 frontmatter）：第零部分 0.1–0.13 共 13 章 + 1 篇导言，前四部分 23 章，第六部分 1 章（第 24 章），三个交付篇（5.x / 6.x / 7.x），21 页实验室，6 页参考，8 页附录，4 页入门与首页。
>
> 增删页面后先跑 `npm run sync-nav`，再按 §5.1 / §5.2 的行格式登记「篇目 + 文件」；`npm run check` 负责章节表（ARC-008）与交付篇编号（ARC-010）的机器对账，篇目清单仍靠人工对账。

---

## 一、v2 修订说明（回应五个问题）

### 1.1 PagedAttention 为什么必须放在地基层？
旧版把它放在「硬件篇 / 内存系统优化（8.4）」是**错位**。PagedAttention 不是硬件特性，而是**推理服务场景下 KV Cache 的显存管理技术**（操作系统虚拟内存思想在推理中的移植），它与 Continuous Batching、Prefix Caching、RadixAttention 同属"推理服务基础原理"。
**修订**：独立成为地基层第 3 章，并向上延伸到第 14 章（KV Cache 基础设施），形成"原理 → 引擎实现 → 平台化"的完整链路。

### 1.2 补齐现代模型架构（Dense / MoE / MLA / 稀疏注意力）
旧版第 1 章只有经典 Transformer。**修订**：第 1 章扩写为「现代大模型架构全景」，覆盖 Dense 基线（MHA→GQA/MQA、RMSNorm、SwiGLU、RoPE）、MoE（路由、专家粒度、共享专家、无辅助损失均衡）、MLA（KV Cache 压缩 90%+）、稀疏注意力（NSA / MoBA / DSA / SWA）、MTP，并给出 Llama 3/4、Qwen3、DeepSeek-V3/R1、Kimi K2、GPT-OSS 等当代架构的横向对比。

### 1.3 多卡协同与异构算力：问题、方案、开放问题
**修订**：第二部分用三章处理——
- 第 9 章「多卡协同」：TP/PP/DP/DP-Attention/EP/ETP/CP 全景、集合通信开销模型、计算-通信重叠、DP-Attention 的 KV 冗余系数、PP 的气泡/延迟/通信三本账、大规模 MoE 专家并行（Wide-EP、EPLB、DeepEP 两种模式）、DeepSeek-R1 671B 部署解剖；
- 第 10 章「PD 分离与 KVCache 中心化架构」：Mooncake / DistServe / SplitWise / Dynamo / llm-d、传输层（Transfer Engine / NIXL / RDMA）；
- 第 11 章「异构算力」：**四层异构**（阶段异构 / 模块异构 / 实例异构 / 分层异构）、统一抽象与池化（HAMi vGPU、昇腾 vNPU、GPUStack、EffectiveGPU）、迁移成本，**开放问题单独成节（left open）**。

### 1.4 新增 MaaS 平台篇
云端推理的核心确实是 MaaS 平台工程。**修订**：第三部分整体新建（第 12–17 章）：平台总体架构、API 网关与智能路由、多租户、KV Cache 基础设施（含 Redis/Valkey）、调度弹性、可观测与 SLO、成本优化。

### 1.5 三部分 → 四部分，是否合理？
旧版三分法的问题：① MaaS 无处安放；② 引擎内部细节与平台工程混杂在一层；③ 硬件占比过重，与"从 0 搭建 MaaS"的目标不匹配。
**修订为“第零部分 + 四层递进”**：

| 部分 | 回答的问题 | 章节 |
|---|---|---|
| 理论基础层 | 模型为什么这样设计、机器为什么这样慢？ | 0.1–0.13 |
| 地基层 | 推理为什么慢、为什么贵？ | 1–6 |
| 引擎层 | 怎么把模型在（多种）硬件上跑快？ | 7–11 |
| 平台层 | 怎么把引擎变成高可用/低成本/多租户的 MaaS？ | 12–17 |
| 生态实践层 | 业界怎么做？如何从零搭一个？ | 18–23 |

---

## 二、全书架构

### 2.0.0 理论基础层规范清单（0.1–0.13）

> 第零部分是**先修层**，不占用第 1–24 章的正文章编号；H1 与 title 使用 `0.N 标题` 格式，与 `sidebar_position` 一致（ARC-010 机器检查）。
> 本表由人工与正文对账：0.x 的 H1 不是 `第 N 章`，ARC-008 不覆盖，新增/改名时要同步本表与 sidebar。

| 编号 | 标题 | 回答的问题 |
|---|---|---|
| 0.0 | 第零部分 · 理论基础层（导言） | 这层补什么、怎么读、与后续部分怎么分工 |
| 0.1 | Transformer 与序列建模 | tokenization、attention、block 的形状与计算量从哪来 |
| 0.2 | 大模型架构、三要素与解码 | 模型/数据/算力如何决定 loss 与成本；架构如何决定参数、激活、KV |
| 0.3 | 预训练、微调与偏好对齐 | 四个训练阶段各改什么、代价在哪 |
| 0.4 | 强化学习与推理模型 | reward、policy gradient、PPO/GRPO 在优化什么 |
| 0.5 | LLM 系统：训练与推理 | 并行、KV、批处理、投机、FlashAttention 的系统账本 |
| 0.6 | 智能体与上下文工程 | 工具、MCP、记忆、压缩与 harness 的边界 |
| 0.7 | 评测、基准与 LLM-as-a-Judge | 一个分数测的是什么、能不能信 |
| 0.8 | 扩散语言模型 | 非自回归生成的机制、成本与边界 |
| 0.9 | 计算单元与性能模型 | CPU/GPU/NPU、Roofline、Amdahl |
| 0.10 | 内存层次与虚拟内存 | 延迟阶梯、cache、分页、NUMA 与 KV 账本 |
| 0.11 | 网络通信与集合通信 | BDP、RDMA、NVLink、ring/tree 与尾延迟 |
| 0.12 | 存储、I/O 与数据路径 | IOPS、页缓存、零拷贝、GDS 与 KV 分层 |
| 0.13 | 性能方法论：排队、测量与容量 | Little's Law、M/M/1、百分位、基准与容量 |

### 2.0 正文章节规范清单

> 本表是**正文章节的规范清单**，由 `npm run check` 的 ARC-008 规则与正文逐条对账：
> 正文有而本表无 → 报错；本表有而正文无 → 提示待写；标题不一致 → 报错。

| 章 | 标题 |
|---|---|
| 第 1 章 | 现代大模型架构全景 |
| 第 2 章 | 推理的两阶段：Prefill 与 Decode |
| 第 3 章 | KV Cache 内存管理：PagedAttention 与 RadixAttention |
| 第 4 章 | 解码、采样与结构化输出 |
| 第 5 章 | 长上下文技术 |
| 第 6 章 | 量化与压缩 |
| 第 7 章 | 加速器架构基础 |
| 第 8 章 | 推理引擎架构解剖 |
| 第 9 章 | 多卡协同：并行策略与通信 |
| 第 10 章 | PD 分离与 KVCache 中心化架构 |
| 第 11 章 | 异构算力：问题、方案与开放问题 |
| 第 12 章 | MaaS 平台总体架构 |
| 第 13 章 | API 网关、智能路由与多租户 |
| 第 14 章 | KV Cache 基础设施 |
| 第 15 章 | 调度、弹性与生命周期管理 |
| 第 16 章 | 可观测性、SLO 与容量规划 |
| 第 17 章 | 成本优化与推理经济学 |
| 第 18 章 | 开源推理引擎深度调研 |
| 第 19 章 | 开源服务框架与平台调研 |
| 第 20 章 | KV Cache 与数据传输生态 |
| 第 21 章 | 云厂商 MaaS 案例研究 |
| 第 22 章 | 实战：从零搭建一个 MaaS 平台 |
| 第 23 章 | 开放问题与未来趋势 |
| 第 24 章 | RSI 工程——让 MaaS 的系统迭代自动化 |

### 2.0.1 交付三篇规范清单（v5 起与 ARC-008 同级的对账对象）

> 第 1–24 章是"怎么建、怎么持续改"；下面三篇是"怎么卖、怎么交、怎么持续收钱"（商业目标 B：平台交付/代运营）。它们的 H1 是 `N.M 标题` 格式，与 `sidebar_position` 一一对应（ARC-010 机器检查）。

| 篇 | 编号 | 标题 |
|---|---|---|
| Part 5 | 5.1 | 机房与异构机器部署架构 |
| Part 5 | 5.2 | 机器资源管理：开源方案选型与配额设计 |
| Part 5 | 5.3 | vLLM 部署与调试：从单卡到多卡 |
| Part 5 | 5.4 | 可观测平台：指标、日志与追踪 |
| Part 5 | 5.5 | 性能测试平台：负载、口径与回归门禁 |
| Part 5 | 5.6 | 高可用、多活与容灾设计 |
| Part 5 | 5.7 | AI 网关：选型、核心能力与生产陷阱 |
| Part 5 | 5.8 | LMCache 与推理成本工程 |
| Part 5 | 5.9 | 多租户管理：隔离、配额与公平 |
| Part 5 | 5.10 | 多租户上下文管理：KV、会话与缓存污染 |
| Part 5 | 5.11 | 多模型异构部署 |
| 服务商篇 | 6.1 | 需求调研与方案设计 |
| 服务商篇 | 6.2 | 项目 Playbook：阶段、交付物与报价 |
| 服务商篇 | 6.3 | 企业私有化特有工程 |
| 服务商篇 | 6.4 | 服务目录与 SLA 设计 |
| 服务商篇 | 6.5 | 代运营日常 SOP |
| 服务商篇 | 6.6 | 服务商视角的多客户运营 |
| 服务商篇 | 6.7 | 合同与责任边界 |
| 服务商篇 | 6.8 | 定价与单位经济 |
| 服务商篇 | 6.9 | 合规备案与开源 License 审查 |
| 服务商篇 | 6.10 | 客户接入与联调支持 |
| 部署工程篇 | 7.1 | 全栈版本兼容矩阵与升级评估 |
| 部署工程篇 | 7.2 | 镜像工程与内网制品分发 |
| 部署工程篇 | 7.3 | 网络需求与端口清单（硬交付物） |
| 部署工程篇 | 7.4 | TLS/PKI 工程：企业证书体系集成 |
| 部署工程篇 | 7.5 | K8s GPU 生产配置全解 |
| 部署工程篇 | 7.6 | 模型加工流水线：从 HF 权重到交付制品 |
| 部署工程篇 | 7.7 | 私有化 RAG 基础设施 |
| 部署工程篇 | 7.8 | 备份与容灾恢复剧本 |
| 部署工程篇 | 7.9 | 现场诊断 SOP（4 小时版） |
| 部署工程篇 | 7.10 | 交付文档八件套 |
| 部署工程篇 | 7.11 | GPU 硬件运维：故障判定、隔离与 RMA |
| 部署工程篇 | 7.12 | RAG 检索质量：分块、混合检索与重排 |
| 部署工程篇 | 7.13 | 国产加速卡与信创环境落地 |

配套：Labs 实验 1–20（`src/pages/labs/`），其中实验 4–7、12 是 Part 5 与部署工程篇的动手材料，实验 13–19 是引擎与算子实现，实验 20 是硬件 RSI 原型。


### 2.0.2 全站页面总账（按目录）

> 下表由 `src/pages` 实际枚举得出，行数为正文行数（不含 frontmatter），与 `npm run stats` 口径一致。
> 章节表与交付三篇表由 `npm run check` 对账；本表、§2.0.3 与 §5.1/§5.2 由人工对账。

| 目录 | 构成 | 页数 | 正文行数 |
|---|---|---|---|
| `introduction/` | 0.1–0.4（入门） | 4 | 867 |
| `part0/` | 导言 + 0.1–0.13（理论基础层） | 14 | 2830 |
| `part1/` | 导言 + 第 1–6 章 + 深挖 | 29 | 5364 |
| `part2/` | 导言 + 第 7–11 章 + 深挖/延伸/实战 | 48 | 10333 |
| `part3/` | 导言 + 第 12–17 章 + 深挖/延伸 | 44 | 10847 |
| `part4/` | 导言 + 第 18–23 章 + 深挖/延伸/专题/案例 | 35 | 6655 |
| `part5/` | 导言 + 5.1–5.11 | 12 | 2260 |
| `part6/` | 导言 + 第 24 章 + 深挖 | 3 | 976 |
| `delivery/` | 导言 + 6.1–6.10 | 11 | 1898 |
| `deploy-eng/` | 总览 + 7.1–7.13 | 14 | 2350 |
| `labs/` | 总览 + 实验 1–20 | 21 | 4668 |
| `reference/` | 总览 + 9.1–9.5 | 6 | 988 |
| `appendix/` | 附录 A–H | 8 | 1886 |
| 首页（index.mdx） | 站点首页 | 1 | 61 |
| **合计** | 第零部分 + 五部分 + 第六部分 + 两篇 + 实验室 + 参考 + 附录 | **250** | **51,983** |

### 2.0.3 入门页与参考页（逐页）

#### 入门页

| 位置 | 标题 | 文件 |
|---|---|---|
| 0.1 | 快速开始 | `introduction/getting-started` |
| 0.2 | 全书地图 | `introduction/structure` |
| 0.3 | 全书知识地图 | `introduction/knowledge-map` |
| 0.4 | 深读规范 · 每个优化点的六要素 | `introduction/deep-dive-standard` |

#### 参考页

| 位置 | 标题 | 文件 |
|---|---|---|
| 9.0 | API 参考 | `reference/index` |
| 9.1 | OpenAI 兼容 API | `reference/openai-api` |
| 9.2 | 指标与监控 API | `reference/metrics-api` |
| 9.3 | KV Connector 接口 | `reference/connector-api` |
| 9.4 | 引擎配置参数词典 | `reference/engine-config-dictionary` |
| 9.5 | 模型部署规格速查表 | `reference/model-sizing-cheatsheet` |

> 实验室页（`labs/`）为 `8.0` 总览 + 实验 `8.1`–`8.20`，逐页清单见 sidebar 与 [实验总览](/labs)。

### 2.0.4 第六部分规范清单（第 24 章）

> 第六部分独立成篇，采用**第 24 章**编号：不占用服务商篇的 6.x，也不重排前四部分的 1–23 章。

| 章 | 标题 | 文件 | 回答的问题 |
|---|---|---|---|
| 第 24 章 | RSI 工程——让 MaaS 的系统迭代自动化 | `part6/rsi-iteration-automation` | 哪些环节能自动、闭环怎么搭、如何验收、如何不把系统改坏 |

> 配套深挖：[硬件 RSI：难点、可行性与定制芯片边界](/part6/hardware-rsi-deep-dive)。

### 第零部分：理论基础层 —— 大模型算法与计算机系统（0.1–0.13）

**目标读者**：算法背景但系统薄弱，或系统背景但算法薄弱的工程师。读完能用一个公式或一条判据解释“为什么这样设计”，再进入第一部分。

**A 线 · 大模型算法原理（对齐 Stanford CME 295 Autumn 2026）**

| 章 | 主题 | 核心产出 |
|---|---|---|
| 0.1 | Transformer 与序列建模 | token→embedding→attention→block 的形状、参数与 FLOPs |
| 0.2 | 大模型架构、三要素与解码 | 模型/数据/算力、模型族、MoE、GQA/MQA/MLA、RoPE、采样、KV 账本 |
| 0.3 | 预训练、微调与偏好对齐 | 预训练目标、SFT、LoRA、RLHF/DPO、蒸馏/OPD |
| 0.4 | 强化学习与推理模型 | MDP、policy gradient、PPO、GRPO/RLVR、奖励投机 |
| 0.5 | LLM 系统：训练与推理 | DP/TP/PP/EP、KV、连续批处理、FlashAttention、投机、硬件权衡 |
| 0.6 | 智能体与上下文工程 | tool calling、MCP、memory、compaction、harness、多轮成本 |
| 0.7 | 评测、基准与 LLM-as-a-Judge | 指标、judge 偏差、agent eval、基准污染、置信区间 |
| 0.8 | 扩散语言模型 | 连续/离散/掩码扩散、训练目标、去噪成本 |

**B 线 · 计算机系统原理**

| 章 | 主题 | 核心产出 |
|---|---|---|
| 0.9 | 计算单元与性能模型 | CPU/GPU/NPU、SIMT、Roofline、Amdahl、GEMM/decode 算例 |
| 0.10 | 内存层次与虚拟内存 | 延迟阶梯、cache、TLB、分页、NUMA、KV 内存账本 |
| 0.11 | 网络通信与集合通信 | BDP、TCP/拥塞、RDMA、NVLink、ring/tree、尾延迟 |
| 0.12 | 存储、I/O 与数据路径 | IOPS、页缓存、零拷贝、GDS、KV 分层判据 |
| 0.13 | 性能方法论 | Little's Law、M/M/1、百分位、基准设计、容量规划 |

**与后续部分的分工**：第零部分只给“公式与判据”，第一部分用它们解释推理成本，第二部分用它们指导引擎与硬件；实现细节不在这里展开。

### 第一部分：地基层 —— 大模型与推理基础原理（第 1–6 章）

**目标读者**：具备基本深度学习知识的工程师。读完能用第一性原理解释每一项优化的动机。

#### 第 1 章：现代大模型架构全景
- 1.1 Dense 架构基线：Llama 式解码器（MHA → GQA/MQA、RMSNorm、SwiGLU、RoPE 数学推导）
- 1.2 MoE 架构：路由机制、专家粒度（粗粒度 vs 细粒度）、top-k 激活、共享专家
- 1.3 DeepSeekMoE：256 细粒度专家 + 1 共享专家、无辅助损失负载均衡（bias 动态调整）
- 1.4 MLA（Multi-head Latent Attention）：低秩潜空间压缩 KV，每 token 缓存 8.5B vs MHA 128B+、解耦 RoPE
- 1.5 位置编码家族：RoPE、解耦 RoPE、YaRN 长度外推
- 1.6 稀疏注意力路线：SWA、NSA（ACL 2025 Best Paper，9×/11.6× 加速）、MoBA、DSA
- 1.7 多 Token 预测（MTP）：训练目标即推理加速器
- 1.8 当代架构横向对比表：Llama 3/4、Qwen3(-MoE)、DeepSeek-V3/R1、Kimi K2、GPT-OSS、GLM（总参/激活参/注意力/KV 每 token/许可）
- **实战**：从零实现一个微型 Transformer（含 GQA + MoE 路由）前向传播
- **关键认知**：架构决策 = 推理成本决策（参数量、激活量、KV 大小决定部署形态）

#### 第 2 章：推理的两阶段：Prefill 与 Decode
- 2.1 前向传播拆解：prefill（compute-bound，大矩阵乘）vs decode（memory-bandwidth-bound，逐 token 读全部权重+KV）
- 2.2 Roofline 定量分析：算术强度、带宽墙、为什么 decode 的 GPU 利用率低
- 2.3 KV Cache：推理的核心数据结构与显存账本（每 token 每层多少字节的推导）
- 2.4 吞吐-延迟权衡：batch size、并发数、排队论直觉、Little's Law
- 2.5 指标体系：TTFT、TPOT/ITL、E2E Latency、吞吐（token/s、rps）、**goodput（SLO 约束下的有效吞吐）**
- **实战**：profiling 一个 7B 模型的 prefill/decode 分离测量

#### 第 3 章：KV Cache 内存管理：PagedAttention 与 RadixAttention
- 3.1 PagedAttention：操作系统式分页、block table、消除内部/外部碎片
- 3.2 Continuous Batching：iteration-level 调度 vs 静态批处理
- 3.3 Prefix Caching：块哈希 + LRU、vLLM V1 的近乎零开销实现
- 3.4 RadixAttention（SGLang）：基数树跨请求前缀复用、cache-aware 调度、命中率数据
- 3.5 KV Cache 分层总览：HBM → Host DRAM → SSD → 网络存储（为第 14 章埋点）
- 3.6 抢占与恢复：recompute vs swap（V1 为何默认 recompute）
- **实战**：从零实现 mini PagedAttention 块分配器
- **源码走读**：vLLM V1 BlockPool / SGLang radix tree

#### 第 4 章：解码、采样与结构化输出
- 4.1 采样策略：temperature、top-k、top-p、min-p
- 4.2 投机解码理论框架：draft + verification；EAGLE/EAGLE-3、Medusa、n-gram、MTP head、DraftModel 训练（TorchSpec）
- 4.3 约束解码：JSON Schema / regex / EBNF、xgrammar、压缩有限状态机
- 4.4 早停与动态深度
- **案例**：为什么投机解码能同时改善 TTFT 和 TPOT；什么场景没用

#### 第 5 章：长上下文技术
- 5.1 长上下文成本模型：KV 显存 O(L)、attention 计算 O(L²)（prefill）
- 5.2 FlashAttention 家族：I/O 感知分块、v1/v2/v3、对 paged KV 的友好性
- 5.3 稀疏化路线：SWA、NSA（压缩/选择/滑窗三分支 + 硬件对齐）、MoBA、DSA
- 5.4 Context Parallelism：长序列切分与环形注意力
- 5.5 KV 压缩：FP8 KV cache、低秩压缩（MLA 路线）、KV 驱逐（H2O/SnapKV 类）
- **性能分析**：128k 上下文下 KV 占显存比例的实测方法

#### 第 6 章：量化与压缩
- 6.1 数值格式谱系：FP16/BF16/FP8/FP4(NVFP4)/INT8/INT4
- 6.2 量化粒度：per-tensor / per-token / per-group / per-channel
- 6.3 PTQ vs QAT：GPTQ、AWQ、SmoothQuant、QuaRot
- 6.4 MoE 量化新趋势：experts INT4/FP4 + attention/dense 层 FP8（expert_dtype 分离）
- 6.5 KV Cache 量化
- 6.6 精度保持与评估方法论
- **误差分析**：量化掉点的可控边界与验收标准

---

### 第二部分：引擎层 —— 从单机内核到多卡协同与异构（第 7–11 章）

**目标读者**：需要把模型在真实硬件上跑快的系统工程师。核心叙事：单机 → 多卡协同 → 跨硬件异构。

#### 第 7 章：加速器架构基础
- 7.1 NVIDIA：SM/CUDA Core/Tensor Core/HBM 层次、Volta→Hopper→Blackwell、NVLink/NVSwitch、机架级系统（NVL72）
- 7.2 AMD ROCm 与 MI300X
- 7.3 昇腾 910B/310 与 CANN 栈（AI Core、HCCL、Ascend C）
- 7.4 其他加速器：Gaudi、TPU、Groq LPU、国产卡（寒武纪/海光/摩尔线程/沐曦/昆仑芯）
- 7.5 带宽墙再认识：推理是带宽问题，不是算力问题
- **benchmark**：不同卡型 memory bandwidth 的实测与厂商标称值差异

#### 第 8 章：推理引擎架构解剖
- 8.1 引擎总览：API server / scheduler / KV manager / sampler / detokenizer 的职责与数据流
- 8.2 vLLM V1：EngineCore 独立进程（ZeroMQ）、统一 token 预算调度、chunked prefill 默认开启、prefix caching、多进程 API server
- 8.3 SGLang：RadixAttention 内核、HiCache 分层缓存、EPD 分离、Rust radix core
- 8.4 TensorRT-LLM：in-flight batching、编译期图优化、Wide-EP、EPLB
- 8.5 其他引擎：TGI、MLC-LLM、llama.cpp（端侧对照）、DeepSpeed-Inference
- 8.6 算子层：FlashAttention、GEMM/CUTLASS、fused RMSNorm+SiLU、MoE GroupGEMM、DeepEP 高吞吐/低延迟 kernel、Triton 定制
- **源码走读**：vLLM V1 scheduler 一次完整 step 的决策链
- **关键决策**：调度器设计空间（budget、优先级、抢占、batch 组成）
- **陷阱**：为什么手写 kernel 有时比 CuBLAS 慢

#### 第 9 章：多卡协同：并行策略与通信
- 9.1 并行策略全景：TP / PP / DP / DP-Attention / EP / ETP / CP 的定义、切分维度、适用场景
- 9.2 通信原语与开销模型：NCCL、all-reduce/all-gather/all-to-all、带宽-延迟-消息量分析
- 9.3 计算-通信重叠：overlap、双 batch overlap、ping-pong pipeline（MegaScale-Infer）
- 9.4 大规模 MoE 专家并行：Wide-EP（每 GPU 少专家）、EPLB（静态/在线专家重分配）、DeepEP 两种模式的"相变"（batch 大小决定通信是否反超收益）
- 9.5 DP-Attention：MLA 的 KV 切不动（`r = max(1, TP/h_kv)`）、四步流水、三条出路（DP-Attention / DCP / 忍冗余）
- 9.6 流水线并行：气泡两形态 `(P−1)/(M+P−1)` 与 `min(1, M/P)`、ITL 不随 P 缩短（`W/Bw` 地板）、WIP ×P 与"PP 不是容量工具"、通信量比 `2L(N−1)/N`、vLLM 三条适用条件
- 9.7 多机部署形态：Ray executor、LeaderWorkerSet、StormService
- 9.8 案例：DeepSeek-R1 671B 生产部署解剖（EP 度、P/D 节点配比、278 节点日成本核算）
- **性能分析**：EP 度与 batch size 的定量关系；通信开销的临界点
- **关键决策**：一个 70B Dense 与一个 671B MoE 的并行策略推导

#### 第 10 章：PD 分离与 KVCache 中心化架构
- 10.1 为什么 PD 必须分离：干扰消除、独立扩缩、异构红利（不同卡型服务不同阶段）
- 10.2 传输层：Mooncake Transfer Engine（87/190 GB/s、多 NIC 聚合、拓扑感知）、NVIDIA NIXL、RDMA/GPUDirect/NVMe-oF
- 10.3 架构范式对比：Mooncake（KVCache-centric）、DistServe、SplitWise、Dynamo、llm-d
- 10.4 收益的正确度量：goodput vs raw throughput（1.3–2.3× 的口径说明）
- 10.5 KVCache 感知调度与全局缓存池：Conductor 式调度、预测式早拒绝
- **案例**：Mooncake 服务 Kimi 的落地数据（+75% 请求量、FAST'25 Best Paper）
- **前沿**：EPD（encode-prefill-decode）三分离、多模态 encoder 全局缓存

#### 第 11 章：异构算力：问题、方案与开放问题
- 11.1 异构的四个层次：
  - **阶段异构**：prefill 算力型 vs decode 带宽型，分配不同卡型
  - **模块异构**：attention 与 FFN 分解部署、独立扩缩（MegaScale-Infer，SIGCOMM 2025）
  - **实例异构**：同一集群多卡型混布（A100+H100+昇腾+国产卡）
  - **分层异构**：GPU+CPU DRAM+SSD+对象存储的 KV 分层
- 11.2 统一抽象路线：vLLM platform plugin、CANN/ROCm、Triton backend、统一 runtime
- 11.3 池化与切分：HAMi vGPU、昇腾 vNPU、GPUStack、EffectiveGPU 类统一调度方案
- 11.4 异构调度的工程现实：版本匹配（引擎-驱动-算子）、性能可预期性、通信损耗（跨品牌 +35% 延迟的实测教训）
- 11.5 **开放问题（left open）**：
  - 跨厂商互联与统一通信语义（NCCL 之外的开放替代）缺失
  - 异构集群的 SLO 保证与容量规划模型不成熟
  - 自动调优（auto-tuning）在异构硬件上的泛化
  - 生态碎片化的收敛路径与标准化时机
  - 国产加速卡推理生态成熟度曲线（信通院适配测评视角）
- **案例**：GPUStack 混合集群（昇腾+AMD+NVIDIA 同集群）、顺丰 EffectiveGPU（28 卡部署 65 服务省 37 卡）、京东云 JoyScale

---

### 第三部分：平台层 —— MaaS 系统工程（第 12–17 章）

**目标读者**：构建推理服务的后端/系统架构师。本部分直接回答"如何建设高可用、高性能、低成本的 MaaS"。

#### 第 12 章：MaaS 平台总体架构
- 12.1 MaaS 能力矩阵：模型市场、统一 API、计量计费、多租户隔离、SLA、可观测、安全合规
- 12.2 参考架构：接入层（网关）→ 路由层 → 引擎池（P/D 异构）→ KV 缓存层 → 调度与弹性层
- 12.3 控制面 vs 数据面设计哲学：AIBrix / llm-d / Dynamo 三种路线对比
- 12.4 商业 MaaS 参考：OpenAI/Azure OpenAI、AWS Bedrock、火山引擎方舟、阿里百炼、硅基流动
- 12.5 自建 vs 采购决策框架
- **对比表**：主流开源 MaaS 组件选型矩阵

#### 第 13 章：API 网关、智能路由与多租户
- 13.1 协议层：OpenAI-compatible（/chat/completions）、SSE 流式、gRPC、Batch API
- 13.2 推理网关：K8s Inference Gateway（IGW）与 EPP、AIBrix Gateway、Dynamo Smart Router
- 13.3 智能路由策略：prefix-cache-aware、PD-aware、load-aware、session affinity（agentic 多轮）、语义路由
- 13.4 多租户：配额、限流（TPM/RPM）、公平性、oversubscribe、API Key 与计量
- 13.5 模型与适配器管理：多模型共服、多 LoRA 动态加载、模型声明与预热（ModelClaim/ModelWarmup）
- **实战**：搭建一个支持缓存感知路由的推理网关

#### 第 14 章：KV Cache 基础设施（前沿重点）
- 14.1 为什么 KV 是平台层问题：显存是最贵资源，缓存命中 = 直接省钱
- 14.2 分级缓存体系：L0 VRAM / L1 Host RAM / L2 外部存储 / L3 对象存储，各级成本-带宽-容量
- 14.3 LMCache：KV connector 抽象（与引擎解耦）、chunk 化存储、零拷贝、layer-wise 流水线加载、controller（pin/迁移/驱逐/压缩 API）
- 14.4 Redis/Valkey 作为 KV 后端：key 设计（`format@model@world_size@worker@chunk_hash`）、大 payload 优化（0.3 → 10 GB/s 的 30× 客户端优化案例）、TTL 与元数据管理、2 GB/s 检索 SLO 与"缓存何时划得来"的临界模型
- 14.5 其他方案：Mooncake Store、Dynamo KV Cache Manager、AIBrix KV offloading、FlexKV、InfiniStore
- 14.6 KV 事件同步与跨引擎复用
- 14.7 缓存经济学：命中率、驻留成本、失效策略、多租户隔离
- **实战**：vLLM + LMCache + Redis 三级缓存部署与命中率测量
- **前沿**：KV 复用从"精确前缀匹配"走向"chunk 级 / 语义级"；跨实例全局 KV 池

#### 第 15 章：调度、弹性与生命周期管理
- 15.1 K8s 上的推理调度：Volcano、gang scheduling、拓扑感知（NUMA/NVLink）、设备插件
- 15.2 自动扩缩：HPA 的局限、variant autoscaler、ISL/OSL 感知、SLO 驱动扩缩
- 15.3 冷启动优化：镜像/权重预热、内存映射加载、快照恢复、ModelWarmup
- 15.4 过载管理：准入控制、排队、预测式早拒绝（Mooncake）、优雅降级
- 15.5 高可用：健康检查、故障转移、GPU 硬件故障检测、多 AZ/多 Region
- **实战**：为 PD 分离集群设计一套扩缩容策略

#### 第 16 章：可观测性、SLO 与容量规划
- 16.1 推理专用指标体系：TTFT / ITL / goodput / 缓存命中率 / 排队时长 / GPU 利用率 / KV 占用
- 16.2 监控栈：Prometheus + Grafana、OpenTelemetry、引擎 metrics 导出、日志与 trace
- 16.3 压测与基准：llm-perf、benchmark harness、真实 trace 回放、负载生成器
- 16.4 容量规划模型：从流量画像（QPS × ISL × OSL 分布）到 GPU 数量
- 16.5 SLO 工程：P99 TTFT 目标的分解与保障
- **方法论**：goodput 优先的 A/B 测试（控制变量、同 SLA 口径对比）

#### 第 17 章：成本优化与推理经济学
- 17.1 单位经济模型：token 成本 = f(卡型、利用率、命中率、电费、折旧、网络)
- 17.2 技术 → 成本映射表：每项优化对 $/M token 的影响
- 17.3 Spot/竞价实例、混部、超售的权衡与风险
- 17.4 异构降级与优雅退化（SLO 内自动换卡型）
- 17.5 绿色推理：碳强度感知调度
- **案例**：PD 分离 goodput 收益数据与成本口径辨析（1.3–2.3× 从哪来）

---

### 第四部分：生态与实践层 —— 业界调研与从零搭建（第 18–23 章）

**目标读者**：准备动手的工程师与架构师。把前三部分知识落到真实开源生态。

#### 第 18 章：开源推理引擎深度调研
- 18.1 vLLM：V0→V1 演进、生态位、platform plugin、多模态（vLLM-Omni）
- 18.2 SGLang：RadixAttention/HiCache、RL rollout 生态、结构化输出
- 18.3 TensorRT-LLM：NVIDIA 全栈、编译期优化、Wide-EP
- 18.4 其他：TGI、MLC-LLM、llama.cpp、DeepSpeed-Inference
- 18.5 横向对比表：架构哲学、性能、硬件覆盖、模型覆盖、API、社区活跃度
- **源码走读**：三引擎 scheduler 设计对比

#### 第 19 章：开源服务框架与平台调研
- 19.1 llm-d：IGW+EPP、inference scheduler（P/D、KV、SLA、load 感知）、KV cache manager、variant autoscaler
- 19.2 AIBrix：网关路由、LoRA 高密度、异构 GPU、StormService 多节点、KV offloading
- 19.3 NVIDIA Dynamo + NIM：Planner / Smart Router / KV Cache Manager / NIXL 四件套
- 19.4 通用 serving 框架定位：Ray Serve、KServe（CNCF）、Triton、BentoML、Seldon
- 19.5 基础设施组件：HAMi、Volcano、GPUStack、KubeRay
- 19.6 选型决策树：什么规模、什么团队、什么场景用什么
- **对比表**：开源 MaaS 栈能力矩阵（按控制面/数据面/缓存/调度拆分）

#### 第 20 章：KV Cache 与数据传输生态
- 20.1 开源实现对比：LMCache、Mooncake（Transfer Engine / Store）、NIXL、FlexKV、InfiniStore
- 20.2 Redis/Valkey 生态与大 value 优化实践
- 20.3 传输技术：RDMA/RoCE/IB、GPUDirect RDMA、NVMe-oF、多网卡聚合、零拷贝
- 20.4 与推理引擎的集成路径（connector 接口标准化现状）
- **实战**：为自建 MaaS 选择并验证 KV 后端

#### 第 21 章：云厂商 MaaS 案例研究
- 21.1 Azure OpenAI / OpenAI：公开架构分享解读
- 21.2 AWS Bedrock / Inferentia / Trainium
- 21.3 火山引擎方舟：PD 分离、KV 缓存、弹性的公开实践
- 21.4 阿里百炼 / 硅基流动 / DeepSeek 官方 API 的推理优化公开信息
- 21.5 方法论：如何从公开信息反推云端推理架构
- **案例**：DeepSeek 公开部署方案的成本核算（$87k/天 278 节点口径还原）

#### 第 22 章：实战：从零搭建一个 MaaS 平台（贯穿式）
- 22.1 Day 1：单机 vLLM + OpenAI 兼容 API + 基本指标
- 22.2 Day 2：K8s 化 + 推理网关 + 基础路由
- 22.3 Day 3：prefix caching + LMCache + Redis 分层缓存
- 22.4 Day 4：PD 分离 + 缓存感知路由
- 22.5 Day 5：监控 + 压测 + SLO 达标 + 成本核算报告
- 22.6 复盘：架构决策记录（ADR）模板与演进路线
- **交付物**：可复现的部署仓库 + benchmark 报告 + runbook

#### 第 23 章：开放问题与未来趋势
- 23.1 推理系统开放问题清单（全书汇总，均标注为 open）：
  - KV 语义标准化与跨引擎复用
  - 统一内存层次与放置策略（谁来决定 KV 放哪一层）
  - 异构集群的 SLO 保证与容量规划
  - 自调优推理系统（auto-tuning 的泛化与稳定性）
  - 长上下文 + agentic 工作负载的调度建模
  - 训练-推理一体：RL rollout 协同、权重热更新（53s → 7.2s 案例）
  - 推理成本模型的可预测性
- 23.2 趋势：机架级系统（NVL72）、光互联、chiplet、推理专用芯片、端云协同
- 23.3 十年展望

---

### 第六部分：RSI 自动化 —— 让 MaaS 的系统迭代自动化（第 24 章）

**目标读者**：已经建成 MaaS、准备把调参/换 kernel/改路由从人肉变成闭环的平台团队。

#### 第 24 章：RSI 工程
- 24.1 为什么 MaaS 迭代需要 RSI：组合爆炸、验证昂贵、经验不沉淀
- 24.2 三个词：自动化 / 闭环优化 / RSI；权重级、harness 级、平台级
- 24.3 参考架构：变更面白名单、实验注册表、验证电池、统计门、canary/回滚、经验库、预算与权限
- 24.4 变更面判定：十二层组件 + 五道门 + 三条硬约束；哪些能自动、哪些不能
- 24.5 统计门与 RSI 税：非劣、最小效应、序贯/多重比较、持久性、能力扩展
- 24.6 落地路线：L0–L3、三波建设、90 天节奏
- 24.7 最小可运行闭环：固定 workload、候选配置、统计门、实验记录
- 24.8 失败模式与反例：基准过拟合、仿真当生产、奖励黑客、无限循环
- 24.9 与现有章节的分工
- 24.10 瓶颈、突破点与研究空白：验证成本、统计功效、仿真差距、环境供给、生产状态、迁移、安全
- 24.11 硬件 RSI：设计级/可重构级/制造级分开；"芯片像 3D 打印"的成立边界与 2026–2030 规划
- 深挖 · 硬件 RSI：难点、可行性与定制芯片边界（`part6/hardware-rsi-deep-dive`）

---

## 三、附录

- **附录 A**：术语表（中英对照）
- **附录 B**：论文与资料清单（2023–2026，按主题分组：注意力 / 调度 / 量化 / 系统）
- **附录 C**：开源项目清单（含定位、活跃度、集成关系图；注明维护更新机制）
- **附录 D**：基准测试数据表（**所有性能数字以自测复现为准**，书中仅记录测量方法与口径）
- **附录 E**：学习路径（从会调到会改的五级阶梯：ATen → 手写算子 → profile 归因 → 引擎源码 → 网络与硬件）
- **附录 F**：每章配套代码与实验映射（docs ↔ code 对照表）
- **附录 G**：常见决策问答（FAQ）
- **附录 H**：速查卡片集

## 四、贯穿全书的标记约定

- 【前沿】：2025–2026 业界最新方案（需定期复核更新）
- 【开放问题】：尚无定论的问题，明确 left open
- 【实战】：可复现代码/实验
- 【源码走读】：基于开源引擎源码的分析
- 【案例】：生产环境真实数据与复盘
- 【关键决策】：工程权衡的决策框架

## 五、延伸与深挖篇目（v3 增补）

主干的 24 章给出"从原理到平台，再到持续迭代"的骨架；**延伸与深挖篇**把三类内容补齐：**工程细节的纵深**（原理→源码→脚本）、**新形态负载**（多适配器、非生成式模型）、**平台必备子系统**（网关治理、评测、发布）。

> 本节是**当前篇目清单**（完整），按部分分组、按 `sidebar_position` 排序；每行给出文件路径，便于与 `src/pages` 直接对账。
> 「补齐什么」一列：老篇目沿用历次规划文字，新增篇目取自该页 frontmatter 的 `description`。

### 5.1 深挖篇（75 篇）

| 篇目 | 所属 | 文件 | 补齐什么 |
|---|---|---|---|
| 深挖 · 注意力机制与位置编码 | 第一部分 | `part1/attention-and-rope-deep-dive` | RoPE 数学推导、attention sink、softmax 数值稳定、GQA 共享、KV 布局 HND/NHD |
| 深挖 · 推理定量工具箱 | 第一部分 | `part1/inference-math-toolkit` | 显存账本、Roofline 时延下界、并发上限、排队论、goodput 曲线、成本模型（可运行脚本） |
| 深挖 · PagedAttention 源码走读 | 第一部分 | `part1/paged-attention-source-tour` | vLLM V1 BlockPool / SGLang RadixCache、命中率实验方法论、调优对照表 |
| 深挖 · 投机解码的数学 | 第一部分 | `part1/spec-decoding-math` | 接受率 α、最优 draft 长度 k\*、与 batch 的交互、实测方法 |
| 深挖 · 混合线性注意力与状态缓存 | 第一部分 | `part1/hybrid-linear-attention` | Gated DeltaNet / KDA 等线性注意力如何用固定大小递归状态替代 KV Cache，以及混合架构给前缀缓存带来的新问题 |
| 深挖 · 扩散语言模型（dLLM）推理 | 第一部分 | `part1/diffusion-llm-inference` | 掩码扩散语言模型的生成机制、并行解码的系统代价、加速方法谱系与生产落地的边界条件 |
| 深挖 · 世界模型与推理服务 | 第一部分 | `part1/world-model-inference-deep-dive` | 世界模型的状态—动作—后果接口、与 Agent/RL/dLLM 的边界、反事实评估和 MaaS 接入 |
| 深挖 · Post-training 与推理运行时融合 | 第四部分 | `part4/post-training-inference-convergence-deep-dive` | rollout、训练、奖励、权重同步、logprob、KV 失效与在线推理的统一运行时边界 |
| 深挖 · 千卡级异构 GPU 集群运维与调优 | 第四部分 | `part4/thousand-gpu-heterogeneous-operations-deep-dive` | master/control plane、能力池、故障域、维护环、goodput 容量模型与异构性能归因 |
| 深挖 · MaaS 生产运维手册与上线门禁 | 第五部分 | `part5/production-operations-manual-deep-dive` | 版本与制品冻结、上线门禁、灰度回滚、日常巡检、事故响应、维护与性能回归 |
| 深挖 · Agent Loop Benchmark 与 RSI 验证 | 第四部分 | `part4/agent-loop-benchmarking-deep-dive` | Agent 事件状态机、任务/工具/恢复/安全指标、轨迹回放、RSI 统计门与 canary 验证 |
| 深挖 · 约束解码（结构化输出） | 第一部分 | `part1/constrained-decoding-deep-dive` | CFG 到 DFA 的形式化、logit mask 开销模型、压缩 FSM 的单步多 token 加速、与采样和批处理的交互 |
| 深挖 · MLA 与矩阵吸收 | 第一部分 | `part1/mla-deep-dive` | MLA 的潜向量结构、解耦 RoPE、推理时的矩阵吸收（matrix absorption）数学、与 GQA 的计算-显存对比 |
| 深挖 · KV 压缩与驱逐 | 第一部分 | `part1/kv-compression-and-eviction` | 驱逐（StreamingLLM/H2O/SnapKV）与压缩（KIVI/低秩）的机制对比，以及驱逐与前缀缓存、PD 传输的一致性陷阱 |
| 深挖 · Tokenizer 与输入处理 | 第一部分 | `part1/tokenizer-deep-dive` | BPE/SentencePiece/Unigram 机制、词表大小的推理代价、chat template 渲染、多语言与特殊 token 的工程影响 |
| 深挖 · 采样策略家族 | 第一部分 | `part1/sampling-strategies-deep-dive` | temperature/top-k/top-p/min-p/top-a 的分布变换本质、重复惩罚、与缓存命中/投机解码/约束解码的交互与性能代价 |
| 深挖 · 数值确定性与 Batch Invariance | 第一部分 | `part1/determinism-and-batch-invariance` | 为什么同一 prompt 输出会变：batch 组成、chunked prefill、归约顺序与 kernel 选择带来的非确定性，以及评测与回归的应对 |
| 深挖 · 注意力家族推理成本模型 | 第一部分 | `part1/attention-family-cost-model` | MHA/GQA/MQA/MLA/SWA/线性注意力的每 token 计算量、KV 字节、并发上限的统一对比与计算脚本 |
| 深挖 · MoE 架构原理 | 第一部分 | `part1/moe-architecture-deep-dive` | 路由机制、专家粒度设计、共享专家、负载均衡损失与无辅助损失方案、训练-推理一致性的模型侧视角 |
| 深挖 · 训练系统 vs 推理系统 | 第一部分 | `part1/training-vs-inference` | 两种负载的设计哲学对比：并行策略、精度、容错、调度与资源观的系统性差异，以及混合部署的得失 |
| 深挖 · 稀疏注意力：NSA 与 DSA | 第一部分 | `part1/sparse-attention-deep-dive` | NSA 三条通路、DSA lightning indexer 公式与 top-k、加速比上限 d_kv/d_i、索引器额外显存、前缀缓存/PD 传输的连带影响 |
| 深挖 · 模型稀疏化与结构化剪枝 | 第一部分 | `part1/sparsity-pruning-deep-dive` | 2:4 结构化稀疏的硬件加速原理与 2× 上限、SparseGPT/Wanda、稀疏与量化误差叠加 |
| 深挖 · 蒸馏与小模型推理成本 | 第一部分 | `part1/distillation-deep-dive` | offline/online 蒸馏、logits 蒸馏 loss、蒸馏-量化-投机解码的叠加顺序 |
| 深挖 · KV 链式哈希与命中率依赖 | 第一部分 | `part1/kv-chain-hash-deep-dive` | 块哈希必须链接上一块的因果链、级联失效、存储层 page 级 evict 与链式依赖的冲突 |
| 深挖 · 半自回归投机解码：DFlash 与 DSpark | 第一部分 | `part1/half-autoregressive-spec-decoding-deep-dive` | 并行草稿的 suffix decay、DSpark 的顺序修正头 + 置信度调度、与 α/k/c 框架的衔接 |
| 深挖 · KV 压缩的 bit 账与误差界 | 第一部分 | `part1/kv-compression-math-deep-dive` | 分组量化的实际 bit、SQNR 误差界、低秩与反量化瓶颈 |
| 深挖 · 架构即缓存策略：KV 账本的代际演化 | 第一部分 | `part1/kv-architecture-ledger-deep-dive` | MHA/MQA/GQA/MLA/线性/稀疏的每 token KV 账本与存储前提改写 |
| 深挖 · 推理调度器设计 | 第二部分 | `part2/scheduler-deep-dive` | 调度问题形式化、token 预算 tradeoff、优先级与公平性、抢占、CPU 瓶颈识别 |
| 深挖 · 推理 Kernel 优化 | 第二部分 | `part2/kernel-deep-dive` | GPU 执行模型、FlashAttention 四代的瓶颈账（FA3 异步与 FP8 的 head_dim 限制、FA4 的 SFU 地板与 TMEM/2-CTA、decode 的转折 batch）、CUTLASS、融合算子、GroupGEMM、CUDA graph 坑 |
| 深挖 · 延迟与带宽的第一性原理账本 | 第二部分 | `part2/latency-bandwidth-first-principles-deep-dive` | 一张延迟阶梯表 + 一张带宽阶梯表 + 一张多代对照表，把 cache、内存、网卡、GPU 的物理量统一成账本，用它推导 KV 存储、算子与工程系统的每一个架构决策 |
| 深挖 · MoE 推理服务工程 | 第二部分 | `part2/moe-serving-deep-dive` | 显存-负载-通信三难、EP 度与 regime、EPLB 重排、量化策略、失败模式 |
| 深挖 · 引擎后端与特性兼容矩阵 | 第二部分 | `part2/backend-compatibility` | 后端注册表与选择逻辑、特性×特性/×硬件矩阵、编译等级、进程架构与 CPU 预算、NUMA |
| 深挖 · GPU 共享原语：MIG、MPS 与 vGPU | 第二部分 | `part2/gpu-sharing-primitives` | 五个隔离层次、MIG 硬件分区与 profile、MPS 上下文共享、软切分的代价、选型决策 |
| 深挖 · 权重加载与冷启动工程 | 第二部分 | `part2/checkpoint-and-weight-loading` | checkpoint 格式、内存映射与分片加载、并行加载流水线、GPUDirect Storage 与 Model Streamer 直达路径、冷启动分解与优化、测量方法 |
| 深挖 · 上下文并行（CP）系统工程 | 第二部分 | `part2/context-parallelism` | 环形注意力的通信-计算模型、CP 与 TP 的组合、负载均衡与序列切分策略、何时值得上 CP |
| 深挖 · Prefill 优化专题 | 第二部分 | `part2/prefill-optimization` | prefill 的两段式时间模型与脊线、chunked prefill 的定量代价与反解、注意力二次项占比、前缀缓存与长 prompt 的 TTFT 下界 |
| 深挖 · Decode 优化专题 | 第二部分 | `part2/decode-optimization` | decode 的带宽本质、专用 kernel（FlashDecoding/split-KV）、批处理与量化杠杆、ITL 工程与投机解码组合 |
| 深挖 · CUDA Graph 与编译栈 | 第二部分 | `part2/cuda-graph-and-compilation` | CUDA Graph 的捕获与回放、形状分桶、torch.compile 与 Triton autotune 在推理的收益与坑 |
| 深挖 · 集合通信算法与拓扑 | 第二部分 | `part2/collective-communication` | all-reduce/all-gather/all-to-all 的算法家族（ring/tree/hierarchical）、NCCL 拓扑感知、EP 通信模式与调参 |
| 深挖 · 激活显存与 Workspace 管理 | 第二部分 | `part2/activation-memory-management` | prefill 激活峰值的来源、chunk 大小与并发的关系、workspace 预留、OOM 的分层定位与显存账本的完整版 |
| 深挖 · 部署拓扑图集 | 第二部分 | `part2/deployment-topologies` | 从单机单卡到 EPD/MoE 分解的七种部署形态、适用场景、资源账与取舍 |
| 深挖 · 多模态 Kernel 与预处理 | 第二部分 | `part2/multimodal-kernels` | ViT 计算特征、patch embedding 与动态分辨率、视觉 token 合并、encoder 批处理与显存管理 |
| 深挖 · 端侧与边缘推理系统 | 第二部分 | `part2/edge-inference` | 端侧 roofline（两点定标、脊线 178/52、上下文税、功耗第三轴）、统一内存与 -ngl 的真相、容量核算、llama.cpp/MLX/ONNX 路线、端云协同 |
| 深挖 · 引擎源码地图 | 第二部分 | `part2/engine-source-map` | vLLM 与 SGLang 的代码结构导览：目录职责、核心数据流、读码路线与新人上手路径 |
| 深挖 · 引擎扩展开发指南 | 第二部分 | `part2/engine-plugin-development` | 自定义模型注册、attention backend 插件、platform 硬件插件与 KV connector 的开发路径、接口契约与测试要求 |
| 深挖 · 推理引擎测试体系 | 第二部分 | `part2/engine-testing` | 正确性/精度/性能三层测试的设计：数值对齐、形状组合矩阵、回归基准与 CI 集成 |
| 深挖 · 调试与诊断工具链 | 第二部分 | `part2/debugging-toolchain` | profiling 工具全景（Nsight/py-spy/torch profiler）、内存诊断、通信调试与火焰图读法 |
| 深挖 · 单卡极致调优清单 | 第二部分 | `part2/single-gpu-tuning` | 在单张 GPU 上榨干性能的完整检查清单：显存预算、批处理、缓存、量化、投机解码与启动优化 |
| 深挖 · Kernel 编程入门：从 GEMM 到流水线 | 第二部分 | `part2/kernel-programming-deep-dive` | 执行模型、occupancy、bank conflict、naive→tiled→cp.async→TMA 四级阶梯、Nsight 指标与 50%/70% cuBLAS 验收 |
| 深挖 · CUTLASS / CuTe / Triton 底层 | 第二部分 | `part2/cutlass-cute-triton-deep-dive` | 五层抽象、CuTe Layout 代数、tiled MMA、epilogue、Triton autotune、选型决策与引擎落点 |
| 深挖 · FlashAttention 实现与调优 | 第二部分 | `part2/flash-attention-implementation-deep-dive` | online softmax、Triton FA2 前向、split-KV decode、paged KV/GQA、数值对齐与 4k/8k 验收线 |
| 深挖 · 计算图优化与编译栈 | 第二部分 | `part2/graph-compiler-stack-deep-dive` | 图捕获 vs 图优化、四类 pass、TensorRT-LLM build、torch.compile/Inductor、XLA/TVM 定位 |
| 深挖 · RDMA 与集合通信编程 | 第二部分 | `part2/rdma-collective-programming-deep-dive` | verbs 四对象、GPUDirect RDMA、NCCL ring/tree/NVLS、ALGO/PROTO、PFC/ECN、双机微基准 |
| 深挖 · 计算通信 Overlap 实现 | 第二部分 | `part2/compute-communication-overlap-deep-dive` | comm/compute 比、双流流水、NCCL comm split、双 batch overlap、三场景 map |
| 深挖 · 低比特 Kernel 与反量化融合 | 第二部分 | `part2/low-bit-kernel-deep-dive` | FP8/INT4/FP4 布局、per-group scale、量化误差传播、CUTLASS epilogue 反量化 |
| 深挖 · MoE GroupGEMM 与专家路由算子 | 第二部分 | `part2/moe-grougemm-deep-dive` | permute→grouped GEMM→scatter、分组 GEMM 负载均衡、DeepEP 两种 mode |
| 深挖 · 图像与视频扩散模型推理 | 第二部分 | `part2/diffusion-serving-deep-dive` | DiT 去噪成本账、CFG 2× 推导、VAE 两端开销、步蒸馏收益上界 |
| 深挖 · 新一代加速器与机架级系统 | 第二部分 | `part2/next-gen-accelerators-deep-dive` | NVFP4/BlockScale、机架级 NVLink 对并行下界改写、PD 分离硬件化 |
| 深挖 · P:D 配比求解：从吞吐反解卡数 | 第二部分 | `part2/pd-ratio-solving-deep-dive` | 用实测吞吐而不是 FLOPs 比值求 prefill 池与 decode 池的卡数配比，含可复算脚本、相变边界与验证方法 |
| 深挖 · PyTorch 到 ATen 的 dispatch 链路 | 第二部分 | `part2/aten-dispatch-deep-dive` | dispatch key 运行时多态、inference_mode 绕过 autograd、TensorIterator 广播、框架开销 vs kernel 开销 |
| 深挖 · 简单算子逐级实现：RMSNorm 的 C++→CUDA→Triton | 第二部分 | `part2/rmsnorm-kernel-ladder-deep-dive` | memory-bound 算子的逐级阶梯（读一次写一次）、与 GEMM compute-bound 的相反优化方向、profile 对比 |
| 深挖 · 性能归因：Roofline、计数器与时间线 | 第二部分 | `part2/profiling-attribution-deep-dive` | 算术强度与机器平衡点、NCU 计数器判读、时间线空洞、A/B 置信区间 |
| 深挖 · 硬件与网络的六道墙 | 第二部分 | `part2/hardware-network-walls-deep-dive` | 容量/HBM/PCIe/机内互联/网络/NUMA 与功耗六道墙的算账公式与验收命令 |
| 深挖 · KV 分片与放置：TP/CP/DP 下的副本账 | 第二部分 | `part2/kv-sharding-and-placement-deep-dive` | KV 头数与 TP 复制系数、PP/CP/DP/EP 各自切哪一维、异构 PD 的 rank 映射 |
| 深挖 · 请求生命周期与超时预算 | 第三部分 | `part3/request-lifecycle` | 10 段全链路时序、分段耗时分解、SLO 反推、背压点、trace 埋点规范 |
| 深挖 · 大规模连接工程 | 第三部分 | `part3/large-scale-connections` | LLM 长连接服务的 C10K/C100K 问题：fd 与端口耗尽、conntrack、LB 建连优化、网关并发模型与背压治理 |
| 深挖 · 流式生成的服务端实现 | 第三部分 | `part3/streaming-implementation` | SSE 的服务端机制、增量解码与 UTF-8 边界、背压与慢客户端治理、连接生命周期与超时设计 |
| 深挖 · 推理侧安全：越狱、红队与防护纵深 | 第三部分 | `part3/security-jailbreak-deep-dive` | 把"模型不安全"变成可度量的问题：威胁模型、越狱机制、四层防护、ASR 评测框架、guardrail 的性能税与失效边界 |
| 深挖 · 混合卡型集群容量模型 | 第三部分 | `part3/mixed-fleet-capacity-deep-dive` | 异构集群的容量不能按卡数相加：用显存、带宽、互联域、软件栈四个约束求各池有效容量，再按 goodput 加权汇总 |
| 深挖 · 数据中心 TCO：电力、PUE 与折旧 | 第三部分 | `part3/datacenter-tco-deep-dive` | 自建机房的成本结构拆解：CapEx 与 OpEx 的公式、电费算例、PUE 的真实影响、利用率为何比电价更关键 |
| 深挖 · KV 存储介质分层与 GDS/GDR 直通 | 第三部分 | `part3/kv-storage-media-deep-dive` | 分层的「读一次 vs 算一次」因果链、HBF 第四介质、GDS/GDR 在 KV 场景 vs 权重场景的收益差异 |
| 深挖 · cache edits：从精确前缀匹配到部分匹配 | 第三部分 | `part3/cache-edits-deep-dive` | 局部改写实现部分匹配命中、收益上界、与链式哈希的冲突、静默错误风险 |
| 深挖 · 存储层 KV 驱逐：从 Belady 到成本感知 | 第三部分 | `part3/kv-eviction-policy-deep-dive` | Belady 上界、LRU-K/ARC/S3-FIFO、链式哈希子树淘汰与成本感知 |
| 深挖 · KV 存储系统：3FS 与 Mooncake 架构对比 | 第四部分 | `part4/kv-store-system-deep-dive` | 3FS 存算分离 + CRAQ + USRBIO、Mooncake Store 的 SDK 型 KV 池、kvcache 适配 KV 存储 |
| 深挖 · KV 传输路径：prefetch、GDS/GDR 与小页打包 | 第四部分 | `part4/kv-transfer-path-deep-dive` | 七段延迟、带宽时延积、逐层预取判据、GDS/GDR 路径差异与 incast |

### 5.2 延伸 · 专题 · 实战 · 案例（55 篇）

| 篇目 | 所属 | 文件 | 补齐什么 |
|---|---|---|---|
| 延伸 · VLM 推理服务：视觉 token 的成本与部署 | 第二部分 | `part2/vlm-diffusion-serving` | 视觉 token 账本、encoder 部署形态、多模态缓存 L1/L2/L3、容量与成本口径 |
| 延伸 · 模型与引擎联合优化 | 第二部分 | `part2/model-engine-co-design` | 四个接口、KV 预算谈判、量化/投机联合验收、架构反哺、ADR 工作流 |
| 实战 · 引擎特性落地：从 patch 到上线 | 第二部分 | `part2/engine-feature-implementation` | 选题、代码定位、接口契约、测试矩阵、性能门禁、PR 评审、灰度与回滚 |
| 延伸 · 多模态推理服务 | 第三部分 | `part3/multimodal-serving` | EPD 三分离、encoder 全局缓存、视觉 token 账本、encoder 并行与多模态缓存 |
| 延伸 · 容量规划方法论 | 第三部分 | `part3/capacity-planning` | 流量画像 → 副本数四步推导、分层容量、评审模板 |
| 延伸 · 故障排查案例库 | 第三部分 | `part3/troubleshooting` | 15 个症状 → 定位命令 → 根因 → 修复 → 预防 |
| 延伸 · 安全与合规治理 | 第三部分 | `part3/security-governance` | 威胁模型、KV 卸载的数据残留、提示注入、审计、Guardrails 推理侧 |
| 延伸 · 多 LoRA 与适配器服务 | 第三部分 | `part3/lora-adapter-serving` | adapter 显存账本、multi-LoRA kernel 代价、动态加载安全边界、MoE LoRA 布局陷阱、adapter × 缓存键 |
| 延伸 · Embedding 与 Rerank 推理服务 | 第三部分 | `part3/embedding-rerank-serving` | pooling 推理特性、bi/cross/late-interaction 三范式、端点与归一化语义、混部与容量 |
| 延伸 · 网关性能、限流与背压 | 第三部分 | `part3/gateway-traffic-control` | 网关 CPU 瓶颈模型、分词后端、SSE 背压、限流算法谱系、网关级压测 |
| 延伸 · 计量、计费与多租户账本 | 第三部分 | `part3/metering-billing` | 成本账 vs 计量账、三价口径、共享前缀归属、幂等去重、账单聚合与三层对账、配额与欠费 |
| 延伸 · 批处理与异步离线推理 | 第三部分 | `part3/batch-offline-serving` | Batch API 语义、凑批与吞吐权衡、独立批池、成本优化清单、分片幂等与断点续跑 |
| 延伸 · 内容安全与 Guardrails 推理侧工程 | 第三部分 | `part3/guardrails-serving` | 三类审核点的推理代价、级联审核的成本延迟模型、流式增量审核、误杀与漏放双评测 |
| 延伸 · 多模型路由与级联推理 | 第三部分 | `part3/model-routing-and-cascade` | 模型选择、难度预测、级联升级、成本分档 |
| 延伸 · 可靠性与容灾设计 | 第三部分 | `part3/reliability-and-failover` | 故障模型分层、PD 分离特有故障、重试幂等、多 AZ 与混沌工程 |
| 延伸 · 多租户调度公平性算法 | 第三部分 | `part3/multi-tenant-scheduling` | 从 FIFO 到 DRF/加权公平/租户级 SLO 的调度算法谱系、饥饿防护、配额与抢占的交互 |
| 延伸 · 事故管理与复盘 | 第三部分 | `part3/incident-management` | 事故分级、响应流程、战时/平时分工、postmortem 无责文化、行动项跟踪与 MTTR 优化 |
| 延伸 · SLO 体系设计 | 第三部分 | `part3/slo-design` | 推理场景的 SLI/SLO/错误预算设计：分层目标、复合 SLO、错误预算策略与发布门禁 |
| 延伸 · 管理面 API 设计 | 第三部分 | `part3/control-plane-api` | MaaS 平台控制面 API：模型注册、部署声明、扩缩容、配置与配额的 RESTful 设计与幂等语义 |
| 延伸 · 告警与 On-call 工程 | 第三部分 | `part3/alerting-oncall` | 告警设计原则、症状 vs 原因告警、burn rate 多窗口、抑制与降噪、on-call 轮值与疲劳管理 |
| 延伸 · Prompt 缓存语义与计费 | 第三部分 | `part3/prompt-cache-semantics` | 主流 API 的 prompt caching 契约：缓存断点、TTL、命中计量字段，以及自建 MaaS 落地时的路由、隔离与账单归属 |
| 生产级 MaaS 架构（vLLM 参考实现） | 第三部分 | `part3/production-maas-architecture` | 以 vLLM 为核心的生产级 MaaS 完整参考架构：分层组件选型、四大难题（高性能/高可用/低延迟/大规模连接）的工程答案与容量参考 |
| 延伸 · 可观测性数据工程 | 第三部分 | `part3/observability-data-pipeline` | trace/metrics/logs 三条管道的设计：采集点、基数控制、采样策略、存储选型与成本治理 |
| 延伸 · 服务网格与推理流量治理 | 第三部分 | `part3/service-mesh-llm` | Envoy/Istio 在 LLM 场景的适配：长连接治理、流式转发、推理感知负载均衡与网关选型 |
| 延伸 · 多区域部署与全局负载均衡 | 第三部分 | `part3/multi-region` | 多 AZ/多 Region 架构、RTO/RPO 设计、跨区延迟与 KV 不可共享的约束、数据驻留与全局流量策略 |
| 延伸 · 语义缓存：理论、攻击与工程 | 第三部分 | `part3/semantic-caching` | 语义缓存的形式化模型、在线决策与替换问题、缓存碰撞攻击与防御，以及生产落地的判据 |
| 延伸 · 语音推理服务：ASR、TTS 与实时双流 | 第三部分 | `part3/speech-serving` | 语音品类的模型地图、与文本推理的四个差异、RTF 与首包延迟的容量账本、部署形态与工程陷阱 |
| 总览 · KV Cache 存储系统的八个方向 | 第三部分 | `part3/kv-storage-system-overview` | 八个方向的依赖链、三本账、四种典型组合与决策清单 |
| 延伸 · Agentic 与 RL Rollout 推理 | 第四部分 | `part4/agentic-rl-inference` | 会话亲和、上下文管理策略、权重热更新与缓存一致性 |
| 实战 · 端到端性能调优手册 | 第四部分 | `part4/performance-playbook` | 基线建立 → 瓶颈决策树 → P0–P3 优化矩阵 → A/B Guardrail → ADR |
| 延伸 · 推理评测与质量闭环 | 第四部分 | `part4/eval-quality-loop` | 三层评测、golden set 过拟合、judge 校准、A/B 样本量与显著性、回归门禁 |
| 延伸 · 模型发布、灰度与回滚 | 第四部分 | `part4/model-release-canary` | 版本向量、灰度策略谱系、版本 × 缓存键绑定、四组指标与自动回滚、发布清单 |
| 深挖 · 硬件 RSI：难点、可行性与定制芯片边界 | 第六部分 | `part6/hardware-rsi-deep-dive` | 设计级/可重构级/制造级、逐任务评分、成本-周期模型、决策树、3D 打印边界 |
| 实战 · 复现实验手册（8×H100） | 第四部分 | `part4/reproduction-lab` | 可复现基准环境、压测脚本与结果归档流程 |
| 深读 · 论文精读系列 | 第四部分 | `part4/paper-readings` | PagedAttention / DistServe / Mooncake / MegaScale-Infer / NSA 五篇核心论文的精读笔记：问题、方法、数据与工程启示 |
| 综合 · 系统设计：从零设计一个 MaaS 平台 | 第四部分 | `part4/maas-system-design` | 以系统设计题的方式综合运用全书：需求澄清、容量与成本估算、架构选型、瓶颈预案与演进路线 |
| 前沿 · 2026 前沿追踪 | 第四部分 | `part4/trends-2026` | 2026 年推理生态的关键变化：引擎版本与格局、Dynamo/llm-d 生产化、EAGLE-3 与 NVFP4、缓存即计费、端侧崛起 |
| 中国开源推理生态专题 | 第四部分 | `part4/china-ecosystem` | 昇腾 MindIE/vLLM-Ascend、国产 GPU 软件栈、GPUStack/dInfer/FlexKV 与国产化部署的工程现实 |
| 端云协同架构 | 第四部分 | `part4/edge-cloud-collaboration` | 端侧与云侧的能力分工：预处理上移、KV 跨设备、级联路由、离线兜底与隐私分层 |
| 开源贡献指南 | 第四部分 | `part4/opensource-contribution` | 向 vLLM/SGLang/Mooncake 等推理开源项目贡献的完整流程：选题、设计沟通、PR 规范、CI 与评审文化 |
| 推理工程师能力模型 | 第四部分 | `part4/engineer-competency` | 从初级到首席的五级能力模型：每级的技术栈、责任边界与成长路径，附团队配置建议 |
| 展望 2027 | 第四部分 | `part4/outlook-2027` | 推理系统的下一个前沿：机架级系统、KV 标准化、自调优系统、agentic 原生架构与推理经济学重构 |
| 专题 · 自建机房高性能计算架构 | 第四部分 | `part4/datacenter-architecture` | 自建机房的三层物理约束与验证方法：供电制冷、网络拓扑、存储分发，以及单机拓扑确认与异构亲和域划分 |
| 专题 · GPU 集群资源管理与调度 | 第四部分 | `part4/gpu-resource-management` | K8s 上管理 GPU 的成熟开源方案谱系：从设备插件到 HAMi、Volcano、Kueue 的选型、隔离强度与生产故障 |
| 实战 · vLLM 单卡与多卡生产部署 | 第四部分 | `part4/vllm-production-deploy` | vLLM 从单卡到多卡的生产部署流程：版本锁定、NCCL 调试、KV 容量账本、量化加载矩阵与优雅停机 |
| 专题 · 推理可观测平台建设 | 第四部分 | `part4/observability-platform` | 推理四层信号与落地：DCGM GPU 指标、引擎指标、网关分解、业务 goodput，以及 Cardinality 与追踪规范 |
| 实战 · 性能压测平台与方法 | 第四部分 | `part4/load-testing-platform` | 推理压测的正确方法：开环与闭环、负载真实性、工具选型、goodput 口径与验收报告模板 |
| 延伸 · 高可用、容灾与多活设计 | 第四部分 | `part4/ha-dr-multiactive` | 自建机房 MaaS 的故障模型分层、K8s 高可用、引擎与缓存层容灾、多活流量设计与混沌验证 |
| 专题 · AI 网关选型与生产实践 | 第四部分 | `part4/ai-gateway-selection` | 推理网关的职责、开源选型对比、SSE 生产坑、错误透传与限流语义，以及上线清单 |
| 专题 · LMCache 降本工程与生产红线 | 第四部分 | `part4/lmcache-cost-engineering` | 用 LMCache 做 KV 降本的完整方法：收益模型、部署形态、九条生产红线与正确性验收 |
| 专题 · 多模型异构部署 | 第四部分 | `part4/multi-model-heterogeneous-deploy` | 一个集群服务多种模型与多种卡：LoRA 多适配器、embedding 独立池、异构卡池划分与版本隔离 |
| 案例 · vLLM 与 SGLang 生产故障库 | 第四部分 | `part4/community-cases-vllm` | vLLM 与 SGLang 的生产故障索引：启动、显存、缓存正确性、编译、量化、协议、可观测、多机与容灾，共 32 个可检索案例 |
| 案例 · KV 缓存与传输故障库 | 第四部分 | `part4/community-cases-cache` | LMCache、Mooncake、NIXL、Redis/Valkey 的生产故障索引：静默污染、传输失败、配置红线与连接器标准化现状 |
| 案例 · 平台组件生产故障库 | 第四部分 | `part4/community-cases-platform` | GPU 调度、推理网关与控制面的生产故障索引：HAMi、Volcano、Kueue、LiteLLM、Envoy、AIBrix 与选型对照表，附网关/调度/缓存三类处置模板 |
| 全景 · 推理优化的十个旋钮：预算、耦合与决策顺序 | 第四部分 | `part4/inference-optimization-panorama` | TTFT/ITL/并发预算式、十旋钮耦合矩阵、收益次可加与决策顺序 |

### 5.3 v3 增补的三条主线

```text
1) "能跑"是一层独立于"跑得快"的能力：
   后端选择与特性兼容性是引擎的能力协商层，必须像 API 一样被文档化、被测试。

2) MaaS 的负载不止生成式：
   多适配器（1 base + N adapter）与非生成式模型（embedding/rerank/分类）
   有各自的显存账本、调度策略、缓存语义与容量口径。

3) 平台工程不止"把请求转发出去"：
   入口治理（网关/限流/背压）、质量闭环（评测/门禁/显著性）、
   变更治理（版本化/灰度/回滚）是 MaaS 的三个必备子系统，
   且它们与"性能"共享同一套度量口径（goodput）。
```

### 5.4 v3 增补的第二批（第四轮）：从"能服务"到"能运营"

```text
这一批补的是 MaaS 真正进入生产后才会暴露的四件事：

1) 隔离是硬件级决策（第 2.10 篇）
   MIG / MPS / 软切分不是同一件事的三种实现，而是三种不同的隔离强度与变更成本。
   → 判定顺序：先问"故障域要多大"，再问"利用率要多高"。

2) 计量是平台的商业接口（3.14 篇）
   计费口径一旦对外承诺就极难更改；共享前缀的归属难，根因是
   "缓存归属 ≠ 请求归属"；计费对象应是客户实际获得的服务，而非平台消耗的算力。

3) 批处理是成本洼地，但需要独立调度模型（3.15 篇）
   批与在线的参数方向相反（batch、投机解码、缓存）；
   隔离方向必须是"批任务借用在线空闲"，否则批任务一跑在线就变慢。

4) 内容安全是推理负载，不是旁路检查（3.16 篇）
   审核有自己的容量、成本、SLO 与故障模式；
   误杀与漏放是一对矛盾，必须同时度量、同时进门禁。
```

### 5.5 v4 增补（第五轮）：两条新出现的"非自回归"分支

```text
这一批补的是 2026 年推理系统中真正改变了成本结构的两条分支，
它们共同指向同一个判断：自回归不再是唯一的前提假设。

1) 模型的"记忆"可以不是 KV Cache（1.12 篇）
   混合线性注意力（Gated DeltaNet / KDA）用固定大小的递归状态替代增长的 KV，
   3:1 的混合比例把 KV 每 token 压到全注意力的 1/4，且省下的量随长度线性增长。
   → 但状态是"就地覆写"的，前缀复用需要额外存状态检查点：
     这是一条全新的缓存对象，也是 KV 生态尚未收敛的接口。

2) 模型的"生成"可以不是逐 token（1.11 篇）
   掩码扩散（dLLM）用并行去噪替代串行生成，把"N 次前向"换成"T 次前向"。
   → 代价不是算得少，而是每步更贵 + 未定稿位置反复重算；
     同时批处理、指标口径、投机解码、结构化输出四条链路的语义全部要重写。
   → 平台侧结论：它是"一种新的模型品类"，要单独定义容量口径与指标，
     而不是塞进现有 AR 引擎。

3) 缓存的"契约"被对外承诺了（3.20 篇）
   prompt caching 已经从厂商实现细节变成计费口径：
   断点、TTL、cached_tokens、三价、写放大。
   → 自建平台的差距不在"有没有前缀缓存"，而在有没有前缀亲和路由、
     租户隔离的缓存键，以及能否把命中事实接进成本账。
```

### 5.6 v4 增补（第五轮）：硬件形态的分化

```text
1) 加速器按"角色"分化了（第 7 章 / 第 10 章 / 第 11 章）
   2026 年的关键变化不是"卡更快"，而是产品形态按 prefill / decode 分工：
   - 通用 GPU（Rubin 288 GB HBM4 / 22 TB/s）继续做大容量
   - context 专用卡（Rubin CPX，GDDR7 大容量 + 算力，只做 prompt 阶段）
   - decode 专用加速器（Cerebras WSE-3T 片上 SRAM + 43.2 PB/s；Groq LPX）
   → 结论：PD 分离从"可选优化"变成"默认架构"；
     异构也从"同代际换型号"升级为"跨形态换编程模型"（形态异构）。

2) 成本模型要分三处细化（第 17 章）
   - 输入 token 与输出 token 差约两个数量级，必须分开计价与容量建模
   - 缓存有盈亏平衡命中率（典型约 44%），低于它缓存是净成本
   - 峰值规格只是硬件上界，不能当实测性能引用
```

### 5.7 v4 增补（第五轮）：平台侧补齐的三块

| 篇目 | 所属 | 补齐什么 |
|---|---|---|
| 深挖 · 请求生命周期与超时预算 | 第三部分 | 10 段全链路时序、分段耗时分解、SLO 反推、背压点、trace 埋点规范 |
| 延伸 · 多模型路由与级联推理 | 第三部分 | 模型选择、难度预测、级联升级、成本分档 |
| 延伸 · 可靠性与容灾设计 | 第三部分 | 故障模型分层、PD 分离特有故障、重试幂等、多 AZ 与混沌工程 |
| 实战 · 复现实验手册（8×H100） | 第四部分 | 可复现基准环境、压测脚本与结果归档流程 |

```text
这一批的共同主题：平台从"能服务"走向"能运营"。
延迟工程、模型选择、可靠性与可复现性，
是 MaaS 进入生产后才会暴露、且无法靠引擎调参解决的四件事。
```

### 5.8 v5 增补：自建机房 MaaS 落地链与社区证据层（第十一轮）

```text
这一轮回答："任何人想部署优化生产级 MaaS，都能从这本书里拿到什么"。
新增 part4 落地链 9 页（原第 10 项多租户已合并至 part5 5.10）+ 社区故障库 3 页 + 六要素契约页改写。
与并行建设的 part5（Capstone 蓝图）、deploy-eng（施工细节）、delivery（服务商篇）
按四层分工共存，互不重复：

- part5：Capstone 总蓝图——建什么、按什么顺序建、验收标准是什么（决策层，偏短）
- part4 本轮新增：工程深挖与证据——为什么这样建、生产故障长什么样、上游编号是什么
- deploy-eng：施工硬交付物——版本矩阵、镜像、端口表、K8s 配置（交付现场直接用）
- delivery：服务商篇——把平台能力变成交付与订阅收入（商务层）

part4 落地链 9 页（按从机房到 Goodput 的依赖顺序，每页头部有"分工"行指向 part5 对应章节；原第 9 项多租户已合并至 part5 5.10）：
1) 专题 · 自建机房高性能计算架构（part4/datacenter-architecture）
   机房三约束（电/网/盘）→ 输出《机房能力卡》；对应 [5.1](/part5/architecture)
2) 专题 · GPU 集群资源管理与调度（part4/gpu-resource-management）
   设备插件 / MIG / HAMi / Volcano / Kueue 选型与隔离边界；对应 [5.2](/part5/resource-management)
3) 实战 · vLLM 单卡与多卡生产部署（part4/vllm-production-deploy）
   版本锁定、NCCL 联调、KV 容量账本、停机语义；对应 [5.3](/part5/vllm-deploy-debug)
4) 专题 · 推理可观测平台建设（part4/observability-platform）
   GPU/引擎/网关/业务四层信号、Cardinality 红线、追踪规范；对应 [5.4](/part5/observability)
5) 实战 · 性能压测平台与方法（part4/load-testing-platform）
   开环与闭环、画像四维度、工具选型、goodput 验收模板；对应 [5.5](/part5/benchmark-platform)
6) 延伸 · 高可用、容灾与多活设计（part4/ha-dr-multiactive）
   故障分级、熔断语义、混沌验证清单；对应 [5.6](/part5/ha-dr)
7) 专题 · AI 网关选型与生产实践（part4/ai-gateway-selection）
   七网关对照、SSE 四坑、错误透传、token 预算；对应 [5.7](/part5/ai-gateway)
8) 专题 · LMCache 降本工程与生产红线（part4/lmcache-cost-engineering）
   盈亏平衡命中率、九条红线、salt 对比验收；对应 [5.8](/part5/lmcache-cost)
9) 专题 · 多租户与上下文管理（已合并至 part5/multi-tenant-context，part4 路径废弃）
   三层隔离、配额模型、亲和路由、缓存键四维；对应 [5.9](/part5/multi-tenant) 与 [5.10](/part5/multi-tenant-context)
10) 专题 · 多模型异构部署（part4/multi-model-heterogeneous-deploy）
    五池划分、LoRA 纪律、版本向量、拼盘容量；对应 [5.11](/part5/multi-model)

证据层（三座社区故障库，共 60+ 可检索案例，part5 蓝图引用本层做证据）：
- 案例 · vLLM 与 SGLang 生产故障库（part4/community-cases-vllm，32 项）
- 案例 · KV 缓存与传输故障库（part4/community-cases-cache，LMCache/Mooncake/NIXL/Redis）
- 案例 · 平台组件生产故障库（part4/community-cases-platform，调度器/网关/控制面）

契约页改写：introduction/deep-dive-standard.mdx 的六要素总表路由修正，
新增"自建机房 MaaS 落地路径"章节说明四层分工。
```

### 5.9 v5 增补：结构、深度与前沿（第六至十轮）


```text
第六轮（结构合理性）发现并修复了三个结构性问题：

1) 深度倒挂
   审计发现：延伸篇平均 283 行，正文章节平均仅 142 行；
   9 个正文章节 < 120 行。
   → 含义：读者按 1→24 章顺序读时，每一章都薄于它引用的附录页。
   → 修复：第七、八轮把第 12/13/15/16/19/8 章补到 165–227 行，
     并把"正文章节不得比它引用的延伸篇更薄"写进 .agents/rules/01-architecture.md。

2) 页面类型在 frontmatter 里不可机器识别
   7 个页面的 title 缺 "延伸 · / 实战 · " 前缀，与侧边栏文案不一致
   （.agents/rules/04-format-mdx.md 要求 title == 侧边栏文案）。
   → 修复：统一 title 与 H1；.agents/rules/01-architecture.md 增补"新增前缀必须同时改三处"。

3) 新增类型前缀逃过全部结构校验
   深读 / 综合 / 前沿 三种前缀未进 harness.config.json 的 profiles，
   校验器匹配不到 → 落到 default → requiredSections 为空 → 这些页
   的必备章节从未被检查过。
   → 修复：补 profiles 三个 nav 正则，并在 .agents/rules/01-architecture.md 写明"新增前缀
     必须同时改 harness.config.json / .agents/rules/01-architecture.md / 两处导航表"。
   → 同时把骨架从"三套并存且未说明"改为明确选型：A 语义骨架（入口页）、
     B 编号骨架（可跳查的深挖）、C 边界骨架（易混淆的延伸篇）。

第七、八轮（内容深度）：
  排队论进入第 16 章（M/M/1 的均值与 P99 尾延迟关系、coordinated
  omission、Little's Law 容量推导）；控制论视角的过载管理进入第 15 章
  （AIMD 并发控制、生命周期状态机）；路由的定量收益进入第 13 章
  （亲和 vs 轮询的命中率差 10 倍、多目标打分、路由抖动）；三个账本与
  成熟度分级进入第 12 章；一次 step 的 CPU/GPU 边界进入第 8 章；
  服务栈三层解剖与迁移成本进入第 19 章。

第九轮（理论与前沿）：
  新增「语义缓存：理论、攻击与工程」——三层缓存里唯一带近似性的一层，
  形式化为"失配成本 ≤ 服务成本"的在线决策 + 替换问题（NP-hard），
  并带出缓存碰撞攻击与响应前缀校验的防御思路。
  补齐 agentic RL 的训练基础设施前沿：轨迹级解耦（RollArt, OSDI'26）、
  有界 staleness 与三池弹性（Libra）、稀疏策略权重传输
  （AReaL-DTE：相邻版本权重变化 < 2%，使跨集群同步不再是硬约束）。

第十轮（一致性）：
  贡献者流程补全为"选类型 → 建页 → 四处登记 → 校验"；
  FAQ 补 Q41–Q42；附录 A/B 同步新术语与新论文。
```

### 5.10 v6 增补：十轮独立 review 循环

```text
目标：以"行业 + 领域里推理优化与 MaaS 平台最全面、最专业、最实际、又不缺理论深度"
为验收标准，跑十轮维度互不重复的 review + 修改。每轮先调研再动手，不重复前一轮。

第一轮（结构）：part4 侧栏原本 35 项扁平列表，读者无法判断"该按什么顺序读"。
  → vocs.config.ts 重构为四个语义子组：核心 18–23 章 / 落地链 9 项 / 证据层 3 项 / 专题与前沿 13 项。

第二轮（章节连贯度）：知识地图（introduction/knowledge-map）与正文出现漂移——
  正文新增的调度器、Overlap、低比特 kernel、GroupGEMM、新一代加速器、稀疏/蒸馏、
  VLM/扩散 未进地图。
  → 五处补齐，地图重新与正文对齐。

第三轮（深度）：training-vs-inference 只定性说"混部有干扰"，没有定量。
  → 新增 4.1 干扰的定量模型（带宽/算力 headroom 二元模型 + 可运行代码）、
    9 边界（什么时候不该混部）、10 验证手段（DCGM 指标口径）。

第四轮（广度·引擎生态）：18.5 引擎表只覆盖 vLLM/SGLang/TensorRT-LLM/TGI/MLC/llama.cpp/dInfer。
  → 补 LMDeploy（TurboMind 双引擎、W4A16、persistent batching）与
    LightLLM（Token Attention、三进程），并给出对应选型决策树分支。

第五轮（模型适配）：各章散落提到"新模型接入"，但没有统一清单。
  → engine-plugin-development 增 "2.1 新模型接入的七道关"：
    架构识别 / 权重映射 / 位置编码 / 注意力变体 / Tokenizer 模板 / 量化兼容 / 端到端回归。

第六轮（kernel）：CUTLASS/CuTe/Triton 深挖页缺 2025–2026 新 DSL。
  → §6 选型表补 TileLang、ThunderKittens；§7 落点表补"部分新算子"归属。

第七轮（异构）：异构章节有"五层异构"，但缺"哪类负载放哪类卡"的决策依据。
  → 新增 11.4.1 异构放置决策矩阵（prefill/decode/大 MoE/embedding/VLM encoder/信创/试验）。

第八轮（MaaS 全链路）：部署、监控、压测、评测、发布各自成页，但没有一张门禁矩阵串起来。
  → slo-design 增 6.1 全链路验收矩阵：五阶段 ×（门禁 / 采信页 / 不过则）。

第九轮（稳定性 · GPU/NPU 扩缩容）：调度章讲通用扩缩容，NPU 只一行。
  → 新增 15.2.1 GPU 与 NPU 自动扩缩容差异（设备插件 / 节点池 / 切分 / 通信 / 指标源 /
    调度器 / 典型坑），补 KEDA 适用边界与 NPU 扩缩容验收。

第十轮（最新内容补强 · 收口）：新引入的技术名（LMDeploy/LightLLM/TileLang/
  ThunderKittens/FlashInfer）必须全站可达，不能只出现在一页。
  → appendix/opensource-list 补 2 引擎 + 3 算子；appendix/references 补 5 条工程/资料；
    part4/trends-2026 §7 补 "kernel DSL 分层成形" 一段；本记录。
```

### 5.11 v6 收口审计：十轮之后的缺口复核（第十一轮）

```text
十轮结束后做了一次"以当前磁盘状态为准"的完成度审计（不以记忆为准）：
重新枚举 205 页、对 40 个关键词做全站计数、并对本轮新引入的技术名回到一手来源核实。
审计结论：十轮覆盖成立，但发现两类真实缺口，本轮闭合。

一、事实性修正（本轮新引入内容的复核）
  - LightLLM "三进程架构"表述不准。官方架构文档为多进程模块化：
    Http Server / Router / Model Backend（每设备一个）/ Visual Server / Cache Manager Server，
    zmq + RPC 协同。已在 engines-survey、opensource-list、references 三处改为准确表述。
  - LMDeploy 的 persistent batching / W4A16 / KV int8、TileLang（DeepSeek TileKernels）、
    ThunderKittens（Blackwell 移植）、FlashInfer（vLLM 在 Blackwell 的主 kernel 后端）
    均回到官方文档/官方博客核实，措辞按一手来源收敛。

二、内容缺口（学术与产业最新）
  - DeepSeek-V4（2026-04，arXiv:2606.19348）全站零覆盖，而第 1 章以 MLA 为主线。
    → 第 1 章新增 1.6.1：CSA + HCA 混合注意力、mHC、Muon；
      V4-Pro 1.6T/49B、V4-Flash 284B/13B、1M 上下文；
      1M 上下文下单 token 推理 FLOPs 27%、KV Cache 10%（对比 V3.2）。
      同步 1.10 对比表、"架构→部署"决策表、附录 B 论文清单、trends-2026 §9。
  - NVIDIA Grove（2025-11 起开源，Dynamo 组件）全站零覆盖，而第 15 章只讲 Volcano。
    → 第 15 章 §15.1 新增：PodClique/PodCliqueScalingGroup/PodCliqueSet 三层 CRD、
      最小可用组合式 gang 调度（PD 分离下 P:D 比例须可独立伸缩）、
      拓扑感知放置、多级弹性与启动顺序；同步 trends-2026 §1、开源清单、参考资料。
  - DeepSeek TileKernels（TileLang 实现的算子库）补入开源清单与 kernel 深挖选型表。

三、验证
  npm run check exit 0（error 0 / warn 0 / info 0 / known 30）
  npm run build 成功（SSG）
  新增内部链接与既有 slug 对齐，无死链
```

### 5.12 v6 结构优化：导航分层与篇际分工（第十二轮）

```text
上一轮审计在"结构"维度留下四个问题：编号三重语义、part4↔part5 1:1 镜像无分工声明、
主章承载不足（主章 23 : 深挖/延伸 102 ≈ 1:4.4）、part1/part3 侧栏扁平。本轮只做结构，
不动正文内容。

一、侧栏分层（vocs.config.ts）
  - 第一部分：18 篇深挖从平铺改为 4 组——
    记忆形态：KV 与注意力 / 激活形态与压缩 / 生成形态与解码 / 成本与数值
    （与第 1 章 §1.0 的三条轴对齐，读者能按轴找页）。
  - 第三部分：26 篇延伸从平铺改为 4 组——
    接入与网关 / 路由与调度 / 缓存与模型品类 / 观测 · 成本 · 治理；
    并把「架构 · 生产级 MaaS 架构（vLLM 参考实现）」上移到第 17 章之后，
    作为"六章正文 → 参考实现 → 延伸"的枢纽，不再埋进延伸列表。
  - topNav 统一层级：「第五部分 · 自建机房 MaaS」「服务商篇 · 6.x」「部署工程篇 · 7.x」。

二、篇际分工（part4/index.mdx、part5/index.mdx）
  - 第四部分「落地链」九篇与 5.1–5.11 是 9:9 镜像，此前无任何分工说明。
    两页各加一张分工表：第四部分给方法与选型（可移植），第五部分给施工与验收（可运行）；
    5.9/5.10 标注为"无镜像"，指向 part3 的多租户调度与 Prompt 缓存语义。

三、编号语义（introduction/structure.md）
  - 新增「编号约定」：第 N 章（1–24）/ 5.x（第五部分）/ 6.x（服务商篇）/ 7.x（部署工程篇）/
    实验 N（1–20）/ N.M.K（章内小节）六套编号。
  - 明确已知歧义：第 5/6/7 章的章内小节与三个交付篇篇号同形（如 5.1）；
    全书交叉引用一律带标题。同步修正"实验 1–12"→"1–20"、"第 5.1–5.11 章"→"5.1–5.11 篇"。

四、未做项（需单独决策）
  - 不改篇号前缀（C/D/E 之类）：ARC-010 要求标题为 N.M 数字格式且 sidebar_position 与之相等，
    rules/01 明确「标题号不许动」；重构前缀 = 改门禁 + 改 60+ 处带号交叉引用，收益不抵成本。
  - 1:4.4 的主章/延伸比不能靠导航解决，属于内容问题：下一步走"锚点页扩写 + 主题补缺"。

五、验证
  npm run check exit 0（error 0 / warn 0 / info 0 / known 30）
  npm run build 成功（SSG，205 页）
```

### 5.13 v6 主章加厚：结论先行层（第十三轮）

```text
问题不是"主章写得太薄"，而是"骨架节点太少、叶子太多"。实测：
  主章 23 篇 4934 行（均 214），延伸 102 篇 18829 行（均 185）——主章页均更厚。
  分部分：part1 1:3.0、part2 1:6.6（33 篇，其中约 25 篇挂第 8 章）、part3 1:4.3、part4 1:4.2。
所以真正的失衡在 part2 的"第 8 章吞掉整个引擎层"，而全书层面是读者读完一章无法独立使用。

修法（不加页、不删页、不改编号）：23 个主章各补一个「结论先行（TL;DR）」层，+19 行/章：
  - 6 条结论，每条含一个该章正文出现过的数字或一条明确判据；
  - 3 行决策表（决策 / 默认选择 / 什么时候反过来），取自该章真实取舍；
  - 「本章深挖」索引：把该章血缘下的深挖页按主题分组列出，part2 第 8 章因有 22 篇只列 6 篇并注"其余见侧栏"。
效果：主章从"目录"变成"能独立读完的一章"，同时每个延伸页第一次有了明确的主章归属。
      行数比 1:3.8 → 1:3.5；页数比不变（1:4.4），但那是"章均 4.4 篇深挖"，属特征而非缺陷。

过程中被门禁抓到并修正的两处：
  - part1/quantization 的 `<2%` / `>5%` 触发 MDX 隐患（`<` 后跟数字），改为"低于 / 高于"。
  - part3/maas-architecture 与 part4/cloud-maas-cases 连续 6 条短要点触发 TXT-010，补足每条的信息量而非拆表。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 30）、npm run build 成功；
      抽查 5 处数字（106,848 / 640 MiB / 21 PB/s / 150 / 209）均在该章正文中原样存在，非新造。
```

---

### 5.14 v6 缺口补齐：锚点页扩写与主题补缺（第十四轮）

```text
上一轮 review 留下两组缺口，本轮按"锚点页优先、主题补缺其次"落地；文中数字均为实测复算。

一、锚点页扩写（不新增页）
  - appendix/benchmarks 81 → 210 行：补「四个最容易混的口径」、KV 每 token 与单副本容量公式
    （含 4 个公开 config 复算：Llama-3.1-8B 128 KiB、70B 320 KiB、Qwen3-32B 256 KiB、
    DeepSeek-V3 MLA 约 68.6 KiB）、硬件规格底表（只收厂商公布值并标注"不等于实测"）、
    回归门禁噪声带表、引用他人数字的三条规矩。
  - reference/engine-config-dictionary 103 → 165 行：补「怎么用这一页」三入口、
    模型品类与适配器参数、鉴权与可观测参数、「参数 → 症状」反查表（8 行）。
  - part4/maas-system-design 127 → 198 行：容量估算改为可复算三段（显存/KV、prefill 缺口、
    ITL 预算），并给出"16 卡只够 2 个 TP8 副本、200 QPS 必然不够"的显式缺口结论；
    补安全合规、质量闭环与灰度、成本公式（不写拍脑袋单价）。

二、主题补缺（新增 5 页，全部走 npm run new + sidebar 登记）
  - part2/pd-ratio-solving-deep-dive（2.39）：吞吐反解 P:D，含求解脚本、命中率敏感表、相变边界。
  - part3/security-jailbreak-deep-dive（3.33）：威胁模型、四层纵深、ASR 分族评测框架、guardrail 的 TTFT 税。
  - part3/speech-serving（3.34）：ASR/TTS/VAD 模型地图、RTF 与首包延迟账本、级联与端到端取舍。
  - part3/mixed-fleet-capacity-deep-dive（3.35）：四维约束求各池容量、goodput 加权汇总、路由损耗。
  - part3/datacenter-tco-deep-dive（3.36）：TCO 公式与 8 卡整机算例（电费约为折旧的 11%）、
    利用率优先于电价、自建不划算的五条信号。
  术语表同步登记 9 个新词（越狱 / 间接注入 / 红队 / ASR-攻击成功率 / ASR-语音识别 / TTS / VAD / RTF / TCO / PUE），
  并显式标注 ASR 一词的双义。

三、过程中被门禁抓到的三处
  - npm run sync-nav --write 在 src/pages 根目录误生成 5 个同名页 → 删除，sidebar 改为手工登记；
  - part3/security-jailbreak 的"默认开启"触发 SRC-012 → 改写为"常态开启"（非配置项，不该带版本标注）；
  - 5 个新页首轮全部触发 ARC-011（未被部分导言收录）→ 在 part2/index 与 part3/index 索引表补行。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 30）、npm run build 成功；页面总数 205 → 210。
      复算抽查：320 KiB = 2×80×8×128×2 B；年电费 8×1.3×8760×0.6×0.7 ≈ 3.8 万元，与脚本一致。
```

### 5.15 v6 质量收口：薄页加厚、深挖页六要素补齐、known 清零（第十五轮）

```text
本轮不做新增，只把"有页但不够用"的部分补到可验证：三张薄页加厚，SRC-014 的 known 全部清零。

一、三张薄页加厚（不新增页）
  - part3/multi-region 108 → 167 行：部署层级成本表（反亲和 / 多 AZ / 多 Region 三级）、
    多 AZ 的 N+1 与 N×2 两种容量口径、状态盘点表、RTO ≈ 检测 + 切流 + 冷启动、
    GSLB 四种机制的生效粒度与限制、"切流即缓存预热"（命中率 h 归零后 prefill 需求变 1/(1−h) 倍）、
    容灾演练必须真摘的四项。
  - part3/service-mesh-llm 112 → 197 行：三层入口（L7 / 推理网关 / 东西向网格）的能力分配表、
    Little's Law 连接数账（50 QPS × 120 s = 6000 条并发流）、超时=TTFT 预算+输出预算、
    重试三条件（幂等/预算/退避）、Envoy 路由片段（标注以官方文档为准）、流式缓冲的逐层排查、
    网格性能税的实测方法。
  - part4/cloud-maas-cases 127 → 214 行：把账单字段当架构探针的读法表（6 个字段 → 机制 → 自建对应件）、
    自主芯片的三条判断、三档售卖形态、方舟"是否分别承诺 TTFT 与 TPOT"的判据、
    DeepSeek 公开口径的敏感性表（节点数 -34% vs 时价 -25%）、21.7 六维横向对比、21.8 三类不可信信号。

二、深挖页六要素补齐（SRC-014，check 报出的 30 项 known → 0）
  - 30 个深挖页补「边界与失效条件」表 + 可跑验证（bash/公式），part1 12 页、part2 15 页、part3 3 页；
    统一按"失效条件 / 为什么不再成立 / 先查什么"三列写法，验证块只给命令与应看到的结果，不编数字。

三、过程中被门禁抓到的两处（都是本轮新增内容引入的）
  - part2/deployment-topologies 与 part2/engine-source-map 新增的复算段触发 SRC-011（有数字无口径）
    → 各加一段显式口径（"按规格算术复算、非本书实测""物理行数、只做相对排序"）；
  - part1/hybrid-linear-attention 原表「GDN 状态 1.15 MB」与自身推导差 32 倍（32×128×128×2×36 = 36 MiB）
    → 改为 36 MiB / 序列，并在复算脚本里补一行状态占比（32k 时约 4.7%，仍可忽略）。

四、第 14 章加厚（174 → 252 行，全书技术主线原来最薄的一章）
  - 分级表的带宽列改为标称口径（HBM TB/s、PCIe 数十 GB/s、100 GbE 12 GB/s 级）；
  - 新增"2 GB/s 临界点"的推导：重算速率 vs 检索速率交叉，按 4 个公开 config 复算得
    8B 3.2 GB/s、7B 1.6 GB/s、70B 0.9 GB/s、MLA 大 MoE 0.4 GB/s——说明越大的模型越适合跨实例缓存；
  - 新增 chunk 大小公式（256 token × 每 token KV = 14/32 MiB），解释 500 KB–40 MB 的 payload 区间；
  - 缓存经济学改为三笔账：500 GB 可存 4.1M token（8k 前缀 500 条）、单实例满速命中需 3.3 GB/s
    而一条 100 GbE 只够 3.8 个实例——瓶颈是链路带宽，不是内存容量；
  - 新增"什么时候不该上跨实例缓存"边界表（含"整池失效"这一常被忽略的失效形态）。

五、baseline 复位
  - harness.baseline.json 的 34 条 SRC-014 已知问题已全部不再触发 → npm run check:baseline 重新生成，0 条。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0），npm run build 成功，210 页。
      复算抽查：GDN 状态 36 MiB；24 KiB × 32768 = 0.75 GiB；2.1 节 TP=4 的 40 GB KV 池 ≈ 122k token；
      缓存交叉点 4 组、Redis 容量与链路账各一组，均与脚本一致。
```

---

### 5.16 v6 深挖填充：七张"有页但不可用"的页补成可操作（第十六轮）

```text
上一轮结构 review 列出六项可深入填充的缺口，本轮全部按"逐页加厚、不新增页"落地，
每页补的都不是形容词，而是能照着做的表、树、公式或模板。

一、附录 C 开源项目清单（80 → 131 行）
  - 新增「集成关系：谁锁谁」五行耦合矩阵（上游/下游/耦合点/替换代价）；
  - 新增「活跃度怎么查」五项信号表：只给去哪查与什么算异常，不写 Star 数与发布日期
    （写进文档就开始过期），并规定结论必须带"查询日期 + 查询分支/页面"；
  - 新增「维护更新机制」：三条固定动作（季度复核 / 升级前矩阵回归 / 归档处理）+ 升级五问；
  - 历史项目小节只记项目名、归档年份、替代者，不留"可能还会回来"的模糊状态。

二、7.9 现场诊断 SOP（89 → 172 行）
  - 新增 A/B/C/D 四症状判定树（TTFT 高 / ITL 抖动 / 吞吐低 / 错误率高），每条分支落到具体层；
  - 新增九行阈值表（温度、降频、Pending、waiting、抢占、命中率、429/5xx），全部标为量级口径；
  - 新增分层取证命令清单（机房/调度/引擎/网关/业务五行），每行写"应看到"与"看不到说明什么"；
  - 复盘模板从五行扩为五段填空（现象三个数字 / 证据链 / 修复前后 / 遗留 / 预防三处），
    并给出预防是否真落地的唯一判据：换人值班能否只靠告警发现同一问题。

三、7.7 私有化 RAG（72 → 137 行）
  - 新增与 7.12 的六行分工表（7.7 定"至少达到什么"，7.12 定"怎么达到、怎么验证"）；
  - 新增四笔可复算账：向量条数（有效步长 = chunk − 重叠）、存储（N × 维度 × 4 B × 附加系数）、
    建库 QPS、检索延迟五段分解；全部标"按公开参数与典型假设的算术复算，非本书实测"；
  - 质量门槛从三行扩为六行，补检索 P95 延迟、增量更新时效、删除生效时延与争议仲裁方式。

四、数值确定性与 batch invariance（103 → 161 行，深挖页）
  - 四个来源各配一个对照实验（batch 组成 / chunked prefill / kernel 选择 / 归约顺序），
    判定用输出哈希而非人眼比对自然语言，并给 bash 指纹命令与"batch=1 五次全不同即转查硬件"的分叉；
  - 新增与复现实验手册的四行挂载表（实验 1/2/3/7 顺手记录什么），CSV 增列 det_fingerprint；
  - 新增「边界与失效条件」六行表（逐字节 SLA / 跨硬件 / 多副本 / 投机 α / 量化前后 / 高并发零差异）。

五、多模型两页（part5 126 → 196、part4 113 → 158）
  - 注册表 YAML 增 identity 四维版本向量（权重哈希 / tokenizer 版本 / 量化 / 引擎版本），
    并说明少任一维即静默串味；
  - 新增拼盘加权公式：n_i = ceil(λ_i / (g_i × (1 − r_i)))，约束须逐池成立，
    不得化简为 Σλ ≤ Σ(n×g)；单位成本分母只取达标吞吐；part4 另加级联耦合项 λ' = λ + Σe_iλ_i；
  - 新增退役三笔账：权重回收（参数量 × 字节 × 版本数，分片不乘 TP 度）、
    缓存整池失效的重建成本（8B/H100 重算 396e12/(2×8e9) ≈ 24,750 token/s，4.1M token ≈ 166 s）、
    安全面清理；part4 补"退役即改级联路由"这一常被漏掉的第四种影响。

六、语音推理服务（135 → 210 行）
  - 新增流式 ASR 的 chunk × 实时率账：端到端延迟四段、实时约束（单 chunk 推理 < chunk 时长）、
    chunk 减半使可支撑流数腰斩的对照；
  - 新增 TTS 首包四段分解（文本前端 / 首 chunk / 声码器 / 网络）与四行取舍表；
  - 新增双流打断三条件（VAD 检测 + AEC 消回声 + 推理侧可取消）、状态机与
    "取消传播延迟 < VAD 去抖窗口"的硬约束，并说明半双工/全双工容量口径不可比。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0），npm run build 成功，210 页；
      七页行数 131 / 172 / 137 / 161 / 196 / 158 / 210，全书 38,903 → 39,155 行。
      复算抽查：108,459 × 1024 × 4 B × 1.5 ≈ 666 MB；108,459 / 7200 ≈ 15 chunk/s；
      396e12 / 16e9 ≈ 24,750 token/s，4.1M / 24,750 ≈ 166 s——均与正文一致。
```

### 5.17 v6 技术栈复核：导航可读性 + 口径归一 + 覆盖缺口（第十七轮）

```text
本轮是"再 review 一轮"，同时回答两个问题：① 上一轮列出的待办全部落地（唯一豁免项
"新建机密计算推理页"按用户指示不做，本轮仍不新增任何页）；② 推理技术栈本身是否成立——
按"覆盖度 / 重复 / 错位 / 口径冲突"四档逐项过了一遍。结论：技术栈骨架成立，缺的是
跨页口径归一与几处平台侧空白，全部靠改既有页闭合。

一、导航可读性（A1、A2）
  - part2/index 增「三条阅读路径」：只想省成本 / 想看懂引擎 / 想搭平台，各给一条读法；
  - part5/index 与各章首行加蓝图定位句，说明本页在"自建机房 MaaS 落地链"里的位置与前置条件。

二、八处页面加厚（B1–B8，逐页补可操作内容而非形容词）
  - part5/multi-tenant（150 行新增）：租户资源三账、噪声邻居的可观测判据、租户级限流的
    退避层级、单租户故障隔离演练；
  - delivery 三页（client-onboarding / contracts-and-liability / provider-multi-tenant）：
    交付物的验收清单、SLA 条款的量化写法、代运营的责任边界矩阵；
  - part4/community-cases-platform：补网关 / 调度 / 缓存三类故障模板（症状—证据—根因—动作）；
  - part3/incident-management 与 observability-data-pipeline：补告警分级、证据链模板、
    trace_id 全链路透传与基数控制纪律；
  - part3/datacenter-tco-deep-dive：补液冷、折旧年限、残值与敏感性分析；
  - part1/sampling-strategies-deep-dive：补 min-p、投机解码、约束解码、水印四条链路的交互；
  - part2/diffusion-serving-deep-dive：补视频生成 serving 一节（与批量任务的差异）；
  - part4/trends-2026 与 paper-readings：给每条趋势加「影响哪章 / 是否已落地」判定列。

三、口径归一（C1，六组冲突各指定唯一真源，其余页改为引用）
  - 投机解码阈值 → part1/spec-decoding-math §2.1 为唯一定义源；
  - 前缀缓存命中率 → reference/metrics-api L91-94 为唯一定义源（分母是查询 token 数，
    命中 token 是其子集，相加即重复计数）；observing / kv-cache-infra / troubleshooting /
    labs/deploy-production-maas 四处公式统一为 clamp_min 形式；
  - MIG / MPS 对照表 → part2/gpu-sharing-primitives §2 为唯一定义源；
  - 缓存键规范 → part3/kv-cache-infra §14.7 为唯一定义源（并新增 §14.7.1：KV 量化在平台层的
    四个落点，结论是"切量化方案等价于一次权重发布"）；
  - 2 GB/s 临界模型 → part3/kv-cache-infra §14.4 唯一定义源；
  - VLM / 多模态分工 → 引擎层成本账归 part2/vlm-diffusion-serving，平台编排归
    part3/multimodal-serving，并补术语对照（"复用粒度"两级 vs "存在位置"两级）。

四、平台侧空白补齐（C2）
  - part3/security-governance 新增 §4.1「PII 脱敏在入模之前，不在出模之后」：顺序对比 +
    检测 / 脱敏 / 审计三层防护 + 三个坑（脱敏须在缓存键计算之前）；
  - reference/openai-api 新增「协议方言」与「不属于推理数据面的端点」两节，
    明确 Chat Completions / Responses / Anthropic Messages 三种方言与 fine-tuning、
    moderations 的职责边界；
  - part3/batch-offline-serving 新增 §6.5 非 LLM 异步任务（图像 / 视频生成的四行对照表）；
  - part2/single-gpu-tuning §7 补「量化 × 投机解码不是两个独立开关」的叠加表；
  - part1/diffusion-llm-inference 把平台决策下沉，指向 embedding / 批处理两页；
  - part1/distillation-deep-dive 的收益公式改为与 S(k) 同口径（E[N] / (1 + k·c)）。

五、补八处缺口径数字（全部加显式口径块，不编造出处）
  - JSONSchemaBench 案例、KV 传输带宽 70 KB/token + 25 GbE、协调遗漏示例、告警阈值、
    异地 10 ms、74% 低比特字节账、语义缓存重复率（约三成量级 + 必须自测）、FlashAttention
    1.2×/1.5× 验收门槛。

六、核实与修正
  - 水印论文编号核实：原拟 2306.16593 经一手核对为无关的时间序列论文，改为 2306.04634；
    top-p 论文 1904.09751 核实无误。
  - 语义缓存「30% 语义相似」在公开研究原文中查不到对应口径 → 改为量级表述 + 自测要求。
  - part2/index 的死链 /part3/index → /part3（routeOf 对 index 页生成的是目录路由）。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0），npm run build 成功，210 页；
      全书 39,155 → 40,403 行（+1,248 行），本轮未新增任何页面。
```

### 5.18 v6 技术栈深查：四轮全站关键词普查与五处补缺（第十八轮）

```text
上一轮（第十七轮）回答了"技术栈骨架是否成立"，本轮回答的是"骨架里每根柱子下面是不是空的"。
方法：对 src/pages 全站跑多轮关键词计数——英文技术词 140+、中文技术词 80+、模型/检索/算子
专项词各一组——把"提到过"和"讲透了"分开看。结论：核心栈覆盖充分（vLLM 130 页 / sglang 73 /
goodput 81 / SLO 109 / 租户 91 / PD 分离 82 / 量化 105），但有四处是**真的零覆盖**，不是
覆盖不足而是完全空白；另有一处是"方法齐了但缺排查路径"。这五处全部靠改既有页闭合，
本轮仍未新增任何页面。

一、多智能体扇出 + MCP 工具层（part4/agentic-rl-inference §1.5 / §1.6）
  - 缺口性质：原为全书零覆盖。扇出是请求形态变化（配额按引擎调用数、延迟按 max、
    中间结果计入 KV）；MCP 是应用层协议，引擎只看到"稳定前缀"与"又长一截的上下文"，
    且不应在引擎进程内实现 MCP client（外部代码 = 攻击面）。
  - 术语同步：appendix/glossary 增 MCP、Multi-Agent 扇出两行。

二、Encoder-Decoder 品类（part1/modern-architectures §1.11）
  - 缺口性质：模型品类谱系里少一格。补入"编码器-解码器（seq2seq）"行 + 五行对照表 +
    "工程上最容易踩的两条"（训练时解耦、推理时拼接；source/target 双向缓存要分开记）。

三、ANN 向量索引机制（deploy-eng/rag-retrieval-quality 新增整节）
  - 缺口性质：HNSW / IVF / PQ 原本零覆盖，但检索质量排查绕不开它——召回上限由索引决定。
  - 内容：精确 vs 近似的分野表；三类索引结构与各自的旋钮（HNSW 的 M/efConstruction/efSearch、
    IVF 的 nlist/nprobe、PQ 量化）；建索引期与查询期参数的分界（前者改完必须重建）；
    索引参数与融合深度必须一起调（同一根管子的两端）；权限过滤与 ANN 的冲突；
    验证索引参数有没有用的三档扫描判据。
  - 联动：deploy-eng/rag-private-infra 分工表增一行 + 权限过滤指向；part3/embedding-rerank-serving
    改为指向 7.12（避免三页各讲一半）；appendix/glossary 新增「检索与向量库」小节 7 行。

四、组采样 / GRPO 风格（part4/agentic-rl-inference §2.6）
  - 缺口性质：RL rollout 页讲了目标差异、权重热更新、部署形态、投机协同、训练基础设施，
    但没讲组采样带来的请求形态变化——而这恰恰是 rollout 侧最容易算错账的地方。
  - 内容：组采样与多智能体扇出的五维对照（同 prompt 重复 N 次 vs 不同子任务）；组内相对
    基线的算法骨架与"组内必须互相独立"的硬要求；rollout 成本重心从 prefill 转向 decode；
    整组作废让"请求数"不等于"有效样本数"；DAPO 的 Dynamic Sampling 让"有效组比例"成为
    真正该盯的指标；组采样的缓存驻留约束（共享前缀必须活到组内最后一条完成）；
    rollout 路径必须回传每个 token 的 logprob（在线路径不需要）。
  - 一手来源：DeepSeekMath（GRPO 原始论文，arXiv:2402.03300）与 DAPO（arXiv:2503.14476），
    两条均已回一手核对标题与作者。

五、检索质量的分层诊断（deploy-eng/rag-retrieval-quality 新增整节 + E7）
  - 缺口性质：原页有分块/混合/重排三段方法，但没有"客户说搜不准时先测什么"的路径，
    于是所有排查都从"要不要加重排"开始——顺序反了就是无效调参。
  - 内容：三层定位（召回层 Recall@50 → 排序层 Recall@5 与 MRR 的差 → 生成层 QA 通过率），
    每层对应三套不同处置动作；"检索层没坏却一直调检索"的误判；明确的止损线——
    什么现象说明瓶颈在模型侧（需领域适配训练），交付侧该做的是用数据说清而不是继续试参数。
  - 同时补：混合检索的第三条路（学习稀疏检索，如 SPLADE——它是一路需要单独部署推理的模型，
    不是免费的第三路）；E7 分层定位实验；3 条新陷阱；分层定位结论进交付物。

六、口径与登记同步
  - glossary 增「强化学习与 Rollout」小节（9 行）与检索小节 3 行（SPLADE / MRR / 学习稀疏）；
  - part4/agentic-rl-inference 修复一处被编辑误删的表头（「生态与集成」的表头行）；
  - 本轮所有新增数字均带显式口径块或置于代码块内，不编造出处。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0），npm run build exit 0，210 页；
      全书 40,403 → 40,674 行（+271 行），本轮未新增任何页面。
```

### 5.19 v6 增补：细节深挖（第十九轮）

```text
动因：朋友给的三张 AI 推理路线图（①算子逐级实现学习路径 ②KV 存储系统 8 个前沿方向
③推理系统工程全景黑话清单），核心诉求是「AI 很强，但我们需要自己对细节有更多把控」。
按「空白度」排序，把书中目前「只被提及」或「零覆盖」的细节挖到机制级（因果链/边界/失效条件），
延续现有深挖页风格，不强制要可运行代码。

一、新增 7 个深挖页（全部 npm run new + sidebar 登记 + part index 导航表登记）：
  - part3/kv-storage-media-deep-dive：分层「读一次 vs 算一次」因果链、HBF 第四介质、
    GDS/GDR 在 KV 场景 vs 权重场景的收益差异、无状态化边界
  - part4/kv-store-system-deep-dive：3FS 存算分离 + 无状态元数据（FoundationDB）+ CRAQ +
    USRBIO，对比 Mooncake Store 的 SDK 型 KV 池；kvcache 为何适配 KV 存储
  - part1/kv-chain-hash-deep-dive：链式哈希因果链、级联失效、page 级 evict 冲突
  - part3/cache-edits-deep-dive：部分匹配命中、与链式哈希互斥、静默错误风险
  - part2/aten-dispatch-deep-dive：dispatch key 运行时多态、inference_mode、TensorIterator
  - part2/rmsnorm-kernel-ladder-deep-dive：memory-bound 算子逐级阶梯（与 GEMM 相反方向）
  - part1/half-autoregressive-spec-decoding-deep-dive：DFlash/DSpark 半自回归、suffix decay、
    与 α/k/c 框架衔接

二、加厚 9 处既有页（机制级，不重复已有页）：
  - kv-cache-infra §14.7.2（cache edits 观点修正）、kv-transfer-ecosystem §20.5.1（prefetch/小页打包/decode 预取）
  - kv-cache-management §3.3（链式哈希机制段）、kv-compression-and-eviction §1（两层驱逐分工）
  - backend-compatibility §7.1（NUMA/PCIe/功耗墙）、rdma-collective-programming §4.1（RoCE 整栈系统性）
  - scheduler-deep-dive §4.1（TBO）+ §9（DP 内 request load balancer）、checkpoint-and-weight-loading §8.1（model offloading）

三、术语与附录同步：glossary 增 12 词（链式哈希/cache edits/HBF/USRBIO/GDS-GDR/ATen/TensorIterator/
  RMSNorm/半自回归/DFlash/DSpark/TBO）；opensource-list 3FS 升级为正式条目；references 增 DFlash/DSpark。

四、关键澄清（事实修正，非照抄截图）：
  - 3FS 的 meta server 是「无状态 + FoundationDB 持久化」，不是「树形结构」——树形结构指文件系统目录树；
  - GDS/GDR 的 4× 是权重场景（大块顺序读）结论，KV 的 page 级小对象 + 写放大会削弱收益，不能照搬；
  - expert load balancer 已由 moe-serving-deep-dive §3 完整覆盖，不新开页，仅交叉引用。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0）、npm run build 成功；
      页面 210 → 217，全书 40,674 → 42,479 行。
```

### 5.20 v7 增补：第一性原理重构（第二十轮）

```text
动因：用户反馈上一轮「还是不够深入」，要求从第一性原理——cache/网卡/GPU/内存的延迟与吞吐量——
重新规划，把三个主题（KV 存储系统 / 算子逐级实现 / 系统工程全景）各自做成「特别大的章节」。

核心动作：不推翻现有 217 页，而是「建地基 + 三章贯穿」——
  1) 新建一个「延迟/带宽/功耗第一性原理账本」地基页，承载延迟阶梯（6 个数量级）+ 带宽阶梯
    （3 个数量级）+ A100/H100/B200 多代对照表 + roofline 平衡点，作为全书的数字权威来源；
  2) 三大主题的每一个深挖页，在开头补「从地基账本出发的第一性推导」，让每个架构决策都
    明确回溯到具体的延迟/带宽数字，而不是各自零散报值。

一、新增 1 个地基页：
  - part2/latency-bandwidth-first-principles-deep-dive（sidebar 2.07，置于第 7 章加速器架构基础之后）：
    延迟阶梯表（寄存器 0.3ns → HBM 300ns → PCIe 1μs → SSD 100μs → 网络 150ms）、带宽阶梯表
    （HBM 3.35TB/s → NVLink 900GB/s → PCIe 64GB/s → SSD 7GB/s）、三组延迟悬崖、A100/H100/B200
    多代对照表、三个贯穿结论（KV 分层按取回 vs 重算排 / decode 地板由每步读字节定 / 算子优化
    方向由算术强度定）。全书各深挖页的数字统一回溯到此页。

二、三大主题「第一性原理贯穿」（每页开头补地基账本锚定，不推翻重写）：
  - KV 存储系统（5 页）：kv-storage-media-deep-dive、kv-store-system-deep-dive、
    kv-transfer-path-deep-dive、kv-eviction-policy-deep-dive、cache-edits-deep-dive、
    kv-storage-system-overview —— 各补「悬崖之间选路」「一致性=每次写付 N 次 RTT 的延迟账」
    「驱逐=预测未来访问概率×重算成本/独占容量」等第一性锚定
  - 算子逐级实现（2 页）：rmsnorm-kernel-ladder-deep-dive（补 SMEM vs HBM 精确延迟/带宽账）、
    aten-dispatch-deep-dive（补五层 dispatch 各自的延迟量级表）
  - 系统工程全景（1 页）：inference-optimization-panorama（补十旋钮→账本映射表 + §3.2 TBO 与
    model offloading 的第一性账 + 两个前沿旋钮 DFlash/DSpark/TBO/model offloader 归入待验证）

三、数字白名单扩充（harness.config.json numberAllowlist）：
  - H100 SXM 组：增 4.8 / 8 / 6.56 TB/s（H200/B200/HBM3e）与 312 / 1979 TFLOPS（A100/FP8）
  - 新增 NVLink 组：900 / 600 / 1800 / 400 / 32 GB/s 与 PCIe/网卡/SSD 的 64 / 50 / 12.5 / 7 GB/s

四、关键澄清：
  - 机器平衡点 A100 156 → H100 295 FLOP/Byte，算力增速(3.2×)>带宽增速(1.7×)，机器越来越
    「算得快、搬得慢」，decode 的相对瓶颈逐年恶化——这是多代对照的核心趋势而非单点数字；
  - 延迟/带宽绝对值随代际漂移，但数量级差（延迟跨 6 个数量级、带宽跨 3 个数量级）稳定，
    记趋势不记单点。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0）；页面 217 → 218，
      全书 42,479 → 45,434 行（本轮 +~2,955 行，主要是地基页 + 各页第一性锚定）。
```

---

### 5.21 v7 结构对账：structure.md 与 src/pages 对齐（第二十一轮）

```text
动因：抽查发现本文件与磁盘状态已经漂移，而 npm run check 仍然全绿——
ARC-008 只对账「第 N 章」章节表，ARC-010 只对账交付篇编号，
§5.1/§5.2 的篇目清单与 0.x / 9.x / 实验室页没有任何门禁覆盖。

一、对账结果（2026-11-04，以磁盘状态为准）
  - 章节表：23/23 一致，章号与标题都对得上。
  - 交付三篇表：Part 5 11 条、服务商篇 10 条、部署工程篇 13 条，与各页 H1 和 sidebar_position 一致。
  - sidebar：227 条链接与 227 个页面一一对应，项目内脚本 sync-nav 通过。
  - §5.1/§5.2：原表只列 60 篇，磁盘上实际 124 篇，漏登记 64 篇。
  - 页数/行数：5.19 记录 217 页、5.20 记录 218 页；磁盘 227 页 / 45,434 行，其中 9 页没有对应的增补记录。
  - 入口与参考：0.x 与 9.x 两类页面在本文件里从未登记。
  - 入口与参考：0.x 与 9.x 两类页面在本文件里从未登记。

二、本轮修改（只改本文件，不动正文与门禁）
  - 顶部加「对账快照」，写明统计口径与维护动作。
  - 新增 2.0.2「全站页面总账」与 2.0.3「入门页与参考页」。
  - 重写 5.1 / 5.2：按部分分组、按 sidebar_position 排序、补「文件」列，篇目数与磁盘一致；
    「深挖 · Prefill / Decode 优化专题」原来合成一行，实际是两个页面，已拆开。
  - 同步 introduction/structure.mdx（全书地图）：页数改为 227，延伸篇表补 11 页，
    使读者从导言也能看到迟补的深挖页。
  - 5.3–5.19 保留为逐轮记录：其中出现的页数、行数都是当时的快照，不作为当前口径。

三、遗留
  - 篇目清单仍无机器校验。若要纳入，需要新增一条 ARC 规则，
    并同步 .agents/rules/catalog.json 与 05-validation.md；本轮不做，
    避免在内容仍在改动时引入新门禁。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0），227 页 / 45,445 行；
      §5.1/§5.2 的 124 个文件路径与 src/pages 双向核对，缺失 0、多余 0。
```

### 5.22 v8 主题纵深：三大主题拆成独立卷（第二十二轮）

```text
动因：朋友给的路线图三张截图，核心诉求是「虽然 AI 很强，但我们要对细节有更多把控」——
把三大主题从「单页机制级」升级为「多页独立卷」，每卷从第一性原理（延迟/带宽账本）出发推导。

本轮只扩写现有页、不新增页面（新增留待下一轮），6 页实质深化：

一、主题一 · KV 存储系统（4 页）
  - kv-storage-media-deep-dive（252→377）：补 NVMe-oF 两条路（RDMA 4KB 读约 7μs vs TCP 约 18μs）、
    PCIe/NUMA 拓扑亲和性、FDP 写放大定量模型（生命周期错配→WAF 5+，200+ stream 降到 1.3）、
    HBF 封装形态与并行度机制、分层一致性语义（键带版本 + 未命中即重算）。
  - kv-store-system-deep-dive（199→290）：补 3FS CRAQ 双版本号（committed v / pending u=v+1）、
    chain version + fencing 故障恢复、FoundationDB 严格可串行化元数据事务、
    Mooncake Store 分页(16-512 token)/哈希分片/副本=热点控制/驱逐排除 in-flight 块。
  - kv-transfer-path-deep-dive（198→263）：补 NVMe-oF 第三条传输路径（冷存储大块读）、
    PFC vs DCQCN 拥塞控制层次（链路层兜底 vs 端到端降速）、TTFT 延迟预算分解。
  - kv-eviction-policy-deep-dive（233→307）：补策略谱系（CLOCK/2Q/LIRS/LRU-K/LRFU）、
    准入 vs 淘汰正交、多租户公平（大租户挤小租户）、pin + 租约（传输中的块不驱逐）。

二、主题二 · 算子底层原理（2 页）
  - aten-dispatch-deep-dive（238→307）：补 dispatch key 完整优先级序（别名>功能>设备>组合）、
    boxed 开销定量（IValue 堆分配是大头）、torch.compile 把五层压一层（Dynamo→Inductor→CUDA Graph）。
  - rmsnorm-kernel-ladder-deep-dive（194→220）：补 memory-bound 算子家族统一法则
    （读一次写一次 / 融合消灭中间张量 / 访存模式决定上限），说明融合是 memory-bound 的终极答案。

三、主题三 · 并行/融合/量化/投机/调度/负载均衡/通信库（本轮收口）
  - 新增「算子融合」独立卷 operator-fusion-deep-dive（2.45）：从延迟账本出发，
    三类融合各自的账（逐元素链省 HBM 往返 / norm+GEMM 省读两次 / MatMul+Bias+Act 省写读）、
    三条硬边界（tiling 兼容 / 数值稳定 / occupancy）、融合有害的决策表（batch=1 decode）。
  - 新增「负载均衡」独立卷 load-balancing-deep-dive（2.46）：统一请求级与专家级两层，
    共同账 P99=平均×失衡比 ρ、专家级 ρ_floor 地板、冗余专家兑换率、手段错配教训。
  - 投机解码收口：spec-decoding-math 补「半自回归新分支」衔接段，指向 DFlash/DSpark 页，
    明确"逐 token 草稿 vs 并行草稿"的分野，S(k) 框架对两者通用。
  - 其余（并行/量化/调度/通信库）已有较深页，不重复扩写。

口径说明：本轮「独立卷」落地为「每页实质深化 + 总览页已存在（kv-storage-system-overview /
inference-optimization-panorama）」，未机械凑 500 行——深度优先于行数，避免为字数注水。

验证：npm run check exit 0（error 0 / warn 0 / info 0 / known 0）、npm run build 成功；
      页面 227 → 229，全书 45,434 → 46,181 行（+~747 行）。

## §5.23 导航重组：多卡并行与通信子组（第二十四轮，2026-11-04）

**动因**：主题三「并行/量化/调度/通信库」四块中，并行与通信的子页（CP / KV 分片 /
集合通信 / RDMA 编程 / 计算通信重叠）原本平铺在 part2 顶层或散落在「引擎实现脊柱」子组里，
缺乏「总览 → 子页」的章节结构。

**动作（纯导航分组，不改内容、不新建页、不动 sidebar_position）**：
- 新建「多卡并行与通信」子组，挂在第 9 章 multi-gpu-parallelism 之后，
  归入 5 个深挖子页：context-parallelism、kv-sharding-and-placement、collective-communication、
  rdma-collective-programming、compute-communication-overlap。
- 从原位置移除这 5 页（顶层平铺的 3 页 + 「引擎实现脊柱」子组内的 rdma/overlap 2 页）。

**未动的两块（判断后不重组）**：
- 调度：scheduler-deep-dive 单页深挖，无子页集群，不需重组。
- 量化：quantization 在 part1（第 6 章）、low-bit-kernel 在 part2，跨 part 无法纯导航归组。

验证：npm run check exit 0、npm run build 成功（5.97s）；5 个链接在 sidebar 各仅出现 1 次。
```

## 六、写作计划与里程碑

- **阶段一（地基层，第 1–6 章）**：现代架构 + PagedAttention 原理 + 两阶段分析打底
- **阶段二（引擎层，第 7–11 章）**：多卡协同 + PD 分离 + 异构（重点章节，需实测数据支撑）
- **阶段三（平台层，第 12–17 章）**：MaaS 核心，与业界平台调研同步推进
- **阶段四（生态与实践层，第 18–23 章）**：开源调研 + 从零搭建实战 + 开放问题汇总

## 七、关键结论

本书记录的是从"会用 API"到"能造 MaaS 平台"的完整知识谱系：以**推理经济学（goodput 优先）**为价值观，以 **KVCache 一等公民**为技术主线，以**地基层 → 引擎层 → 平台层 → 生态实践层**为认知路径，培养能够打通"模型-引擎-硬件-平台"四层的大模型推理工程师。
