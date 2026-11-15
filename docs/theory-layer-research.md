# 理论基础层调研备忘（CME 295 + 计算机系统）

> 调研日期：2026-11-15。目标：为《云端大模型推理手册》新增“第零部分 · 理论基础层”，先补齐大模型算法原理，再补齐计算机系统（计算单元、内存、网络、存储、性能方法）的第一性知识。
>
> 这份文件是**写作依据**，不是正文。正文页面在 `src/pages/part0/`；本文件记录“覆盖了什么、依据是什么、与现有页面怎么分工”。

---

## 1. 调研对象与边界

### 1.1 两条线

| 线 | 回答的问题 | 对应课程/资料 | 在本书中的位置 |
|---|---|---|---|
| A · 大模型算法原理 | 模型为什么这样设计？训练、对齐、推理、智能体、评测各自在优化什么？ | Stanford CME 295 *Transformers & Large Language Models*（Autumn 2026） | 第零部分 0.1–0.8 |
| B · 计算机系统原理 | 计算、内存、网络、存储的延迟/带宽/效率由什么决定？ | Hennessy & Patterson、CSAPP、Drepper、Roofline、Tail at Scale、NVIDIA 文档 | 第零部分 0.9–0.13 |

### 1.2 与现有部分的分工

| 层 | 已有内容 | 第零部分新增什么 | 不重复什么 |
|---|---|---|---|
| 第零部分 | 本层 | 定义、公式、数量级、算法推导、系统常识 | 不写引擎源码、不写平台架构、不写具体调参 |
| 第一部分 | 第 1–6 章：架构、Prefill/Decode、KV Cache、解码、长上下文、量化 | 先修：Transformer/attention 的数学、训练与对齐、KV 账本的第一性推导 | 不重复 PagedAttention/RadixAttention 的源码与调度 |
| 第二部分 | 第 7–11 章：加速器、引擎、多卡、PD、异构 | 先修：SIMT、Roofline、内存层次、网络 BDP、存储路径 | 不重复 vLLM/SGLang 的内部实现与调优清单 |
| 第三部分 | 平台、SLO、容量、成本 | 先修：排队论、Little's Law、尾延迟、测量方法 | 不重复平台组件选型与运营 SOP |

**一句话**：第零部分给“公式与判据”，第一部分给“推理系统的成本结构”，第二部分给“引擎与硬件怎么落地”。

---

## 2. CME 295 Autumn 2026 官方大纲

