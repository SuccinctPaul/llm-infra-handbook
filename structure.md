# 《云端大模型推理：从模型原理到 MaaS 平台》写作规划（v5）

> **主题定位**：本书聚焦**云端大模型推理**，一切内容围绕一个核心目标展开——
> **让读者能够从 0 开始理解、搭建并优化一套高可用、高性能、低成本的 Model-as-a-Service（MaaS）平台。**
> 模型结构、硬件、算子、引擎、网关、缓存、调度，都是达成这一目标的手段；MaaS 工程是终点。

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
**修订为四层递进**：

| 部分 | 回答的问题 | 章节 |
|---|---|---|
| 地基层 | 推理为什么慢、为什么贵？ | 1–6 |
| 引擎层 | 怎么把模型在（多种）硬件上跑快？ | 7–11 |
| 平台层 | 怎么把引擎变成高可用/低成本/多租户的 MaaS？ | 12–17 |
| 生态实践层 | 业界怎么做？如何从零搭一个？ | 18–23 |

---

## 二、全书架构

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

### 2.0.1 交付三篇规范清单（v5 起与 ARC-008 同级的对账对象）

> 第 1–23 章是"怎么建"；下面三篇是"怎么卖、怎么交、怎么持续收钱"（商业目标 B：平台交付/代运营）。它们的 H1 是 `N.M 标题` 格式，与 `sidebar_position` 一一对应（ARC-010 机器检查）。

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

配套：Labs 实验 1–12（`src/pages/labs/`），其中实验 4–7、12 是 Part 5 与部署工程篇的动手材料。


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

## 三、附录

- **附录 A**：术语表（中英对照）
- **附录 B**：论文与资料清单（2023–2026，按主题分组：注意力 / 调度 / 量化 / 系统）
- **附录 C**：开源项目清单（含定位、活跃度、集成关系图；注明维护更新机制）
- **附录 D**：基准测试数据表（**所有性能数字以自测复现为准**，书中仅记录测量方法与口径）
- **附录 E**：学习路径（入门 2 周 / 进阶 2 月 / 专家半年+）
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

主干的 23 章给出"从原理到平台"的骨架；**延伸与深挖篇**把三类内容补齐：**工程细节的纵深**（原理→源码→脚本）、**新形态负载**（多适配器、非生成式模型）、**平台必备子系统**（网关治理、评测、发布）。

### 5.1 深挖篇（对应部分内的纵深）

| 篇目 | 所属 | 补齐什么 |
|---|---|---|
| 深挖 · 注意力机制与位置编码 | 第一部分 | RoPE 数学推导、attention sink、softmax 数值稳定、GQA 共享、KV 布局 HND/NHD |
| 深挖 · 推理定量工具箱 | 第一部分 | 显存账本、Roofline 时延下界、并发上限、排队论、goodput 曲线、成本模型（可运行脚本） |
| 深挖 · PagedAttention 源码走读 | 第一部分 | vLLM V1 BlockPool / SGLang RadixCache、命中率实验方法论、调优对照表 |
| 深挖 · 投机解码的数学 | 第一部分 | 接受率 α、最优 draft 长度 k\*、与 batch 的交互、实测方法 |
| **深挖 · 稀疏注意力：NSA 与 DSA** | 第一部分 | **NSA 三条通路、DSA lightning indexer 公式与 top-k、加速比上限 d_kv/d_i、索引器额外显存、前缀缓存/PD 传输的连带影响** |
| 深挖 · 模型稀疏化与结构化剪枝 | 第一部分 | 2:4 结构化稀疏的硬件加速原理与 2× 上限、SparseGPT/Wanda、稀疏与量化误差叠加 |
| 深挖 · 蒸馏与小模型推理成本 | 第一部分 | offline/online 蒸馏、logits 蒸馏 loss、蒸馏-量化-投机解码的叠加顺序 |
| 深挖 · 推理调度器设计 | 第二部分 | 调度问题形式化、token 预算 tradeoff、优先级与公平性、抢占、CPU 瓶颈识别 |
| 深挖 · 推理 Kernel 优化 | 第二部分 | GPU 执行模型、FlashAttention 四代的瓶颈账（FA3 异步与 FP8 的 head_dim 限制、FA4 的 SFU 地板与 TMEM/2-CTA、decode 的转折 batch）、CUTLASS、融合算子、GroupGEMM、CUDA graph 坑 |
| 深挖 · MoE 推理服务工程 | 第二部分 | 显存-负载-通信三难、EP 度与 regime、EPLB 重排、量化策略、失败模式 |
| **深挖 · 引擎后端与特性兼容矩阵** | 第二部分 | **后端注册表与选择逻辑、特性×特性/×硬件矩阵、编译等级、进程架构与 CPU 预算、NUMA** |
| **深挖 · GPU 共享原语：MIG、MPS 与 vGPU** | 第二部分 | **五个隔离层次、MIG 硬件分区与 profile、MPS 上下文共享、软切分的代价、选型决策** |
| **深挖 · 端侧与边缘推理系统** | 第二部分 | **端侧 roofline（两点定标、脊线 178/52、上下文税、功耗第三轴）、统一内存与 -ngl 的真相、容量核算、llama.cpp/MLX/ONNX 路线、端云协同** |
| **深挖 · Kernel 编程入门：从 GEMM 到流水线** | 第二部分 | **执行模型、occupancy、bank conflict、naive→tiled→cp.async→TMA 四级阶梯、Nsight 指标与 50%/70% cuBLAS 验收** |
| **深挖 · CUTLASS / CuTe / Triton 底层** | 第二部分 | **五层抽象、CuTe Layout 代数、tiled MMA、epilogue、Triton autotune、选型决策与引擎落点** |
| **深挖 · FlashAttention 实现与调优** | 第二部分 | **online softmax、Triton FA2 前向、split-KV decode、paged KV/GQA、数值对齐与 4k/8k 验收线** |
| **深挖 · 计算图优化与编译栈** | 第二部分 | **图捕获 vs 图优化、四类 pass、TensorRT-LLM build、torch.compile/Inductor、XLA/TVM 定位** |
| **深挖 · RDMA 与集合通信编程** | 第二部分 | **verbs 四对象、GPUDirect RDMA、NCCL ring/tree/NVLS、ALGO/PROTO、PFC/ECN、双机微基准** |
| **延伸 · VLM 推理服务：视觉 token 的成本与部署** | 第二部分 | **视觉 token 账本、encoder 部署形态、多模态缓存 L1/L2/L3、容量与成本口径** |
| **延伸 · 模型与引擎联合优化** | 第二部分 | **四个接口、KV 预算谈判、量化/投机联合验收、架构反哺、ADR 工作流** |
| **实战 · 引擎特性落地：从 patch 到上线** | 第二部分 | **选题、代码定位、接口契约、测试矩阵、性能门禁、PR 评审、灰度与回滚** |
| 深挖 · 计算通信 Overlap 实现 | 第二部分 | comm/compute 比、双流流水、NCCL comm split、双 batch overlap、三场景 map |
| 深挖 · 低比特 Kernel 与反量化融合 | 第二部分 | FP8/INT4/FP4 布局、per-group scale、量化误差传播、CUTLASS epilogue 反量化 |
| 深挖 · MoE GroupGEMM 与专家路由算子 | 第二部分 | permute→grouped GEMM→scatter、分组 GEMM 负载均衡、DeepEP 两种 mode |
| 深挖 · 图像与视频扩散模型推理 | 第二部分 | DiT 去噪成本账、CFG 2× 推导、VAE 两端开销、步蒸馏收益上界 |
| 深挖 · 新一代加速器与机架级系统 | 第二部分 | NVFP4/BlockScale、机架级 NVLink 对并行下界改写、PD 分离硬件化 |

### 5.2 延伸篇（平台必备子系统与新形态负载）

| 篇目 | 所属 | 补齐什么 |
|---|---|---|
| 延伸 · 多模态推理服务 | 第三部分 | EPD 三分离、encoder 全局缓存、视觉 token 账本、encoder 并行与多模态缓存 |
| 延伸 · 容量规划方法论 | 第三部分 | 流量画像 → 副本数四步推导、分层容量、评审模板 |
| 延伸 · 故障排查案例库 | 第三部分 | 15 个症状 → 定位命令 → 根因 → 修复 → 预防 |
| 延伸 · 安全与合规治理 | 第三部分 | 威胁模型、KV 卸载的数据残留、提示注入、审计、Guardrails 推理侧 |
| **延伸 · 多 LoRA 与适配器服务** | 第三部分 | **adapter 显存账本、multi-LoRA kernel 代价、动态加载安全边界、MoE LoRA 布局陷阱、adapter × 缓存键** |
| **延伸 · Embedding 与 Rerank 推理服务** | 第三部分 | **pooling 推理特性、bi/cross/late-interaction 三范式、端点与归一化语义、混部与容量** |
| **延伸 · 网关性能、限流与背压** | 第三部分 | **网关 CPU 瓶颈模型、分词后端、SSE 背压、限流算法谱系、网关级压测** |
| **延伸 · 计量、计费与多租户账本** | 第三部分 | **成本账 vs 计量账、三价口径、共享前缀归属、幂等去重、账单聚合与三层对账、配额与欠费** |
| **延伸 · 批处理与异步离线推理** | 第三部分 | **Batch API 语义、凑批与吞吐权衡、独立批池、成本优化清单、分片幂等与断点续跑** |
| **延伸 · 内容安全与 Guardrails 推理侧工程** | 第三部分 | **三类审核点的推理代价、级联审核的成本延迟模型、流式增量审核、误杀与漏放双评测** |
| 延伸 · Agentic 与 RL Rollout 推理 | 第四部分 | 会话亲和、上下文管理策略、权重热更新与缓存一致性 |
| 实战 · 端到端性能调优手册 | 第四部分 | 基线建立 → 瓶颈决策树 → P0–P3 优化矩阵 → A/B Guardrail → ADR |
| **延伸 · 推理评测与质量闭环** | 第四部分 | **三层评测、golden set 过拟合、judge 校准、A/B 样本量与显著性、回归门禁** |
| **延伸 · 模型发布、灰度与回滚** | 第四部分 | **版本向量、灰度策略谱系、版本 × 缓存键绑定、四组指标与自动回滚、发布清单** |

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
   → 含义：读者按 1→23 章顺序读时，每一章都薄于它引用的附录页。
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

---

## 六、写作计划与里程碑

- **阶段一（地基层，第 1–6 章）**：现代架构 + PagedAttention 原理 + 两阶段分析打底
- **阶段二（引擎层，第 7–11 章）**：多卡协同 + PD 分离 + 异构（重点章节，需实测数据支撑）
- **阶段三（平台层，第 12–17 章）**：MaaS 核心，与业界平台调研同步推进
- **阶段四（生态与实践层，第 18–23 章）**：开源调研 + 从零搭建实战 + 开放问题汇总

## 七、关键结论

本书记录的是从"会用 API"到"能造 MaaS 平台"的完整知识谱系：以**推理经济学（goodput 优先）**为价值观，以 **KVCache 一等公民**为技术主线，以**地基层 → 引擎层 → 平台层 → 生态实践层**为认知路径，培养能够打通"模型-引擎-硬件-平台"四层的大模型推理工程师。