来源：[CME 295 Syllabus](https://cme295.stanford.edu/syllabus/)（2026-11-15 访问）。课程为 2 units，周五 15:30–17:20，两次考试；教材为 *Super Study Guide: Transformers & Large Language Models*。

| # | 日期 | 官方主题 | 关键内容 |
|---|---|---|---|
| 1 | 2026-09-25 | Transformers | NLP 任务、tokenization、embeddings、word2vec/RNN/LSTM、attention、Transformer 架构、端到端例子 |
| 2 | 2026-10-02 | Large Language Models | Transformer 模型族、LLM 定义与架构、MoE、MHA/MQA/GQA、RoPE 及变体、上下文长度、temperature、采样 |
| 3 | 2026-10-09 | LLM training | 预训练、SFT、LoRA、偏好调优（RLHF/DPO）、reasoning、on-policy distillation（OPD 及变体）、蒸馏到小模型 |
| 4 | 2026-10-16 | RL with LLMs | 数学约定、reward design、policy gradients、局限、PPO、GRPO/RLVR、on-policy distillation |
| 5 | 2026-10-30 | LLM systems | 分布式训练、推理优化、KV caching、speculative decoding、高效 kernel、FlashAttention、硬件权衡 |
| 6 | 2026-11-06 | AI Agents | tool calling、MCP、memory/retrieval、context compaction、harness optimization、coding agents、skills/plugins |
| 7 | 2026-11-13 | LLM evaluation | LLM-as-a-judge、最佳实践与收益、偏差与陷阱、agent evaluation、benchmarks |
| 8 | 2026-11-20 | Diffusion LLMs | continuous diffusion、discrete diffusion、masked diffusion、training、inference |
| 9 | 2026-12-04 | Trending topics | 回顾、multimodality、closing thoughts |

> 讲义：`https://cme295.stanford.edu/slides/fall26-cme295-lectureN.pdf`（N=1–7）。截至 2026-11-15，L8/L9 尚未发布；0.8 的写法以官方大纲 + 一手论文（D3PM、MDLM、LLaDA）为准，并在页内标注“讲义未发布”。
>
> 2025 年版大纲作为对照：`https://cme295.stanford.edu/syllabus/2025/`。2026 版新增 AI Agents、Diffusion LLMs，并把 RL 独立成一讲。

### 2.1 覆盖矩阵（课程主题 → 页面）

| CME 295 主题 | 页面 | 覆盖方式 |
|---|---|---|
| tokenization、embedding、RNN/LSTM、attention、Transformer | 0.1 | 定义 + 公式 + 形状走查 + 复杂度 |
| 模型族、MoE、MHA/MQA/GQA、RoPE、context length、temperature、sampling | 0.2 | 架构分类 + KV 账本 + 采样分布变换 |
| pretraining、SFT、LoRA、RLHF、DPO、reasoning、distillation/OPD | 0.3 | 训练目标 + 对齐流水线 + 公式 |
| reward design、policy gradients、PPO、GRPO/RLVR、OPD | 0.4 | MDP 形式化 + 目标函数 + 算法对照 |
| distributed training、inference optimizations、KV caching、spec decoding、FlashAttention、hardware trade-offs | 0.5 | 系统桥接页：公式 + 指向 part1/part2 深挖 |
| tool calling、MCP、memory、context compaction、harness、coding agents、skills/plugins | 0.6 | 协议/上下文/循环 + 失败模式 |
| LLM-as-a-judge、biases、agent eval、benchmarks | 0.7 | 指标 + 偏差 + 统计 + 基准污染 |
| continuous/discrete/masked diffusion、training、inference | 0.8 | 三类扩散 + 目标函数 + 与 AR 的成本对照 |
| L9 trending：recap、multimodality、closing | 0.8 §8 | 多模态扩散的定位；L9 讲义未发布，只给边界 |
| 计算机系统（课程 L5 的硬件部分） | 0.9–0.13 | 单独成线，见第 3 节 |

---

## 3. 计算机系统知识地图

### 3.1 五个知识域与核心判据

| 域 | 页面 | 必须回答的问题 | 核心公式/判据 |
|---|---|---|---|
| 计算单元 | 0.9 | CPU/GPU/NPU 的并行模型差异；为什么 FLOPS 不是性能 | 算术强度 `I = FLOPs / Bytes`；Roofline `P = min(π, β·I)`；Amdahl `S = 1/((1-p)+p/s)` |
| 内存 | 0.10 | 一次访问要等多久；为什么 KV 必须在 HBM；虚拟内存如何工作 | 延迟阶梯；带宽 `B`；每 token KV 字节；`T = L + S/B` |
| 网络 | 0.11 | 一次跨机通信的固定开销与带宽上限；为什么小消息亏 | BDP `B·RTT`；`T = α + S/B`；ring all-reduce `2(N-1)/N·S/B` |
| 存储 | 0.12 | SSD/HDD/对象存储的延迟与 IOPS；页缓存与零拷贝 | `IOPS`、队列深度、`T = L + S/B`、读写放大 |
| 性能方法 | 0.13 | 怎么测、怎么比、怎么定位瓶颈 | Little's Law `L = λW`；利用率定律；M/M/1；百分位与 coordinated omission |

### 3.2 与推理系统的连接点

| 系统事实 | 理论根因 | 页面 |
|---|---|---|
| decode 是 memory-bound | 每 token 只做 O(参数) 计算，却要读 O(参数) 权重；算术强度 ≈ 2 FLOP/Byte | 0.9、0.10 |
| KV Cache 按 token 线性增长 | 每 token KV = `2 × L × H_kv × d_head × bytes` | 0.2、0.5 |
| PagedAttention 像虚拟内存 | 固定大小块 + 页表 + 按需映射，消除外部碎片 | 0.10、0.5 |
| PD 分离 / KV 传输 | 跨机 `T = α + S/B`；小页在 RDMA 上效率低 | 0.11 |
| 前缀缓存 / KV 分层 | 存储层次越往下，延迟高、带宽低；按“取回 vs 重算”决策 | 0.10、0.12 |
| 尾延迟放大 | 请求跨多个服务，P99 由最慢组件与排队共同决定 | 0.13 |
| 投机解码收益 | 用带宽换串行步数；接受率 α 决定期望 token/步 | 0.5、0.9 |

### 3.3 数字口径原则

1. **只写量级与相对关系**，不把峰值当实测；每个数字标注“峰值/有效值”“哪一代”“哪个方向”。
2. 硬件数字以 NVIDIA H100 SXM 为锚点（HBM 3.35 TB/s、BF16 989 TFLOPS、80 GB），A100/B200 只作趋势对照。
3. 延迟数字给“典型量级”，并注明“随代际、驱动、拓扑漂移”；需要精确值时给测量方法，不给假精度。
4. 所有公式先定义符号，再代入一个可复算的例子。

---

## 4. 页面清单与验收标准

| 编号 | 标题 | 文件 | 核心产出 |
|---|---|---|---|
| 0.0 | 第零部分 · 理论基础层（导言） | `part0/index.mdx` | 两条线、阅读路径、覆盖矩阵、与后续部分的分工 |
| 0.1 | Transformer 与序列建模 | `part0/transformer-and-sequence-modeling.mdx` | token→embedding→attention→block 的形状与公式；O(n²d) 复杂度 |
| 0.2 | 大模型架构、三要素与解码 | `part0/llm-architecture-scaling-and-decoding.mdx` | 模型/数据/算力三要素、模型族、MoE、GQA/MQA、RoPE、scaling law、采样；KV 每 token 账本 |
| 0.3 | 预训练、微调与偏好对齐 | `part0/pretraining-finetuning-and-alignment.mdx` | 预训练目标、SFT、LoRA、RLHF/DPO、蒸馏/OPD |
| 0.4 | 强化学习与推理模型 | `part0/rl-and-reasoning-models.mdx` | MDP、policy gradient、PPO、GRPO/RLVR、reward hacking |
| 0.5 | LLM 系统：训练与推理 | `part0/llm-systems-training-and-inference.mdx` | DP/TP/PP/EP、KV/PA、continuous batching、投机、FlashAttention、Roofline |
| 0.6 | 智能体与上下文工程 | `part0/agents-and-context-engineering.mdx` | tool calling、MCP、memory、compaction、harness、coding agent、安全 |
| 0.7 | 评测、基准与 LLM-as-a-Judge | `part0/evaluation-and-benchmarks.mdx` | 指标、judge 偏差、agent eval、pass@k、基准污染、统计 |
| 0.8 | 扩散语言模型 | `part0/diffusion-language-models.mdx` | 连续/离散/掩码扩散、训练目标、推理步数、与 AR 的取舍 |
| 0.9 | 计算单元与性能模型 | `part0/compute-units-and-performance.mdx` | CPU/GPU/NPU、SIMT、Roofline、Amdahl、GEMM/GEMV 算例 |
| 0.10 | 内存层次与虚拟内存 | `part0/memory-hierarchy-and-virtual-memory.mdx` | 寄存器→HBM→DRAM→SSD、cache、VM/TLB、NUMA、一致性 |
| 0.11 | 网络通信与集合通信 | `part0/network-and-collective-communication.mdx` | TCP/IP、BDP、拥塞、RDMA、NVLink、ring/tree、尾延迟 |
| 0.12 | 存储、I/O 与数据路径 | `part0/storage-io-and-data-path.mdx` | HDD/SSD/NVMe、IOPS、页缓存、零拷贝、GDS、KV 卸载 |
| 0.13 | 性能方法论：排队、测量与容量 | `part0/performance-methodology.mdx` | Little's Law、M/M/1、百分位、coordinated omission、基准与容量 |

### 4.1 图示清单

| 图 | 文件 | 用在哪 |
|---|---|---|
| 理论基础层总览 | `public/diagrams/part0-map.svg` | 0.0 导言 |
| Tokenization 管道 | `public/diagrams/tokenization-pipeline.svg` | 0.1 §1 |
| 注意力一次前向 | `public/diagrams/attention-flow.svg` | 0.1 §3 |
| 因果掩码 | `public/diagrams/causal-mask.svg` | 0.1 §3 |
| 多头注意力 | `public/diagrams/multi-head.svg` | 0.1 §4 |
| Transformer 层 | `public/diagrams/transformer-block.svg` | 0.1 §5 |
| 三种结构 | `public/diagrams/model-families.svg` | 0.1 §6 |
| LLM 三要素 | `public/diagrams/llm-three-elements.svg` | 0.2 §1 |
| LLM 生命周期 | `public/diagrams/llm-lifecycle.svg` | 0.3 §1 |

图片放 `public/diagrams/`，正文用相对路径（如 `../../../diagrams/attention-flow.svg`）；构建后由 Vocs 解析为 `/diagrams/...`。

### 4.2 每页的硬要求

- H1 与 frontmatter title 一致，格式 `0.N 标题`。
- 必备 H2：`功能概述`、`核心内容`、`小结`、`参考资料`（chapter profile）。
- 至少 3 个可复算公式或数量级算例；至少 5 条一手参考资料。
- 每个性能数字带口径；每个术语首现给一句大白话。
- 不写“待补”“下一轮”等过程性词语；不写裸 URL。
- 正文长度目标 160–240 行，上限 700 行。

---

## 5. 一手来源清单

### 5.1 CME 295

- [CME 295 Syllabus（Autumn 2026）](https://cme295.stanford.edu/syllabus/)
- [CME 295 课程首页](https://cme295.stanford.edu/)
- [Lecture 1 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture1.pdf)
- [Lecture 2 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture2.pdf)
- [Lecture 3 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture3.pdf)
- [Lecture 4 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture4.pdf)
- [Lecture 5 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture5.pdf)
- [Lecture 6 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture6.pdf)
- [Lecture 7 slides](https://cme295.stanford.edu/slides/fall26-cme295-lecture7.pdf)
- [Super Study Guide: Transformers & LLMs](https://superstudy.guide/transformers-large-language-models/)

### 5.2 算法论文

- [Attention Is All You Need (arXiv:1706.03762)](https://arxiv.org/abs/1706.03762)
- [BERT (arXiv:1810.04805)](https://arxiv.org/abs/1810.04805)
- [Scaling Laws for Neural Language Models (arXiv:2001.08361)](https://arxiv.org/abs/2001.08361)
- [Training Compute-Optimal LLMs (arXiv:2203.15556)](https://arxiv.org/abs/2203.15556)
- [Switch Transformers (arXiv:2101.03961)](https://arxiv.org/abs/2101.03961)
- [DeepSeekMoE (arXiv:2401.06066)](https://arxiv.org/abs/2401.06066)
- [RoPE (arXiv:2104.09864)](https://arxiv.org/abs/2104.09864)
- [LoRA (arXiv:2106.09685)](https://arxiv.org/abs/2106.09685)
- [QLoRA (arXiv:2305.14314)](https://arxiv.org/abs/2305.14314)
- [DPO (arXiv:2305.18290)](https://arxiv.org/abs/2305.18290)
- [PPO (arXiv:1707.06347)](https://arxiv.org/abs/1707.06347)
- [DeepSeekMath / GRPO (arXiv:2402.03300)](https://arxiv.org/abs/2402.03300)
- [DeepSeek-R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948)
- [FlashAttention (arXiv:2205.14135)](https://arxiv.org/abs/2205.14135)
- [PagedAttention (arXiv:2309.06180)](https://arxiv.org/abs/2309.06180)
- [LLM-as-a-Judge / MT-Bench (arXiv:2306.05685)](https://arxiv.org/abs/2306.05685)
- [Codex / pass@k (arXiv:2107.03374)](https://arxiv.org/abs/2107.03374)
- [D3PM (arXiv:2107.03006)](https://arxiv.org/abs/2107.03006)
- [MDLM (arXiv:2406.07524)](https://arxiv.org/abs/2406.07524)
- [LLaDA (arXiv:2502.09992)](https://arxiv.org/abs/2502.09992)
- [ReAct (arXiv:2210.03629)](https://arxiv.org/abs/2210.03629)

### 5.3 计算机系统

- [Roofline: An Insightful Visual Performance Model (CACM 2009)](https://dl.acm.org/doi/10.1145/1498765.1498785)
- [Amdahl, Validity of the Single Processor Approach (1967)](https://dl.acm.org/doi/10.1145/1465482.1465560)
- [What Every Programmer Should Know About Memory (Drepper, 2007)](https://people.freebsd.org/~lstewart/articles/cpumemory.pdf)
- [Computer Systems: A Programmer's Perspective](https://csapp.cs.cmu.edu/)
- [The Tail at Scale (Dean & Barroso, 2013)](https://research.google/pubs/pub40801/)
- [The Datacenter as a Computer](https://research.google/pubs/pub41606/)
- [NVIDIA H100 Tensor Core GPU](https://resources.nvidia.com/en-us-hopper-architecture/nvidia-h100-tensor-core-gpu)
- [CUDA C Programming Guide](https://docs.nvidia.com/cuda/cuda-c-programming-guide/)
- [NCCL User Guide](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/)
- [NVIDIA RDMA / RoCE documentation](https://docs.nvidia.com/networking/display/rdmavs)
- [NVMe specifications](https://nvmexpress.org/specifications/)
- [BBR congestion control (SIGCOMM 2016)](https://dl.acm.org/doi/10.1145/2934872.2959076)
- [Systems Performance (Gregg)](https://www.brendangregg.com/systems-performance-2nd-edition-book.html)

---

## 6. 风险与未决项

1. **CME 295 L8/L9 讲义未发布**：0.8 的课程细节以大纲 + 论文为准，页内显式说明；L9 trending 不单独成页，只作为 0.8 的延伸段落。
2. **课程每年调整**：大纲注明“以官方文档为准”；0.1–0.8 的“CME 295 对齐”按 2026 版写，不承诺未来学期不变。
3. **硬件数字代际漂移**：H100 锚点会在 B200/Rubin 普及后过时；页面只写“量级 + 相对关系”，并指向 `part2/latency-bandwidth-first-principles-deep-dive` 的更新方法。
4. **与 part1/part2 的重复风险**：第零部分只写“公式与判据”，实现细节一律链接；写完逐页对照 `part1/modern-architectures`、`part1/prefill-and-decode`、`part2/accelerators`、`part2/latency-bandwidth-first-principles-deep-dive` 做去重。
5. **引用可访问性**：外部链接在 2026-11 可访问；若后续失效，以论文编号（arXiv ID）作为可复查入口。
