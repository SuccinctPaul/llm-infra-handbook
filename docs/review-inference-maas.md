# 推理优化与 MaaS 内容审计报告

> 审计对象：《云端大模型推理手册》`src/pages`（182 页 / 29,233 行）
> 审计问题：① 推理优化是否覆盖业界最新方案且足够细致；② MaaS 是否包含全部所需组件（含部署组件）
> 方法：20 轮分域审计 + 跨页交叉验证 + 逐条复算；所有结论带 `文件:行`
> 日期：2026-10-24

## 0. 结论

| 维度 | 评分 | 一句话判断 |
|---|---|---|
| 推理优化 · 方案覆盖 | 8 / 10 | 2026 主流方案基本都在，缺 6 项关键机制 |
| 推理优化 · 技术深度 | 5 / 10 | 48 页里只有 4 页达到「深挖」标准 |
| 推理优化 · 数值准确性 | 6 / 10 | 8 处硬错误，3 处会让读者得出反向结论 |
| MaaS · 组件完整性 | 6 / 10 | 流量面与数据面很强，**控制面存储层几乎空白** |
| MaaS · 落地可执行性 | 7 / 10 | 设计讲得清，多个必需组件「只画了方框」 |

**总判断**：这本手册现在是一本**优秀的设计与选型参考**，但还不是一本可以「照着抄」的施工手册——凡是涉及**数字**和**命令**的地方，都需要复核。

三个最该先修的问题：

1. **两个 KV 账本页的数字自相矛盾且量级错**（`attention-family-cost-model` 的表格与自己附带的脚本差 2–512 倍；`mla-deep-dive` 的每 token 每层字节数错 32–135 倍）。
2. **`reference/metrics-api.mdx` 的 PromQL 全部缺 `vllm:` 前缀**，且含两个不存在的指标名和一个不存在的标签——读者直接复制会得到空图表。
3. **控制面没有存储层**：全仓 0 命中 Postgres/MySQL，但租户、配额、API Key、账本、审计五项全部声称「秒级生效 / 不可篡改」。

## 1. 审计方法（20 轮）

| 轮次 | 范围 | 主要手法 | 发现 |
|---|---|---|---|
| R1 | 全仓资产盘点 | 页长分布、标题承诺 vs 正文章节 | 深挖页中位数 135 行，结构性偏薄 |
| R2 | KV Cache 与注意力机制 | 公式复算 + 脚本实跑 | 2 处量级错误 |
| R3 | 调度与批处理 | 机制追查（是否有可代入模型） | chunked prefill 全书 6 处提及、0 处公式 |
| R4 | 并行策略与通信 | 通信量公式逐项验算 | 1 处误报（已否掉）、1 处漏 top_k |
| R5 | PD / EPD 与 KV 传输 | 收益判据复核 | 单步耗时口径错 6× |
| R6 | 量化与压缩 | 格式/粒度/验收三层 | 缺 FP8 block-wise |
| R7 | 投机解码 | 数学页 vs 谱系覆盖 | 数学达标、谱系滞后 |
| R8 | 编译与 kernel | V1 架构、图捕获 | 缺 piecewise graph、零开销调度 |
| R9 | 长上下文与稀疏 | DSA/NSA/SWA | DSA 8 处提及、0 处机制 |
| R10 | MoE 推理 | EP/all-to-all/EPLB | 缺容量因子与冗余专家模型 |
| R11 | 多模态/端侧/新范式 | EPD 定量、端侧 roofline | EPD 有架构无配比 |
| R12 | MaaS 总体架构与控制面 | 组件清单逐项映射 | 控制面存储层全缺 |
| R13 | 网关与接入 | 鉴权/限流/路由/流式 | 强，仅密钥管理偏弱 |
| R14 | 调度与弹性 | HPA/KEDA/节点层 | **节点自动伸缩缺失** |
| R15 | 数据面与 KV 池 | PD/LMCache/多模型 | 强 |
| R16 | 可观测与告警 | 采集/存储/告警路由 | 告警规则有，**路由无** |
| R17 | 计量计费 | 事件管道/账本/对账 | 口径强，**管道与账本无载体** |
| R18 | 安全合规与审计 | RBAC/审计/留存 | 审计无存储、留存期冲突 |
| R19 | 发布工程与用户面 | GitOps/灰度/Console/SDK | **Console 与 SDK 全缺** |
| R20 | 数值/配置/口径总核 | 官方规格对账、flag 存在性 | 8 硬错误 + 1 系统性命名错 |

## 2. 推理优化：覆盖面与深度

### 2.1 技术点覆盖矩阵

判定：**A** = 有机制+公式+边界+验证；**B** = 有机制但缺定量；**C** = 只有名词/表格行；**D** = 缺失。

| # | 技术点 | 判定 | 承载页 | 缺什么 |
|---|---|---|---|---|
| 1 | PagedAttention / 块管理 | **A** | `part1/paged-attention-source-tour` | ~~copy-on-write 的真实路径~~ 已补 §1.5（触发三条件、n>1 尾块、640 KiB 成本账） |
| 2 | RadixAttention / 前缀树 | **A−** | `part1/paged-attention-source-tour:59` | ~~树锁并发、命中率概率模型~~ 已补 §2.3（单循环串行 + 三个真实并发边界 + 树的几何级放大） |
| 3 | Continuous batching | **C** | `part1/kv-cache-management:41` | 全页 13 行，无 Orca、无空转模型 |
| 4 | Chunked prefill | **C** | `part2/prefill-optimization:33` | 6 处提及、0 处公式 |
| 5 | PD 分离 | B+ | `part2/pd-disaggregation` | 抖动模型、流水线隐藏推导 |
| 6 | KV 量化（FP8/INT4/粒度） | **C** | `part1/quantization:75` | 两段话，无粒度取舍、无误差传播 |
| 7 | KV offload / 分层 | B（在 part4） | `part4/lmcache-cost-engineering` | 命中率模型（reuse distance） |
| 8 | KV 传输（NIXL/Mooncake） | **A-**（R35 后） | `part4/kv-transfer-ecosystem` | connector 双角色/三语义 + 时延分解与逐层流水线判据已补（7.35）；跨硬件形态交接仍为开放问题 |
| 9 | 投机解码数学 | **A** | `part1/spec-decoding-math` | 谱系滞后（见 2.3） |
| 10 | TP/PP/EP/CP/DP-Attn | B | `part2/multi-gpu-parallelism` | 无 PP 气泡模型；DP-Attn 只有一行 |
| 11 | MoE 推理 | B− | `part2/moe-serving-deep-dive` | 无容量因子、无冗余专家兑换率 |
| 12 | 注意力 kernel（FA2/3） | B | `part2/kernel-deep-dive` | FA3/FA4 只有名字 |
| 13 | 稀疏注意力（DSA/NSA） | **C** | `part1/long-context:53` | 4 行表，无 indexer 机制 |
| 14 | 混合线性注意力 | **A** | `part1/hybrid-linear-attention` | 状态传输/序列化 |
| 15 | 量化格式与验收 | **A−** | `part1/quantization` | ~~缺 FP8 block-wise、校准集构造~~ 已补 §6.6（粒度账 + DeepSeek 口径 + 四条校准纪律） |
| 16 | CUDA Graph / 编译 | **A** | `part2/cuda-graph-and-compilation` | ~~缺 piecewise graph、显存成本量化~~ 已补 §4/§5（CUDAGraphMode 五档 + 图池公式与顺序） |
| 17 | 结构化输出 | **A−** | `part1/constrained-decoding-deep-dive` | ~~缺实测 μs/step~~ 已补 §3（三代实现锚点 50µs/18µs/0.65µs + 缓存外部性） |
| 18 | 多模态 / EPD | **A−** | `part3/multimodal-serving` | ~~EPD 三池配比无定量~~ 已补 §2（FLOPs 比 0.12%/7.3% + KV 才是 P/D 真负担） |
| 19 | 长上下文 | **A−** | `part1/long-context` | ~~YaRN 只有一句~~ 已补 §5.7（PI→NTK→YaRN 分组账 + 温度修正） |
| 20 | 调度（抢占/公平/SLO） | **A-**（R35 后） | `part2/scheduler-deep-dive` | deadline/准入控制数学已补（7.35）：SLO 分解、W_est 准入判据、goodput 目标函数 |
| 21 | 冷启动与权重加载 | **A-**（R31 后） | `part2/checkpoint-and-weight-loading` | GPUDirect Storage + Model Streamer 直达路径已补（7.27）；NVMe-oF/SCADA 展望未展开 |
| 22 | 语义缓存 / 投毒 | **A** | `part3/semantic-caching` | — |
| 23 | dLLM | **A** | `part1/diffusion-llm-inference` | — |
| 24 | Test-time compute（长 CoT） | **B+**（R30 后） | `part1/decoding-and-sampling` | KV/配比/取消三本账已补（7.25）；思考长尾统计仍以官方模型卡为准 |
| 25 | 端侧 roofline | **A-**（R29 后） | `part2/edge-inference` | 第 7 章重写（7.23）：roofline、量化阶梯、卸载、KV 回本带宽；tokens/J 仍缺 |

**达标（A）4 页**：`hybrid-linear-attention`、`spec-decoding-math`、`semantic-caching`、`diffusion-llm-inference`，加上接近达标的 `paged-attention-source-tour`。

### 2.2 深度不足 TOP 6（按影响排序）

| 页面 | 行数 | 问题 | 具体补法 |
|---|---|---|---|
| `part2/prefill-optimization` | 117 | 标题「专题」，正文无一个公式 | 补 `TTFT ≈ ⌈S/C⌉ × t_step`、`ITL ≈ (C+B)/B × t_step`；补 chunk 过小的反噬（CPU 固定开销 × 步数）；补与 decode 争 HBM 带宽的定量 |
| `part2/decode-optimization` | 119 | 五个杠杆与调优手册逐条重复 | 改为数值决策表：`(权重+KV)/BW` 的算例矩阵（7B/70B × H100/B200 × batch）；补 split-KV 适用判据 |
| `part2/single-gpu-tuning` | 146 | 24 个代码块、1 张表，是 `performance-playbook` 七步的复述 | 保留则必须给每步量化判据；否则合并进 playbook，只留「单卡 vs 多卡的差异项」 |
| `part1/quantization` | 154 | KV 量化只有两段 | 补 scale 粒度（K 需 per-channel / V 适合 per-token）、FP8 KV 长尾溢出、block-wise FP8 |
| `part2/collective-communication` | 145 | α-β 模型只有符号 | 代入实数：NVLink 450 GB/s / IB 200G 25 GB/s × 消息 1KB/1MB/64MB 三条曲线 |
| `part2/context-parallelism` | 114 | 判据量纲错误（见 4.1） | 改成时间不等式，补 Ulysses vs Ring 的 crossover |

**结构性原因**：`introduction/deep-dive-standard` 自己规定了六要素，但 120–160 行装不下「机制+公式+伪码+边界+验证」。要么放宽页长到 250+ 行，要么把「专题页」降级为索引页并明确指向唯一承载页。

### 2.3 2026 年缺失或滞后的方案

| 缺失/滞后 | 现状 | 为什么 2026 必须有 | 建议位置 |
|---|---|---|---|
| **DSA 机制**（lightning indexer、top-k 选择、FP8 indexer） | 8 处提及、0 处机制 | 长上下文主线方案；读者无法理解「稀疏为什么不一定省 KV」 | `part1/long-context` 扩为独立深挖 |
| **MLA 在 TP 下 KV 不切分** | 无一处说明；`inference-math-toolkit:32` 反而写 `KV/TP` | 决定 MLA 模型必须走 DP-Attention/EP 布局；这是 2026 大 MoE 部署的默认形态 | `part2/multi-gpu-parallelism:24` 那一行扩写 |
| **DP-Attention 的动机** | 一行表格定义（`:24`） | 缺「为什么」：TP 只切到 KV 头数，MLA 每卡持全量潜向量 | 同上 |
| **DCP（decode context parallelism）** | 仅作为 kernel 兼容性名词出现（`backend-compatibility:65`） | 长上下文 decode 的 KV 切分方案，vLLM 已支持 | `part2/context-parallelism` 增一节 |
| **Continuous batching 理论** | 13 行 | 引擎最核心机制，却是全书最薄的一节 | `part1/kv-cache-management:41` |
| **KV 命中率模型** | 无 | 所有「缓存省多少钱」的估算都靠拍命中率 | `part4/lmcache-cost-engineering` |
| **Test-time compute 的容量模型** | ~~无~~ 已补（R30） | reasoning 模型已是主流负载，长 CoT 反转 P/D 配比 → 见 7.25 | `part1/decoding-and-sampling:104` |
| **投机解码新谱系**（DFlash、suffix、lookahead、SpecForge） | 停在 EAGLE-3/Medusa 名字 | vLLM 已支持 n-gram/suffix/EAGLE/DFlash | `part1/spec-decoding-math` |
| **FP8 block-wise（128×128）** | 只有 MXFP4 的 32 块 | MoE 权重部署主流路线 | `part1/quantization:17` |
| **vLLM V1 架构**（零开销调度、torch.compile 静态图、piecewise graph） | `cuda-graph` 未提 V1 架构 | 决定「为什么 V1 比 V0 快」与调参方式 | `part2/cuda-graph-and-compilation` |
| **GPUDirect Storage / 权重流式加载** | ~~H2D 只写 pinned memory~~ 已补（R31） | 弹性扩容的标准做法 → 见 7.27 | `part2/checkpoint-and-weight-loading` |

## 3. MaaS：组件完整性

### 3.1 判断口径

「部署一个 MaaS 平台」≠「跑起一个推理服务」。前者需要的组件按层拆开核对，判定：✅ 有设计+配置+边界 / 🟡 只有描述 / ❌ 缺失。

### 3.2 覆盖结论

| 层 | 强（✅） | 弱（🟡） | 缺（❌） |
|---|---|---|---|
| 入口 | TLS 终止、Ingress、L4 连接工程 | GSLB | **WAF/CDN/DDoS** |
| 网关 | 限流、配额、路由、协议兼容、SSE、重试超时 | 鉴权链、密钥管理、熔断 | — |
| 治理 | — | Service Mesh、mTLS、服务发现、金丝雀 | — |
| 调度 | K8s GPU、Volcano/HAMi、队列/gang、HPA、冷启动 | KEDA | **节点自动伸缩（CA/Karpenter/裸机池）** |
| 数据面 | 引擎部署、PD 分离、KV 池、前缀/语义缓存、多 LoRA、批处理 | — | — |
| 制品 | Harbor、制品校验、量化流水线 | 模型注册表 | — |
| 存储 | Redis（KV 专用） | Redis HA、向量库 | **对象存储**、**关系型数据库**、**消息队列** |
| 可观测 | Prometheus/DCGM、Loki、OTel、Dashboard、告警规则、On-call | 长期存储、成本归因 | **告警路由（Alertmanager）** |
| 计量 | 幂等、对账、欠费降级 | 事件管道、账本存储、账单/发票 | — |
| 安全 | 内容安全、等保映射 | IdP/LDAP、RBAC、数据留存 | **审计日志存储与检索** |
| 发布 | 回滚、版本矩阵 | CI/CD、GitOps、灰度 | **多环境（staging/预发）** |
| 可靠性 | 备份分级、演练 | 容灾/多活 | **控制面状态备份** |
| 用户面 | API 文档 | 用量查询 | **Console/Playground**、**SDK**、**自助 Key 管理** |

### 3.3 P0 缺失六项（缺了就无法交付）

| # | 组件 | 为什么必需 | 建议补在哪 |
|---|---|---|---|
| 1 | **关系型数据库**（租户/配额/Key/账本/审计） | 全仓 0 命中 Postgres/MySQL。配额要「秒级生效」、账本要「不可篡改」、审计要「可查 6 个月」，全部无存储载体 → 平台层「可运营」整级是空的 | `part3/production-maas-architecture` 新增「控制面存储层」；`control-plane-api` 补持久化契约 |
| 2 | **计量事件总线** | `metering-billing:173` 只有一行「Kafka/Pulsar 等」。没有它，计费只能同步写库，网关一次抖动就是丢账或拒绝请求 | `part3/metering-billing` 增「事件管道落地」 |
| 3 | **对象存储** | 被当「理所当然」引用 20+ 次（权重分发/KV L3/日志归档/批处理中间态），零配置。缺它，冷启动预算与 6 个月留存都无法兑现 | `deploy-eng/container-and-artifacts` 并列补 MinIO 部署与 bucket 策略 |
| 4 | **节点自动伸缩** | HPA 只扩 Pod；无 CA/Karpenter → Pod 永久 Pending。自建机房需「预留池 + 上电 + 预热」SOP | `part3/scheduling-autoscaling` 增「节点层弹性」 |
| 5 | **审计日志存储与检索** | 等保三级「安全审计」项与备案的硬门槛；现在只有事件 JSON，无落库、无查询接口 | `part3/security-governance` 扩写；`deploy-eng/ops-documentation` 补「谁能查、怎么查」 |
| 6 | **Console + 自助 Key + 用量查询** | MaaS 的产品定义就是「客户自助」。现在只有一句「租户门户」，开租户/发 key/查账单全靠平台工程师 → 与全书反对的「人肉运维」自相矛盾 | 新增 `part3/tenant-portal` 或 `reference/console-api` |

### 3.4 次优先（P1）

WAF/边缘防护、Alertmanager 路由、多环境制品晋级、配置中心（`ha-dr:118` 承诺了「跨区同步、RPO 0」但没有实现载体）、模型注册表 CRD、业务 Redis 与 KV Redis 的区分（见 5.4）、SDK 与 OpenAPI 规范。

## 4. 准确性问题

### 4.1 硬错误（已逐条复算确认）

| # | 位置 | 现有 | 正确 | 影响 |
|---|---|---|---|---|
| 1 | `part1/attention-family-cost-model:61-67` vs 同页 `:41-54` 脚本 | MHA 64 GiB / GQA 16 / MLA 3.2；decode 每步 256/64/36 MiB | 按其脚本默认参数实算：**128 / 32 / 9.0 GiB**；且 `decode_read_mib` 只算了「单 token 全层」（MHA=0.5 MiB），与表中 256 MiB 差 **512×** | 页面主旨是定量对比，表格与自带脚本全不符；读者跑脚本会以为脚本错 |
| 2 | `part1/mla-deep-dive:63-68` | MHA「128+ B」/ GQA「约 64 B」/ MLA「约 8.5 B」每 token 每层 | FP16 实算：MHA(128 头×128) = **64 KB**；GQA(8 KV 头) = **4 KB**；MLA(512+64) = **1152 B** | 低 32–135 倍；与 `prefill-and-decode:77`（8B=128 KB/token → 4 KB/层）直接冲突 |
| 3 | `part1/attention-family-cost-model:28` | MLA 每 token 每层 = `2·d_c + d_R` | **`d_c + d_R`**（K/V 共享同一潜向量） | 高估 1.8×；与同页脚本 `:47`、`kv-cache-infra:136` 不一致 |
| 4 | `part3/cost-optimization:30-40` | 「70B、**单卡 H100**、FP16，每步读 140 GB ÷ 3.35 TB/s ≈ 42 ms → 24 token/s」 | 140 GB > 80 GB **装不下**；必须 TP=8 → 每卡 17.5 GB ≈ 5.2 ms | 例子前提物理不成立，倍数结论需重估 |
| 5 | `part3/cost-optimization:65-70`；`part3/prompt-cache-semantics:128` | 成本比 `(1−h)+h·d+h·w`；h\*=0.44 | 写成本应记在**未命中**侧（写的是 miss token）。`(1−h)(1+w)+h·d` → h\*≈**0.58**；若 w 含基础价则 `(1−h)w+h·d` → h\*≈**0.22**。**两种口径下 44% 都不成立**，且原式对 h 单调递增（h=1 时 1.35>1），与「命中越高越省」相反 | 缓存决策的「第一条硬判据」建立在坏模型上，且被两页共用 |
| 6 | `part2/multi-gpu-parallelism:96-111` | EP 通信量 = `tokens × hidden × 2B / EP` → 112 MB/rank/step，280 μs | MoE 每 token 走 top_k 个专家（V3 为 8）→ 每 rank **7.3 MB/层**，≈**890 MB/step**，≈2.2 ms | 少算 **8×**（= top_k）；「EP 通信占比 <20%」判据失去支撑 |
| 7 | `part2/context-parallelism:36-42` | 判据「通信量（Byte）< 计算量（FLOP）」 | 量纲不可比，必须换算成**时间**不等式 | CP 是否划算变成无法计算 |
| 8 | `reference/metrics-api:57-98` | PromQL 全用裸名（`time_to_first_token_seconds_bucket`）；`request_failure_total`；`request_success_total{slo="met"}`；`by (le, model)` | 应为 `vllm:` 前缀；失败率由 `request_success_total{finished_reason="abort"}` 派生；`slo` 标签不存在；多模型标签是 `model_name` 而非 `model` | 参考页是读者直接复制的来源，全部返回空集；且与本页「多模型必须分组」的注释自相矛盾 |
| 9 | `part1/kv-cache-management:39` | 碎片上界「从 92% 降到 0.4%」 | `1−200/2048` = **90.2%**；0.4% 只在「序列≈4096、block=16」成立，200 token 时上界是 **7.5%** | 「降两个数量级」的说法不成立（实际约 12×） |
| 10 | `part2/single-gpu-tuning:48` | `vllm bench serve --max-num-batched-tokens $budget` | bench serve 是 HTTP 压测客户端，无此参数（服务端 flag） | 「二分搜索 budget」的核心命令直接 argparse 报错 |
| 11 | `part2/gpu-sharing-primitives:307` | 输出 `instances_per_card: 8`，注「8×8=单卡 64 并发」 | 同页 `:74` 表格与 `:85` 均写 `1g.10gb`×**7** → 单卡 **56** | 页内自相矛盾，收益高估 14% |
| 12 | `part2/pd-disaggregation:73-77` | decode 单步 42 ms（140 GB ÷ 3.35 TB/s，**单卡**）→ 传输占 2.3% | TP=8 时每卡 ≈22.9 GB → **6.8 ms**/step → 传输占比 ≈**14%** | 单步耗时高估 6×、收益比低估 6× |

### 4.2 已否掉的误报（复核后不成立）

| 代理结论 | 复核结果 |
|---|---|
| `multi-gpu-parallelism:69-71` TP 通信量「重复计数 2×」，应为 8.96 GB | **不成立**。`2×64MB×7/8 = 112 MB` 是 ring all-reduce 的 `2S(N−1)/N`，其中的 2 是「reduce-scatter + all-gather」，不是「每层两次」。再 ×2 次/层 ×80 层 = 17.9 GB 正确；45 ms 与 8% 也与 400 GB/s、580 ms 自洽 |
| `accelerators:126` B200 容量「192 GB 应为 180 GB」 | **口径分歧，非错误**。DGX B200 按 8 卡 1,440 GB 报（=180/卡），GB200 NVL72 按 192/卡报。应**注明两种口径**而非改成一个 |
| `multi-gpu-parallelism:47-48` all-to-all / RS+AG 少算 2× | **半成立**：表头「每 rank 通信量」对 all-to-all 指的是单向，RS+AG 指的是单步；表述含糊而非算错。建议拆成两列（发送/合计） |

### 4.3 确认为真但影响较小的错误

- `accelerators:126` B200 的「约 2.2 PFLOPS FP8」实为 **BF16 dense**（2.25 PF）；B200 FP8 dense ≈ 4.5 PF → 低估 2× 且精度标签错位。
- `accelerators:122` 表头写「峰值算力（稠密）」，但 Rubin「50 PFLOPS NVFP4（稀疏）」、WSE-3「125 PFLOPS FP16（稀疏）」放在稠密列 → 横向不可比（**正是最该避免的稀疏/稠密混列**）。
- `part1/long-context:41` 「70 KB × 1M = 70 GiB」：实为 70 GB = 65 GiB；且用 671B/61 层 MLA 与 8B/32 层 GQA 对比，与全书「MLA ≈ 1/4」矛盾。

### 4.4 待核（需作者确认口径）——✅ 已全部核实处置（R37）

> 复核结论：5 条中 4 条在 R20–R36 期间已随页修复（capacity-planning 的 ρ=0.2 已写明两数之差、PD 配比已改「不能背比值」、connector 名已统一 `LMCacheConnectorV1` 并附排障注、pd-disaggregation 带宽已挂「不同代际实测不能并列」口径提醒、prompt-cache-semantics 全页已挂「以官方文档为准」）。唯一未动的是 accelerators 公式——见 7.38。

| 位置 | 疑点 |
|---|---|
| `part3/capacity-planning:43` | 「排队占 E2E 的 20% → ρ≈0.83」：M/M/1 下排队占比 = ρ，20% 应对应 ρ=0.2 |
| `part3/capacity-planning:93` | 「公开实践从 2P:1D 起」：与 `pd-disaggregation` 的推导方向相反（长输出场景通常 D ≥ P） |
| `part5/lmcache-cost:49`、`part3/kv-cache-infra:96` | `"kv_connector": "LMCacheConnector"`：V1 文档为 `LMCacheConnectorV1` |
| `part3/prompt-cache-semantics:52-90` | `prompt_cache_breakpoint` 等字段无法在公开文档复核，建议加「抓取日期 + 以官方文档为准」 |
| `part2/pd-disaggregation:39` | 8×400 Gbps 线速 400 GB/s、实测 190 GB/s（47%）与 4×200G 的 87% 落差过大，疑混用两代实测 |

### 4.5 口径缺失（数字可用但不可引用）——✅ 已全部处置（R20–R37）

- `part4/performance-playbook:59-70`：命中率 50–90%、「10–30% goodput」、「ITL 降 1.5–3×」、「PD +1.3–2.3×」——无硬件、无 ISL/OSL、无来源，但被 4 页反复引用。
- `part2/accelerators:194-206`：吞吐估算公式**漏了序列长度**（`kv_per_token × batch` 应为 `× batch × seq_len`），正文「几百 token/s」与代码输出（约 7,655）自相矛盾。
- `part2/moe-serving-deep-dive:124,144`：「负载比 <1.3」「batch <64–128 无可重叠」——经验值未标注。
- `reference/model-sizing-cheatsheet:101`：昇腾 910B「64 GB / 1.6 TB/s」为业界流传口径，非厂商确认。

## 5. 跨页矛盾（6 条）

| # | 矛盾 | 位置 | 建议采信 |
|---|---|---|---|
| 1 | 日志保留「30 天」 vs 合规「≥6 个月」 | `part5/observability:155` vs `delivery/compliance-and-licensing:40` | 合规。应写「热 30 天可查 + 冷归档 6 个月」，并补归档配置（当前两者都无落地） |
| 2 | 标准型网关：Envoy AI Gateway / Higress / 自研 | `part5/index:97` / `part5/ai-gateway:39` / `part3/production-maas-architecture:31` | `ai-gateway:39`（有迁移判据）。`part5/index` 把「目标态」写成「标准型」 |
| 3 | Redis 要不要持久化 | `backup-and-dr-runbook:17` vs `lmcache-cost-engineering:124` | **两者都对，缺一个区分**：KV 专用 Redis 可 `save ""`；限流/配额/幂等用的业务 Redis **必须持久化且禁用 LRU 逐出**，否则令牌桶状态被逐出 → 限流失效 |
| 4 | 权重挂载：共享 PVC vs 本地 NVMe | `k8s-gpu-production:163` vs `datacenter-architecture:55` | 后者。共享 PVC 会让多副本冷启动打满存储平面；若坚持 PVC，须显式声明必须为 local-path provisioner |
| 5 | MoE 专家对量化的敏感度 | `quantization:66`（低） vs `moe-architecture-deep-dive:89`（更敏感） | 需统一：MoE **权重**可低比特，但**路由/专家不均衡**会放大误差 |
| 6 | 目标 GPU 利用率 60–80% vs 60–70% | `inference-math-toolkit:58` vs `pd-disaggregation:101` | 统一为一个区间，并注明依赖 ρ 与 SLO |

另有一处**导航缺失**（非内容矛盾但影响可发现性）：`part3/index.mdx` 只列 26 项，实际 32 页，漏了 `production-maas-architecture`、`service-mesh-llm`、`large-scale-connections`、`multi-region`、`observability-data-pipeline`、`streaming-implementation`——恰好是落地最弱的四块。校验器未报错，说明「导言完整性」检查有盲区。

> **6 条矛盾已于 R32 全部处置**：①日志保留改「热 30 天 + 冷归档 ≥6 个月」双轨；②part5 成熟度表网关行对齐 ai-gateway 判据（Higress 起步 → 迁 Envoy AI Gateway）；③备份表拆分业务 Redis（P1 必须快照）与 KV Redis（P2 可丢）；④权重 PVC 示例补「必须 local-path、共享 PVC 打满存储平面」警告；⑤MoE 敏感度统一为「权重可低比特、不均衡放大误差、验收按组件」两页一致；⑥利用率统一为 60–70% 基准 + 平稳负载放宽到 80%，跨页互链。

## 6. 改进建议

### P0（已执行 · 2026-10-24，见 §7 执行记录）

1. ✅ 修 4.1 的 #1 #2 #3（两个 KV 账本页 + MLA 公式）——同一个物理量在全书出现 3 套数字，是可信度最大的漏洞。
2. ✅ 修 `metrics-api` 全页指标名：加 `vllm:` 前缀、换掉两个伪指标、`model` → `model_name`；与 `part5/observability:97` 的正确写法对齐。
3. ✅ 修 #5 缓存成本模型：先定义 `w` 是否含基础价，再重推 `h*`；两页同步。
4. ✅ 修 #4（70B 单卡）与 #12（PD 单步耗时）——它们直接支撑「输入比输出便宜两个数量级」「PD 收益 1.3–2.3×」两个被反复引用的结论。

### P1（已执行 · R21/R24/R32，见 §7 执行记录）

5. ✅ **6 个 P0 组件全部落地**（R21 补 5 个 + R32 补齐第 6 项的持久化契约：`control-plane-api` 新增「资源的持久化契约」节，映射资源→存储→三条纪律）。
6. ✅ **5 个技术洞全部补齐**：DSA 机制（R23）、MLA/TP 的 KV 不切分 + DP-Attention 动机（R22）、chunked prefill 公式（R24）、continuous batching 理论（R32，kv-cache-management §3.2 补「等最慢者」定量账）、KV 命中率模型（R32，lmcache-cost-engineering §9：轮数/共享前缀/前缀稳定性三因子 + token 加权合成 + 三衰减修正）。
7. ✅ **三页薄页处置完成**（以「去重 + 分工」而非物理合并）：`prefill-optimization` R24 重写为定量深挖（n*、chunk 两条代价公式）；`decode-optimization` 经 R22–R29 修补后已含 n*/goodput/专用 kernel 选型，定位为「decode 杠杆清单」；`single-gpu-tuning` 定位为「单卡检查清单」。三页与 `performance-playbook` 的分工 = 专题深挖/清单 vs 决策手册，保留独立页面以维持 60+ 处交叉链接稳定。

### P2（已执行 · R33）

8. ✅ **深挖页六要素机器门禁**：新增 **SRC-014**（标题含「深挖」的页面必须有公式/代码块 + 「边界」小节 + 验证手段，缺一 warn，见 deep-dive-standard）。首跑抓出 **34 处欠账**，已按 `--write-baseline` 机制登记进 `harness.baseline.json`（可见、计数、新增即失败）；存量欠账可按页消化。
9. ✅ **校准体系两条门禁**：① **SRC-006 常量表装牙**——`numberAllowlist` 从空表填充为 5 组高价值常量（H100 SXM 3.35 TB/s / 989 TFLOPS、有效口径 2.68 TB/s / 495 TFLOPS、DGX-2 215 GB/s、70B GQA 320 KiB/token），首跑抓出 **990 vs 989** 真冲突（`prefill-and-decode` 3 处，已修）与 8 处跨卡对比误报（收紧触发词后归零）；② 新增 **SRC-013 PromQL 白名单**——指标名必须先在 `metrics-api` 页登记，首跑抓出 **2 类真问题**：labs 两页 12 处 `vllm_`（下划线）笔误 + `gpu_` 旧指标名，5 页裸名/无 `_total` 后缀，共 10 页 21 处，全部修复并把 spec_decode 与 engine TPOT 指标补进 metrics-api 登记表。
10. ✅ **导言完整性门禁**：新增 **ARC-011**（每个 part 的 index 必须收录同目录全部页面）。首跑抓出 **20 页**未收录（part1×2 / part2×5 / **part3×6，与 2.3 审计完全吻合** / part4×5 / reference×2），已全部补录进各自导言。
- 三条新门禁（SRC-013 / SRC-014 / ARC-011）已纳入 `selftest.mjs` 植入-断言自检（teeth ✓），catalog.json 同步注册（**50 条规则**）。

### 防复发（比单点修复更重要）

- **公式可复算**：带脚本的页面，表格数字必须由脚本生成（或 CI 跑脚本对账），杜绝「表格与代码两套数」。
- **命令可执行**（✅ 已机器化 · R34，见 §7.33）：新增 **SRC-015**——`vllm serve` / `vllm bench serve` / `vllm chat` / `sglang` 命令行里的 `--flag` 必须命中 `harness.config.json` 的 `cliFlagAllowlist`（按命令上下文分组，服务端/客户端区分）。白名单共 4 组 74 项，全部逐条对到官方文档核实；新增 flag 的流程 = 先以官方 `--help` 核实、再登记。首跑即抓出 `--expert-parallel-size`（官方不存在——EP = TP × DP 自动算出，`labs/capstone-moe-serving` 的核心实验命令跑不起来，已修）与 `--eplb-config` 的非官方 JSON 字段 `rebalance_interval`（应为 `step_interval`）。
- **稀疏/稠密分列**：硬件规格表必须两列分开，禁止混列。

---

## 7. P0 执行记录（2026-10-24）

全部 4 项已执行，共改 8 页。改动原则：**每个新数字都由脚本复算过，并在页内留下可复现的算式**。

### 7.1 KV 账本（3 页统一）

| 文件 | 原来 | 现在 | 依据 |
|---|---|---|---|
| `part1/attention-family-cost-model` 总表 | MHA 64 GiB / GQA 16 / MLA 3.2；decode 每步 256/64/36 MiB（与同页脚本全不符） | MHA **128 GiB** / GQA **32** / MQA **4** / MLA **9**；单序列每步读 4 GiB / 1 GiB / 128 MiB / 288 MiB | 按同页脚本默认参数复算；`decode_read_mib` 补上漏掉的 `seq_len` |
| 同上（MLA 公式） | `2·d_c + d_R`（高估 1.8×） | `(d_c + d_R) × bytes`，并解释「无 2×」的结构原因 | K/V 共用同一潜向量 |
| `part1/mla-deep-dive` 第 4 节 | MHA「128+ B」/ GQA「64 B」/ MLA「8.5 B」每 token 每层（低 32–135×） | **64 KiB / 4 KiB / 1152 B**；整模型 128 KiB（8B）/ 320 KiB（70B）/ 68.6 KiB（V3） | 标准 KV 公式，与 `prefill-and-decode` 对齐 |
| `part1/prefill-and-decode` | 「128 KB / 320 KB / 70 KB」，单位混用 | 增「每 layer KV」列，统一为 **KiB**（68.6 KiB = 70.3 KB） | 128k 集群账本列复算吻合 |
| `part1/long-context:41` | 「70 KB × 1M = 70 GiB」 | **68.6 KiB → 68.6 GiB**；并点明「省 46%」里含层数差异，同层数下省 72% | 61 层 × 1152 B × 1M |

### 7.2 `reference/metrics-api` 全页重写

指标名逐个对照 `vllm/v1/metrics/loggers.py` 核实：

| 项 | 原来 | 现在 |
|---|---|---|
| 命名空间 | 裸名 `time_to_first_token_seconds_bucket` | `vllm:` 前缀 |
| 不存在 | `request_failure_total` | 由 `request_success_total{finished_reason="abort"}` 派生 |
| 不存在 | `{slo="met"}` 标签 | 用直方图桶占比算达标率，goodput = 达标率 × 吞吐 |
| 标签名 | `model` | `model_name`（vLLM 给每个指标都加） |
| 缓存占用 | `gpu_cache_usage_perc` | `kv_cache_usage_perc`（V1 已改名） |
| 命中率 | `hits/(hits+queries)`，分母重复计数 | `hits/queries` |

另补三个命名陷阱（Counter 源码不带 `_total`、`iteration_tokens_total` 是 Histogram 不是 Counter、`gpu_` 前缀废弃）与「上线自检三步」。

### 7.3 缓存成本模型（4 页同步）

原式 `(1−h) + h·d + h·w` 把写成本也乘到命中部分，导致成本对 h **单调递增**（h=100% 时 1.35 > 1），与「命中越高越省」相反。

```text
新模型：C(h) = (1 − h)·w + h·d        w = 含基础价的写入倍率
盈亏平衡：h* = (w − 1) / (w − d)
        w=1.25 → h* ≈ 22%    w=2.0 → h* ≈ 53%
```

原来「h\* ≈ 44%、命中 50% 反而贵 17.5%」现在变成「h\* 分别为 22% / 53%，命中 50% 省 32.5%」。同步改了 `cost-optimization`（正文 + 脚本 + 应看到什么）、`prompt-cache-semantics`、`appendix/faq` 的 Q35。

### 7.4 TP=8 前提（3 页）

| 文件 | 原来 | 现在 |
|---|---|---|
| `part3/cost-optimization` | 70B「单卡 H100」，42 ms/token → 24 tok/s | 8×H100 TP=8，5.2 ms/token → **191 tok/s**；输入输出比 150×（结论不变，前提变对） |
| `part2/pd-disaggregation` | decode 单步 42 ms、传输占 2.3%「可完全隐藏」 | 单步 **6.8 ms**、传输占端到端 5.8%；**并纠正口径**：传输对吞吐可隐藏，对 TTFT 不可隐藏（+11%） |
| `part2/multi-gpu-parallelism` | decode 42 ms；prefill 573 TFLOP ÷ 989 TFLOPS = 580 ms → 通信占 8% | decode **5.2 ms**；prefill 按 **8 卡 × 30% MFU** = 240 ms → 通信占 **19%**；跨机 IB 358 ms 超过计算本身 |

### 7.5 验证

```text
npm run check        → 182 页 / 29,411 行，error 0 warn 0
npm run check:strict → 通过
check-mdx            → 无 MDX 隐患
所有新数字           → 逐条脚本复算（MHA/GQA/MQA/MLA 四行、三模型 KV、两处 TP=8 时延、h* 两档）
```

### 7.6 第二轮执行（R21）：剩余数字错误 + MaaS 组件补全

**数字与配置（4.1 的 #6/#7/#9/#10/#11、4.3、4.4、4.5）**

| 位置 | 原来 | 现在 | 依据 |
|---|---|---|---|
| `part2/multi-gpu-parallelism` EP | 每步 112 MB、280 μs，「EP 通信占比低」 | 补 `top_k=8`：每 rank 每步 **851 MB（EP=64）**；并补带宽层级——EP=8/NVLink 13%，**EP=64/IB 107%** | 复算：`(T/EP)·top_k·h·2B·2·58层`；比值 = (2·top_k·h·F)/(A_layer·B) |
| 同上 | 「batch 越大越摊薄通信」 | **比值与 batch 无关**（字节与 FLOP 同线性）；摊薄的只是固定开销 | 同式上下同除 T |
| `part2/context-parallelism` | 判据「通信量（Byte）< 计算量（FLOP）」 | 换成时间不等式 `t_comm/t_comp = (N−1)·kv·F/(4·S·d·B)`；给出 8k/32k/128k 三档实测算例与临界序列长度（NVLink 3.8k、IB 30k） | 量纲必须为时间；临界值与经验表一致，交叉验证通过 |
| `part1/kv-cache-management` | 「碎片 92% → 0.4%，两个数量级」 | 90.2% → **3.8%（200 token）/ 上界 7.2%**，缩减 **12–24×**；并写明碎片率 ≈ 15/(16⌈L/16⌉) 与序列长度成反比 | 直算 13 块 = 208 槽 |
| `part2/single-gpu-tuning` | `vllm bench serve --max-num-batched-tokens` | 改成「重启服务端 + 客户端压测」的循环；补两个坑（服务端 flag、并发取两者较小值） | bench serve 是 HTTP 客户端 |
| `part2/gpu-sharing-primitives` | 脚本 `80 // 10 = 8` 个实例，注释「单卡 64 并发」 | 显式传 7（与表格一致）；补「HBM 切 8 片、GPC 只有 7 个」的根因；补「并发数 ≠ 吞吐，7 个实例合计算力仍是一张卡」 | 页内表格 ×7 与除法 8 自相矛盾 |
| `part2/accelerators` | B200 标「2.2 PF FP8」（实为 BF16 数值）；稠密列混入稀疏值 | B200 改 BF16 2.25 PF / FP8 4.5 PF；逐格标稠密/稀疏；补三条读表纪律（稀疏≈2×稠密、B200 190/180 两口径、SRAM 不能比 HBM） | 稀疏/稠密混列会白送一倍 |
| `part3/capacity-planning` | 「排队占 E2E 20% → ρ≈0.83」 | 排队占 E2E 的比例**就等于 ρ**，故 20% → **ρ=0.2**；0.83 对应排队占 83%；补 M/M/1 只作量级代理的边界 | 恒等式 `ρ/(1−ρ) ÷ (1+ρ/(1−ρ)) = ρ` |
| 同上 | 「公开实践从 2P:1D 起」 | 删除该经验值：P:D 必须按实测吞吐代入，跨场景可差一个数量级 | 与同页「OSL 高 → D 池大」自相矛盾 |
| `part2/pd-disaggregation` | 87 GB/s 与 190 GB/s 并列 | 补口径：线速利用率 87% vs 47%，不同代际/条件，**不可当扩容倍数读** | 400 Gb/s = 100 GB/s、8×400 Gb/s = 400 GB/s |
| `part3/prompt-cache`/`part5/lmcache-cost`/`lab*` 共 7 处 | `"kv_connector": "LMCacheConnector"` | `LMCacheConnectorV1`，并补「名字写错会直接报 connector 未注册」的排查顺序 | V1 引擎注册名 |
| `part4/performance-playbook` | 优化矩阵 4 个区间无前提、无口径 | 新增「收益成立的前提」列 + 口径块（汇总区间、非实测、可符号相反） | 4.5 口径缺失；该表被 4 页引用 |

**MaaS 组件（3.3 的 6 个 P0，已完成 5 个）**

| 组件 | 落点 | 内容 |
|---|---|---|
| 关系型数据库 | `part3/production-maas-architecture` 新增 §3.1–3.2 | 五类状态 × 一致性要求矩阵；`tenant`/`api_key`/`ledger_entry` 三张表 DDL；三条纪律（整数微元、幂等唯一键、append-only） |
| 计量事件总线 | 同页 §3.3 + `metering-billing` 回链 | 三种形态选型（Kafka / Redis Streams / PG 分区表）与代价；「试点别上 Kafka」 |
| 对象存储 | 同页 §3.4 + `deploy-eng/container-and-artifacts` 新增部署节 | 三个桶策略分离；MinIO 纠删码部署命令、只读凭证、三条验证判据 |
| 审计日志存储 | 同页 §3.5 + `security-governance` §4 回链 | 必记四要素/六类事件/留存/检索；热冷分离；「有日志 ≠ 可审计」 |
| 节点自动伸缩 | `part3/scheduling-autoscaling` 新增「HPA 管不到的那一半」 | 云上 vs 自建机房对照；扩容总时间差 5 倍；预留池 10–15% + 低谷预热；三条验收判据 |
| Console + 自助 Key | `part3/maas-architecture` 新增 §12.6 自助面 | 四个自助动作 × 缺失后果；六个最小 API；三条设计纪律（明文只返回一次、用量走聚合表、配额与限流同源） |

顺带修掉 `maas-architecture` 的重复编号（两个 `12.6`），全页重排为 12.1–12.9。

### 7.7 验证（R21）

```text
npm run check        → 182 页 / 29,716 行，error 0 warn 0
npm run check:strict → 通过
check-mdx            → 无 MDX 隐患
新增数字             → r21_verify.py 复算（EP 三种形态、CP 六格、碎片三档）
```

### 7.8 仍未处理

- **11 项缺失机制（2.3）已全部补齐**（R22–R31）：MLA 在 TP 下 KV 不切分 + DP-Attention 动机（7.9）、DSA lightning indexer（7.11）、chunked prefill 定量模型（7.13）、EP 冗余专家兑换率（7.15）、PP 气泡模型（7.17）、KV 量化粒度（7.19）、FA3/FA4 与 decode 转折 batch（7.21）、端侧 roofline（7.23）、test-time compute 容量账（7.25）、冷启动 GPUDirect 与 Model Streamer（7.27）。**后续待办：三页薄页合并、两条机器门禁、6 条跨页矛盾核对。**
- ✅ 上述三项后续待办已于 R32 处理完毕（见 7.29），P0/P1 两大级全部清零；**剩 P2：两条机器门禁 + part3/index 导言完整性检查**。

### 7.9 第三轮（R22）：MLA 与 DP-Attention

这一轮把 7.8 里的第一条（"MLA 在 TP 下 KV 不切分"）从一个论断补成了可代入的模型，并顺手抓出**四处同源错误**——它们都源于把 "KV ÷ TP" 当成了普适公式。

#### 核心公式

```text
副本份数 r = max(1, TP / h_kv)
每卡实占   = 集群 KV × r / TP
```

- MHA（h_kv=32）/ GQA（h_kv=8）在 TP=8 时 r=1，KV 正常摊薄；
- MQA / MLA 的 h_kv 都是 1，TP=8 时 r=8，**每卡存全量**。

量化后果（DeepSeek-V3、128K 单请求）：每 token 68.6 KiB × 131,072 = **8.6 GiB**；TP=8 下 8 张卡各存 8.6 GiB，集群 68.6 GiB 只服务 1 个请求；改按请求切则每卡 1.07 GiB。

#### 四处同源错误

| 位置 | 原文 | 问题 |
|---|---|---|
| `part1/inference-math-toolkit` §2 | `T ≥ (权重/TP + KV字节/TP)/带宽` | KV 项跟着 ÷TP，MLA 上直接算错 8 倍 |
| 同页 §3 | 单请求 KV 公式无 MLA 变体 | 并发上限高估 |
| 同页 §7 脚本 | `memory_budget` 只支持 GQA | 无法验证 MLA 场景 |
| `part4/vllm-production-deploy` §4 | "并发上限 ≈ 单卡 KV 池 × 卡数 ÷ …" | "× 卡数"对 MLA 不成立 |

#### 改动清单

| 文件 | 改了什么 |
|---|---|
| `part1/mla-deep-dive` | 新增 §5（85 行）：冗余系数表、128K 实算、DP-Attention 四步流水与三条代价、DCP 交错切分与集合通信次数（`ag_rs` 3 次 / `a2a` 2 次、上限 `TP/h_kv`）、五情形决策表；原 §5–§7 顺延为 §6–§8 |
| `part1/inference-math-toolkit` | §2 换成「权重 ÷TP、KV 按副本份数」双轨公式 + 三种切法表；§3 补副本系数；§7 脚本重写为 `kv_per_token` / `per_card_kv` / `budget` 三函数，支持 `head` / `request` / `token` 三种切法并**实跑对齐输出**；§8 速查表新增一行 |
| `part1/attention-family-cost-model` | 新增 §2.3「TP 之后每卡还剩多少」：四种架构 TP=8 每卡实占对照（MHA 16 / GQA 4 / MQA 4 / MLA **9** GiB）——MLA 在 TP 下反而贵于 GQA，4 倍优势被复制吃光；§4、§7 同步 |
| `part2/multi-gpu-parallelism` | 新增 §9.5「DP-Attention：MLA 为什么不走 TP」；修正三处：all-gather 的对象是 hidden state 不是 KV、自检问题判据（原写"TP 通信成瓶颈"，实测 decode all-reduce 仅占 0.2%）、MLA 分支指向 DP-Attention；9.5/9.6 顺延 |
| `part2/moe-serving-deep-dive` | §4 拆成 4.1（为什么必须 DP）/ 4.2（四步流水）/ 4.3（三个代价表） |
| `part2/context-parallelism` | §3 decode 段改写（CP 是容量牌不是算力牌）；§6 引擎表补 vLLM `-pcp` / `-dcp` 两个真实参数；§8 决策清单与小结同步 |
| `part2/deployment-topologies` | §2.2 补层内流水与"为什么不用 TP" |
| `reference/model-sizing-cheatsheet` | §5 补 MLA 行；§6 补"总量下限 ≠ 能切开"的口径警告；§7 常见错误补一行；§1 检查清单 |
| `part4/vllm-production-deploy` | §4 的「× 卡数」加 MLA 例外说明 |
| `appendix/cheatsheets` | 卡片 6 补 MLA 两行 |

#### 关键结论（可直接引用）

- **MLA 的 4 倍 KV 优势在 TP 下会被原样还回去**：TP=8 时 MLA 每卡 9 GiB > GQA 每卡 4 GiB。所以"MLA 省显存"必须以"KV 能被切开"为前提。
- **DP-Attention 的真实动机是 KV 复制，不是通信**。decode 的 TP all-reduce 在 80 层 70B 上只占单步的 0.2%，不可能成为瓶颈；这条判据原先写错了。
- **DP-Attention 与 DCP 分工**：前者解决"很多请求"（按请求切，要求请求数 ≥ DP 度），后者解决"一个请求很长"（按 token 切，上限 `TP/h_kv`）。两者正交，可叠。

### 7.10 验证（R22）

```text
npm run check        → 182 页 / 29,964 行，error 0 warn 0
check-mdx            → 无 MDX 隐患
npm run build        → 通过，产物含新增章节（llms-full 命中 5 处 max(1, TP / h_kv)）
脚本实跑             → inference-math-toolkit §7 代码块逐字执行，输出与正文一致
                       （70B GQA TP=8 每卡 16.3+10.0 GiB / 每卡 382 并发；
                        671B MLA 32 卡：按头切集群 6 条、按请求切 192 条，差 32 倍）
```

### 7.11 第四轮（R23）：DSA lightning indexer

第二块内容：`DSA` 在全仓被提及 8 处（`modern-architectures` 1.6、`long-context` 5.4、`mla-deep-dive` 选型表、`backend-compatibility` 稀疏 MLA、`faq` Q19、`glossary`、`paper-readings`、`hybrid-linear-attention` 开篇），**机制 0 处**——只有一行"NSA 的生产化演进"。

#### 新建页面

`part1/sparse-attention-deep-dive.mdx`（约 190 行，sidebar 1.22），八个小节：

| 节 | 补了什么 |
|---|---|
| 1 两种稀疏两本账 | 结构化 vs 内容稀疏；内容稀疏多一个"选择器"，判据是选择器成本必须远小于省下的计算 |
| 2 NSA 三条通路 | 压缩 / 选择 / 滑窗 + 门控合并；块大小与硬件对齐；9.0×/6.0×/11.6× 是训练+推理混合指标，不能当 serving 加速比 |
| 3 DSA 两层计算 | indexer 公式 `I(t,s)=Σ_j w_{t,j}·ReLU(q_j·k_s)`；**k_s 只有一份 128 维**（不在求和号内，这是它便宜的原因）；top-k=2048；挂在 MLA 上按 MQA 组织，选中项只搬一次 |
| 4 定量 | decode 每步字节账；**加速比上限 = d_kv/d_i = 576/128 = 4.5×**；L≈9k 是开关阈值 |
| 5 显存 | 索引器 K 额外 128 B/token/层 → +11%（对 FP16 主 KV）/ +22%（对 FP8）；"稀疏省显存"是错的 |
| 6 工程影响 | 前缀缓存的选择集不能缓存、PD 传输 +11~22%、大 batch 随机 gather、短上下文负收益、与投机解码叠加需实测 |
| 7 引擎与验收 | ITL 斜率、短上下文不退化、**召回率**（错了不报错） |
| 8 NSA vs DSA | 六维对照表 |

#### 两个新结论（可直接引用）

- **DSA 不是把 O(L²) 变成 O(L)**：核心注意力降到 O(Lk)，但索引器是 O(L²)（prefill）/ O(L)（decode 每步）。总量仍是二次，降的是系数（约 1/9：64×128 vs 128×576）。
- **加速比有硬上限 `d_kv / d_index`**，同精度下 4.5×。因为两支都是 O(L)，比值只由维度决定——这解释了为什么收益是"几倍"而非"数量级"。

#### 同步改动

| 文件 | 改动 |
|---|---|
| `vocs.config.ts` | 侧栏在 MLA 深挖后插入新页 |
| `structure.md` | 5.1 深挖篇表格补一行 |
| `part1/index.mdx` | 深挖篇导航表补一行 |
| `part1/long-context` | 5.4 表 DSA 行改成机制描述 + 回链；**顺手修掉 `--context-parallel-size`（不存在的参数）→ `-pcp` / `-dcp`** |
| `part1/modern-architectures` | 1.6 DSA 条目从一句话扩成机制摘要 + 回链；补"多存一份索引器 K" |
| `part1/mla-deep-dive` | 选型表回链 |
| `appendix/faq` | Q19 补"短于 8k 不开"的判据与回链 |
| `part4/paper-readings` | DSA 条目回链 |

### 7.12 验证（R23）

```text
npm run check        → 183 页 / 30,125 行，error 0 warn 0
npm run check:strict → 通过
check-mdx            → 无 MDX 隐患
npm run build        → 通过，dist/public/assets/md/part1/sparse-attention-deep-dive.md 已生成
```

> 本轮首次跑 check 时被 SRC-010 拦下（H1「深挖：稀疏注意力——从 NSA 到 DSA」与 frontmatter title 不一致），改写 H1 后通过——这类"标题漂移"正是门禁该管的事。

### 7.13 第五轮（R24）：chunked prefill 的定量模型

第三块内容：`prefill-optimization` 原页只有一句"T 大 → TTFT 好、ITL 差"，**没有任何可代入的式子**，而 chunked prefill 是全仓被引用最多（22 处）的调度机制。这一轮把它补成模型。

#### 统一模型：一步的时间由两项取 max

```text
t(n) = max( 2·P_active·n/F_eff ,  W_bytes/Bw_eff )     n = B + C
脊线  n* = P_total·bytes·F_eff / (2·P_active·Bw_eff)
```

H100 8B FP16 实算：带宽地板 5.97 ms、**n\* = 185 token**（交叉验算 t(185) = 5.97 ms 两式相等）。三个派生结论：

- **精度不变量**：FP8 算力翻倍 × 权重字节减半 → `n*` 仍是 185，只有地板降到 2.99 ms。
- **MoE 脊线右移 18 倍**：V3（总 671B / 激活 37B，FP8）`n* = 3348`——带宽项读全部参数、算力项只按激活参数算。
- **长上下文对 chunk 更宽容**：KV 读取把带宽地板抬高，`n*` 右移（已写成页面里的口径注）。

#### 两条设计公式（本轮的核心产出）

```text
TTFT / TTFT_opt = max(n*, B+C) / C           → 1 + B/C（大 C 时）
ITL  / ITL_base = max(n*, B+C) / max(n*, B)  → (B+C)/n*（越过脊线后）
```

#### 实算出的四个结论

| 结论 | 数字 |
|---|---|
| 大 chunk 的 TTFT 收益迅速饱和 | 768 → 8192（10.7 倍）TTFT 只降 7%（285→266 ms），ITL 涨 10 倍（4.3×→44.6×） |
| 反解 ITL SLO 得到 chunk 上限 | `C_max = SLO·F_eff/(2P) − B`；30 ms SLO、B=32 → **C ≤ 896**，默认 8192 是它的 9 倍 |
| 低并发对 chunk 更敏感 | 同一个 C=2048：B=1 时 ITL 11.1×、B=512 时 5.0×、B=2048 时 2.0× |
| 脊线以下完全不伤 ITL | C ≤ n\*−B（153）时放大 1.0×，代价全在 TTFT（1.21×）——"切小一定伤 ITL"不成立 |

#### 二次项占比（顺手定量，并修掉一处旧错）

prefill FLOPs = `2·P_active·S` + `2·L·(d_qk+d_v)·S²`，交叉点 `S* = 2P/(2L(d_qk+d_v))`：

| 模型 | S\* | 8k | 32k | 128k |
|---|---|---|---|---|
| Llama-3.1-8B | 30.5k | 21% | 52% | 81% |
| Llama-3.1-70B | 53.4k | 13% | 38% | 71% |
| DeepSeek-V3（MLA） | 14.8k | 36% | 69% | **90%** |

由此修掉 `long-context` 的一句旧错：「128k 与 32k 相比 FLOPs 是 16 倍」——16 倍只是**注意力项**，总 FLOPs 约 10 倍（注意力占比 52%→81%）。同时得到 V3 交叉点更低（14.8k）的原因：MoE 每 token 只算 37B 激活参数，一次项小，二次项提前主导——这正好解释了 DSA 为什么出现在 V3.2。

#### 改动清单

| 文件 | 改动 |
|---|---|
| `part2/prefill-optimization` | 110 → 250 行重写：§1 两步 max 模型与脊线、§2 二次项占比与 S\*、§4 chunked prefill 定量（两公式 / 代价曲线 11 行 / SLO 反解 / 三个反直觉结论）、§7 TTFT 下界表、§8 两点定标法（用两次测量反解 F_eff、Bw_eff、n\*） |
| `part2/scheduler-deep-dive` | §4 预算表重写：点明 `C = T − B`，补两条公式与"**预算就是 ITL P99 的硬上界**" |
| `part2/decode-optimization` | §7 抖动排查第 2 条补放大倍数公式与"先确认毛刺不是 prefill 造成的" |
| `part1/long-context` | 修正 16 倍的说法，改为"注意力项 16 倍 / 总 FLOPs 约 10 倍" + 回链 |
| `part1/prefill-and-decode` | §2.2 结论补一句把 Roofline 推进到"混合步"的桥 |

### 7.14 验证（R24）

```text
npm run check        → 183 页 / 30,292 行，error 0 warn 0
check-mdx            → 无 MDX 隐患
脚本实跑             → /tmp/wb_chunk.py 逐项输出，正文数字逐字取自该输出
                       （n*=185 / 地板 5.97ms / 3348 / 44.6× / 896 / 4.99e6·S² …）
```

> 建模时抓到两处自己的错：FP8 的 `n*` 第一版算成 92（忘记 FP8 算力翻倍），V3 的注意力系数第一版按 `4·L·d` 代入 `d = d_qk + d_v` 而重复计数（应为 `2·L·(d_qk+d_v)`）。两处都靠"拿第二个式子交叉验算"抓回——这也说明本页值得保留交叉验算那一行。

### 7.15 第七轮（R25）：EP 冗余专家的兑换率

第四块内容：`moe-serving-deep-dive` §3 里"冗余专家"只有一行"用显存换均衡"，没有任何可判定的量。本轮把它拆成四个可算的问题。

#### 一、重排的天花板（新结论）

```text
ρ_floor = max( 1 , f_max/(F/G) , ⌈s⌉/s )  ≈  max( 1 , 偏斜倍数 / 每卡槽位数 )
有效算力 = 1/ρ
```

| 配置 | 槽位 s=E/G | ρ_floor（4.1× 偏斜） | 贪心实测 |
|---|---|---|---|
| EP32 | 8.00 | 1.000 | 1.063 |
| EP144 | 1.78 | **2.305** | 2.305（正好等于解析下界） |

这是全轮最有价值的一条：**EP 度一选，负载均衡的上限就定了**。EP144 每卡只放 1.78 个专家，最热专家 4 倍偏斜就足以把 ρ 钉在 2.3×，任何重排都救不回来。

#### 二、冗余只能按晶格买（新结论，并解释了三组公开数字）

```text
每卡槽位必须一致 → (E + R) % G = 0 → R ≡ −E (mod G)
```

| 公开配置 | E | G | 最小 R | 槽/卡 | 官方描述 |
|---|---|---|---|---|---|
| V3 prefill | 256 | 32 | 32 | 9 | 每卡 9 路由 + 1 共享 |
| V3 decode（18 节点） | 256 | 144 | 32 | 2 | 每卡 2 路由 + 1 共享 |
| V3 decode（40 节点） | 256 | 320 | 64 | 1 | 64 卡只放冗余与共享 |

"32 / 32 / 64"这三个看起来随意的数字，是这条约束的最小解。

#### 三、兑换率（新结论）

| EP | R | 槽/卡 | ρ | 有效算力 | 显存增量 | 每 GiB 买回 |
|---|---|---|---|---|---|---|
| 32 | 0 → 32 | 8 → 9 | 1.063 → 1.009 | 94.1% → 99.1% | +2.4 GiB | 2.1 pp |
| 144 | 0 → 32 | 1.78 → 2 | 2.305 → 1.020 | **43.4% → 98.0%** | +0.5 GiB | **103 pp** |

同一份负载、同样的 +12.5% 专家显存，**EP144 的兑换率是 EP32 的 50 倍**；而且两边都在第一档到顶（EP32 再从 32 加到 256，多花 16.7 GiB 只多 0.7 个百分点）。

#### 四、三条边界

1. **带宽受限时 token 不平衡几乎免费**：decode 每专家 ≤256 token，专家 GEMM 脊线是 92 token（FP8/H100）——落在带宽侧时单卡耗时由"读几个专家"决定。所以 EP144 的 R=32 首要作用是**消除 12.5% 的槽位取整失衡**，不是平衡 token。
2. **两类不平衡要分开治**：官方拆成 prefill / decode / EP 三个 balancer，前两个治 attention 与 KV（请求路由），第三个才治专家热度（复制与重排）。
3. **动态冗余兑换率极差**：16 槽/卡相对 9 槽多花 16.7 GiB/卡（占 80 GB 卡的 21 个百分点），换 ρ 从 1.03 到 1.00——解释了它为何仍是探索项。

#### 顺手修的两处

| 位置 | 问题 |
|---|---|
| `moe-serving-deep-dive` §4、`multi-gpu-parallelism` §9.8、`deployment-topologies` §2.2 | 把"decode EP144 / 18 节点"当成唯一口径；V3 技术报告 §3.4 是 EP320 / 40 节点。已改为双口径并注明"引用必须带节点数" |
| `moe-architecture-deep-dive` §6 | 原写"实测可差 2×"（无来源）；改为可推导的 `偏斜 ÷ 槽位数`，并补 SRC-011 要求的口径注 |

### 7.16 验证（R25）

```text
npm run check / check:strict → 183 页 / 30,376 行，error 0 warn 0
脚本实跑                     → /tmp/wb_eplb.py：贪心装箱（每卡槽位等量）复现解析下界 2.305
交叉校验                     → 单专家 58×3×7168×2048×1B = 2.38 GiB，与 vLLM 文档"V3 每卡一个冗余专家约 2.4 GB"吻合
                               (256+32)/32=9、(256+32)/144=2、(256+64)/320=1 三式与三份公开描述逐字对上
```

### 7.17 已处理：PP 气泡模型（R26）

`multi-gpu-parallelism` 新增 9.6（约 130 行），原 9.6/9.7 顺延为 9.7/9.8。PP 此前只在两处表格里有"容忍气泡"四个字，全仓无任何模型。

**核心结论（都可复算）**

| 账 | 结论 | 数字（70B BF16 / 8×H100 / MFU 30%） |
|---|---|---|
| 气泡 | 两种形态必须分开：有界批 `M/(M+P−1)`、持续流 `min(1, M/P)`；90% 要 `M ≥ 9(P−1)` | P=8 要 63 个微批，99% 要 693 个（工程上不可能） |
| 延迟 | `ITL_PP = max(2·P_act·b/F_eff, W/Bw)` —— **P 从公式里消失** | 地板 41.8 ms vs TP 的 5.22 ms，差 8×，加多少级都压不下去 |
| 吞吐 | 上限相同（`P·F_eff/(2·P_act)` = 16.95k），但 PP 要 P 倍在途 token | PP 要 5607 在途才能拿到 TP 的 90% 吞吐，每卡 KV 涨 63×（GQA） |
| 通信 | `2L(N−1)/N`，与层数成正比、与 batch 无关 | 140×（L=80/N=8）；107×（V3 L=61） |

**三条反直觉结论**

1. **PP 不是容量工具。** 按层切 KV 得到的 1/P，被 WIP ×P 原样还回去；MLA 上恰好打平（TP 那边 `r = TP` 每卡本来存全量）。所以"MLA 的 KV 切不动就上 PP"是错的，PP 只是不比 TP 更差——这是对 9.5 结论的补强而非反驳。
2. **"PP 吞吐上限与 TP 相同"只对纯计算成立。** NVIDIA 公开的 405B FP8 数据里，最大吞吐 PP 764 vs TP 506（1.5×）——模型解释不了这一条，厂商给的机制是有效带宽：TP 的 all-to-all 让每卡对着 7 个邻居（各分到约 1/7 fabric），PP 只对 2 个邻居、连接宽 3.5×。页面把这一条如实标成"模型解释不了"。
3. **判据是互联，不是模型大小。** vLLM 官方三条 PP 用法（跨机 / 层数不均分 / 节点内无 NVLink）的共同点都是互联带宽不够；单机 NVLink 域内 PP 没有理由。

**顺手修正的两处**

| 位置 | 问题 |
|---|---|
| 9.2 结论句 | "TP 的通信开销在 decode 里可以忽略（0.2%）"只在 `B=1` 成立。越过脊线后通信/计算比是与 batch 无关的常数 **19%**（B=1024：通信 11.7 ms / 单步 60.4 ms），与 prefill 的 19% 同源 |
| 9.5 自检表 | 同一句"0.2%"被复用到 DP-Attention 判据里，已补 batch 前提 |

**新发现的口径冲突（已显式标注而非隐藏）**：`n*` 在本页（30% MFU + 峰值带宽）是 **89**，在 `prefill-optimization` 4.1（50% MFU + 80% 有效带宽）是 **185**。同一条公式 `n* = bytes·F_eff/(2·Bw)`，差别只是两个假设。页面把两处并排列出并说明来源——这正是 P2 待办里"同一物理量全仓唯一取值"门禁要抓的类型，目前靠人工标注兜住。

### 7.18 验证（R26）

```text
npm run check / check:strict → 183 页 / 30,510 行，error 0 warn 0
脚本实跑                     → /tmp/wb_pp.py：气泡表、ITL 地板、WIP/KV 对照表、通信比值、V3 16 卡案例
交叉校验                     → ITL_PP 地板 W/Bw = 140GB/3.35TB/s = 41.8 ms 与 9.2 的 5.2 ms 同源（峰值带宽口径）
                               n* = 2×296.7e12/(2×3.35e12) = 88.6 → 取 89，与 4.1 的 185 差 2.08×
                               = (0.5/0.3)×(3.35/2.68)，即两个假设之比，公式本身一致
                               V3 16 卡：TP16 通信 269 ms / 计算 31.9 ms = 8.4×；改 TP8+PP2 端到端 144 ms
```

> 本节初稿曾把「PP 每 rank 通信量」写成 1S（比值 280×），复核后改为中间 stage 的 2S（比值 140×）——`2L(N−1)/N` 才是可引用的解析式。

### 7.19 第八轮（R27）：KV 量化粒度

第六块内容：全仓对 KV 量化的表述都停在"FP8 KV 省一半"（12 处），唯一讲机制的 `quantization` 6.5 只有 6 行，且把"长上下文掉精度"的原因写成"误差被稀释"——方向是错的。这一轮把 6.5 从 6 行扩到 130 行。

#### 四条可引用结论

1. **元数据账**（h_kv=8、d=128，每 token 2048 元素）：per-tensor/per-head 是 O(1)（按层摊薄，≈0），per-token 是 O(L)（+0.25 bit/元素），组 32 是 +1.00 bit/元素，而"每个 (token, 通道) 一个 scale"是 +32 bit/元素——**4 bit 会变成 36 bit，比 FP16 还大**。所以 KV 语境里的 per-channel 只能读成"沿通道分组、组跨若干 token"。
2. **KIVI 的 2 bit 实际是 3 bit**（32 元素摊 32 bit 元数据 = 1 bit/元素），压缩 5.3× 而非 8×；4 bit 是 5 bit、3.2×。原 `kv-compression-and-eviction` 的表格没有这一层，已补。
3. **8 bit 不需要粒度，4 bit 除了粒度什么都不剩**：合成实验（4 种子）FP8 四种粒度全在 0.01–0.07%；INT4 从 6.5%（per-tensor）到 1.6%（组 32），差 4 倍。原因在动态范围（E4M3 约 15 位 vs INT4 的 16 个电平），不在尾数位。
4. **K 与 V 的最优粒度不同**：K 的 per-channel 2.2% 优于 per-token 3.5%；V 的 per-token 1.3% 优于 per-channel 2.8%——KIVI 的非对称设计正是这两行的产物，机制是"离群按通道持续"与"离群按 token 聚集"。

#### 推翻了一处常见说法

原文与多处二手资料都写"K 的误差更危险，因为 softmax 会指数放大它"。等误差注入实验否掉了这条：给各向同性的 K 与 V 注入同样的逐元素相对误差，输出误差 1:1 传递（5%→4.8%/4.9%、10%→9.8%/9.8%、20%→19.9%/19.7%）。**K 更贵是因为它更难被量化到同一误差水平，不是误差被放大**——这个区分直接改变优化预算：该改 K 的粒度，而不是整体升位宽。

#### 两条隐藏约束（本轮最有工程价值的部分）

- **流式写入必须整组对齐**：K 的 scale 沿 token 轴分组，要等 32 个 token 到齐才能定；逐 token flush 会让每组只剩 1 个元素（min == max），量化退化为无损、压缩率归零。decode 每步只来 1 个 token，所以**没有残差窗口，per-channel 的 K 量化在 decode 上跑不起来**。
- **RoPE 会抹掉通道离群**：RoPE 按位置旋转通道对，把持久离群摊平，per-channel 的前提消失。KVQuant 因此选择在 RoPE 之前量化 K，代价是反量化后还要按位置施加旋转，且 pre-RoPE 与 post-RoPE 的 KV 不能混存。

#### 顺带纠正的工程预期

vLLM 当前 FP8 KV **不融合反量化**，官方文档明确"没有时延收益"——显存减半、并发翻倍，但单步 ITL 基本不变。这与"decode 带宽受限，字节减半时延减半"的直觉相反，已写进 `long-context` 5.6、`performance-playbook` P1 行与 `engine-config-dictionary`。另外 `--kv-cache-dtype fp8` 默认 scale 全为 1.0（"能跑"不是"校准过"），三档校准（无 / `--calculate-kv-scales` / llm-compressor 数据集）已补进配置表。

### 7.20 验证（R27）

```text
npm run check / check:strict → 183 页 / 30,643 行，error 0 warn 0
脚本实跑                     → /tmp/wb_kvquant.py（粒度×位宽误差矩阵、效率前沿、残差窗口代价）
                               /tmp/wb_kvquant3.py（4 种子复核，排序不变）
                               /tmp/wb_kvquant2.py（各向同性等误差注入）
交叉校验                     → 组 32 的元数据 256 B/token ÷ 1024 B(4bit 数据) = +25% = 4→5 bit
                               与 KIVI 报告"4 bit 实际 5 bit、3.2×"一致
                               残差窗口 (R/L)(1−4/16)：L=2048 → 4.7%，与脚本输出一致
```

> 建模时抓到两个自己的错：FP8 的满量程缩放第一版写反（`×448` 应为 `÷448`），导致全部值落进次正规区、误差虚高到 77%；等误差注入第一版按 Frobenius 范数加噪，被 V 的 2% 离群行支配，结论失真。两处都靠"先看数是否说得通"抓回。

### 7.21 第九轮（R28）：FA3/FA4 与 decode 的转折 batch

`kernel-deep-dive` 原本只有 FA2 级别的分块与 online softmax，FA3/FA4 在全仓只是"名字"（各出现 1–3 次，无机制）。第 2 章从 24 行重写为约 190 行，分为六个小节。

**建起来的定量账**

| 账 | 结论 | 用途 |
|---|---|---|
| 四代绝对吞吐与利用率 | 120 / 225 / 740 / 1613 TF/s，利用率 38% → 72% → 75% → 72% | 利用率四代都不动，说明每代把"分子与难题"一起换掉了 |
| `exp / GEMM = TC_rate / (4·d·SFU_rate)` | H100：d=64 → **104%**、d=128 → 52%、d=256 → 26%；B200：**189% / 94% / 47%** | 解释 FA3 为何要做异步重叠、FA4 为何必须把 exp 搬离 SFU |
| SMEM 预算（Br=Bc=128，BF16） | d=256 时单缓冲 192 KB、K/V 双缓冲 **320 KB > 228 KB** | 解释"head_dim=256 要求 block_size=128"这条后端约束 |
| `AI = B × (h_q/h_kv)` | 转折 batch：MHA 295、GQA 4:1 **74**、8:1 **37** | 判定 decode 是不是带宽受限，决定该不该谈 kernel 代数 |
| 重缩放期望次数 `H(n)−1` | L=32k → 5.1 次 / 256 块 → 可跳过 **98%** | 与 FA4 自报的"约 90%"对上（他们留了阈值余量） |
| 分块访存比 `2·Br/d` | Br=128、d=128 → 2×；Br=256 → 4× | 纠正"FA 是数量级改善"的误读——是常数因子 |

**两条推翻常见预期的结论**

1. **FP8 注意力不是"免费翻倍"**：论文脚注写明只有 `head_dim = 64` 时 FP8 领先，128/256 无因果掩码时持平、**有因果掩码时落后**——而推理 prefill 永远带因果掩码。同时把"FP8 KV"与"FP8 注意力"做成对照表：前者省显存不省时延，后者省算力但受 head_dim 限制，二者量化对象不同。
2. **换 FA4 不会让 decode 变快**：FA 改的是算术组织，不改"要读多少字节"。FA4 在服务侧的收益形式是"同显存下能开更大 batch / 更长上下文"，不是"同一 batch 的 ITL 变短"。

**顺带说明的一处机制（标注为推断）**：FP8 在 d=64 领先、d≥128 持平的机制，论文只给了现象；本页归因于 FP32 累加器宽度带来的寄存器压力与 FP8 操作数布局约束，并明确标注这是推断而非论文结论。

### 7.22 验证（R28）

```text
npm run check / check:strict → 183 页 / 30,823 行，error 0 warn 0
脚本实跑                     → /tmp/wb_fa.py（利用率、exp/GEMM、SMEM 预算、AI 转折点、重缩放跳过率）
交叉校验                     → 4269/(4·128·16)=52%、7737/8192=94%，与正文两行公式逐位一致
                               (256+32) 类晶格核对不适用；SMEM 64+64+64=192 KB、×2−Q=320 KB 手算一致
```

> 本轮踩到一个自己造的坑：`part2/index.mdx` 的表格行被误改成不带换行，导致两行合并成一行。`check` 不会报（仍是合法表格行，只是少一行），靠肉眼比对 sed 输出才发现——**结构性改动后要看一眼渲染前的原文**。

### 7.23 第十轮（R29）：端侧 roofline（第 9 项缺失机制）

`edge-inference` 原第 7 章「容量与规格」只是拍脑袋数字表；重写为 148 行的定量章节，核心立场：**端侧不是"另一种 roofline"，只是同一条 roofline 的低配版**——`t_decode = W_bytes / bw_eff` 与云端同源，真正变的是工作点（云端 batch 上千，端侧恒为 1）。

**建起来的定量账**

| 账 | 结论 | 用途 |
|---|---|---|
| 两点定标 + 脊线 | M4（120 GB/s）7B Q4 decode ≈ 19 tok/s；量化省位宽直接线性抬 decode 上限 | 给"我能跑多大模型"一个可复算的口径 |
| 量化阶梯 | 4bit → 8bit → FP16 的容量 / 速度 / 质量三轴 | 拒绝"越小越好"的单轴叙事 |
| batch=1 摊薄 | 端侧无并发可摊，首 token 税无法分摊 | 解释端云成本结构的本质差异 |
| 统一内存卸载 | GPU/CPU 共享同一条内存总线，卸载**不增带宽**、只腾容量 | 推翻"卸载到 CPU 能提速"的常见误读 |
| KV 回本带宽 `Bw_net ≥ kv_bytes/token × 端侧 prefill 速率` | 7B：519 Mbit/s（FP16 KV）/ 260 Mbit/s（q8）；**与上下文长度无关** | `part4/edge-cloud-collaboration` 模式二补上判据，推翻"上下文越长协同越划算" |
| bw_eff ≈ 80% 标称 | 内存控制器效率，不是 100% | 所有 tok/s 数字统一按此折算 |

### 7.24 验证（R29）

```text
npm run check / check:strict / build → 全绿；183 页，产物确认含新内容
交叉校验                             → 回本带宽 = kv_bytes/token × prefill 速率，7B Q4 prefill 5.6 tok/s 推出 519 Mbit/s，与 edge-cloud-collaboration 引用一致
```

### 7.25 第十一轮（R30）：test-time compute 的容量账（第 10 项缺失机制）

`decoding-and-sampling` §4.5 原本只有定性三变化（TTFT 含义、计费、预算可控）；审计指出全书 0 处「CoT 对 decode 的影响」。补入「长思考的容量账」定量小节，以 70B GQA（80 层、h_kv=8、d=128、FP16）在 8×H100 TP=8 为例推三本账：

| 账 | 结论 | 用途 |
|---|---|---|
| KV 池账 | 每 token KV = 320 KiB（GQA r=1 不复制）；OSL 500 → 20k：单请求 KV 放大 **8.8×**，并发上限掉到 1/9（530 → 60） | 容量规划按"实际生成 token 数"而非"用户可见 token 数" |
| P/D 配比账 | `N_p/N_d = (ISL/OSL)·(D_rate/P_rate)`：ISL/OSL 从 4.0 → 0.1，**decode 侧需求相对膨胀 40×**，全部来自 OSL | 配比维度整体翻转，不是扩容问题；prefill 优化边际收益下降 |
| 取消账 | 思考 token 不进多轮上下文（无前缀缓存价值），取消@90% = 白烧该请求 90% 成本 | 思考预算上限同时是 SLO 机制与**成本止损机制** |

**配套修正**：
- `pd-disaggregation` §10.4 补「reasoning 负载会把配比整体翻转」提示并回链。
- 用户可感账：b=1 地板 24 tok/s × 20k 思考 token ≈ **14 分钟**——reasoning API「转圈几分钟」的物理来源；流式思考输出不只是 UX，是取消止损。
- 容量规划按 **OSL 的 P99** 做并发预算；思考预算硬上限的价值 = 把无界 OSL 分布截断成可规划的。

### 7.26 验证（R30）

```text
npm run check / check:strict / build → 全绿（修复一处 R29 遗留 SRC-011 warn）
脚本实跑                             → /tmp/wb_ttc.py + wb_ttc2.py（KV 池、P/D 配比、时延、取消浪费）
交叉校验                             → KV/token = 2×80×8×128×2 = 320 KiB，与 part1 KV/TP 结论一致
                                       P_rate = 8×989e12×0.5/(2×70e9) ≈ 28k tok/s；D/P ≈ 0.05（decode 带宽地板 41.8 ms/步，与 PP 账一致）
                                       40× 反转倍数 = OSL 之比（500 → 20k），公式自洽
遗留 warn 修复                       → edge-cloud-collaboration 的 519/260 Mbit/s 补「口径：按公式推算，非实测」（SRC-011 要求 markers 含「口径」）
```

> 本轮两个口径教训：① 取消浪费第一版按「累计读权重字节」算出 PB 级数字，物理正确但表述荒谬（b=1 每步重读全部权重）——改用「白烧该请求 90% 成本」的成本份额口径；② decode 节点吞吐不能按峰值 batch 算（ITL SLO 限批 ≤64），D/P 用 0.05 而非理论最优。

### 7.27 第十二轮（R31）：冷启动 GPUDirect 与 Model Streamer（第 11 项缺失机制，补齐）

`checkpoint-and-weight-loading` 原 §③ H2D 只有「pinned memory、分片并行拷贝」。新增第 5 章「直达路径」，并顺延后续章节号（5→6→7→8→9）：

| 内容 | 要点 |
|---|---|
| 两条捷径的分工 | Model Streamer = 加载编排（并发读张量 + 存储读与 H2D 流水线重叠，`--load-format runai_streamer`）；GDS = 数据通路（cuFile + nvidia-fs，NVMe→显存直 DMA，绕过 CPU bounce buffer）。**叠加使用不是二选一** |
| 定量锚点 | DGX-2（NVIDIA 公布）：聚合 ~50 → 215 GB/s（4×）、时延 3.8×、CPU 1/3；Model Streamer：8B S3 加载 4 流 28 s → 32 流 5 秒以内、8×H100 快 3–6×；AWS 官方：预分片 FP8 + FSx Lustre + GDS，405B 从 10–20 分钟 → **6.4 s** |
| **静默回退坑** | 前置条件（nvidia-fs 模块 / GDS-aware 文件系统 / PCIe P2P 拓扑 + IOMMU 开关方向随平台反转 / 应用显式走 cuFile）任一不满足 → cuFile **不报错**静默回落 bounce 路径，唯一症状是吞吐减半；上线必须 `gdscheck` 验证 |
| 冷启动预算修正 | 网络存储场景 Model Streamer 重叠流水线 → 分钟级进十秒级；本地 NVMe 单卡场景 pinned 未必慢（瓶颈在 NVMe 本身），GDS 赢在**聚合**口径 |
| 扩容风暴 | 100 副本 × 140 GB = 14 TB 涌向同一对象存储前缀（S3 单前缀 ~5,500 GET/s）；对策：NVMe 邻居缓存 → 预拉 → 广播树 |
| GPU 内存快照 | CUDA checkpoint/restore 跳过权重加载 + graph 捕获 + 暖机三段（厂商口径 45 s → 5 s）；代价是绑定 GPU 型号 + 驱动分支的 per-SKU 产物 |

配套：§2 段③表、§6 预算表、检查清单 +3 条、小结、description、structure.mdx 摘要行同步更新。

### 7.28 验证（R31）

```text
npm run check / check:strict / build → 全绿（check-mdx 拦下 1 处「<5」MDX 隐患，改写后通过）
事实核查                             → GDS 数字（DGX-2 4× / 3.8× / CPU 1/3）与 Model Streamer 基准、AWS 6.4 s 案例均经 Web 检索对到 NVIDIA/AWS 官方来源
                                     → 版本敏感项（--load-format、驱动版本）挂「以官方文档为准」marker（SRC-012）
产物确认                             → dist md 中 Model Streamer/gdscheck 共 11 处命中
```

> **11 项缺失机制至此全部补齐**（R22–R31）。剩余待办：三页薄页合并（decode-optimization、single-gpu-tuning）、两条机器门禁、6 条跨页矛盾核对。

### 7.29 第十三轮（R32）：P1 收口（技术洞 ×2 + 6 条跨页矛盾 + 持久化契约）

**① Continuous batching 理论**（`kv-cache-management` §3.2，审计原判「13 行最薄」）。补「等最慢者」定量账：

- 静态批浪费 = `1 − E[OSL]/E[max]`，极值效应随批变大恶化：OSL 均匀 100–900、批 32 → 浪费 **43%**；
- 第二个代价更隐蔽：静态批**阻塞入场**，新请求排队延迟与批时长同阶；
- 代价侧：连续批的批大小逐步变动 → ITL 随"此刻同批人数"波动，P99 按峰值批算，须与 chunk 预算/水位线联动（回链调度器深挖）；
- 历史锚点：Orca（OSDI'22）iteration-level 调度，口径以论文为准。

**② KV 命中率模型**（`lmcache-cost-engineering` 新增 §9）。核心立场：**h 的上限由负载结构决定，部署前就能估**——

- 三因子：多轮会话 `h_conv ≈ (n−1)/n`；共享前缀 `h_prefix = S/(S+x)`；前缀稳定性（动态内容后置，链式哈希"一块不同全失效"）；
- 合成按 **token 加权**不是请求数加权；三把衰减修正（TTL、逐出、路由打散）；
- 与 §1 盈亏点、§8 最小经济长度 N* 对照：结构上限低于盈亏点 → 别上缓存。

**③ 6 条跨页矛盾全部处置**（详见表后批注）：日志双轨保留、网关口径对齐、业务/KV Redis 分表、权重 PVC 警告、MoE 敏感度统一、利用率区间统一。

**④ P0 组件收口**：`control-plane-api` 新增「资源的持久化契约」——资源 → 存储（PG 行 / Git 双写 / append-only）映射 + 三条纪律（整数微元、幂等唯一键、append-only），补齐 3.3 第 1 项的"持久化契约"半格，**6/6 完成**。

**⑤ 三页薄页处置**：以「去重 + 分工」替代物理合并（理由：60+ 处交叉链接的稳定性），prefill 已是深挖、decode/single-gpu 定位为清单页并与 performance-playbook 明确分工。

### 7.30 验证（R32）

```text
npm run check / check:strict / build → 全绿，183 页
交叉验算                             → E[max] = 900 − 800/33 ≈ 876，浪费 1−500/876 = 42.9% ≈ 43%
                                       h_conv: n=4 → 75%；h_prefix: 2000/2500 = 80%，手算一致
产物确认                             → 新节内容在 dist md 中命中（命中率模型 / 浪费有多少 / local-path）
```

> **P0 与 P1 两大级至此全部清零**（P0：R20–R21；P1：R21/R24/R32）。剩 P2 两项结构性工作：①同一物理量全仓唯一取值的常量表门禁；②PromQL 代码块命中指标白名单；另加 part3/index 导言完整性检查（校验器盲区）。

### 7.31 第十四轮（R33）：P2 收口——三条机器门禁（审计改进建议全部落地）

**门禁①（SRC-006 常量表）**：机制原本就在（`numberAllowlist` + SRC-006），但配置为空 = 无牙齿。填入 5 组常量后首跑即抓到 990/989 真冲突。触发词设计两轮迭代：第一版 `name:"H100"` 太宽（跨卡对比行全部误报），收敛为 `H100 SXM`（精确规格词）+ `稠密算力`（口径行锚点）；`accelerators` 的 H200 行「同 H100 SXM」改为「同 H100」避免触发词泄漏。

**门禁②（SRC-013 PromQL 白名单）**：白名单来源 = `metrics-api` 页（全书指标唯一权威）自动提取 + `promqlExtraMetrics` 配置扩展（网关/Redis 指标、标注为自定义示例的 moe/gpu 指标）。实现细节：直方图基名自动展开 `_bucket/_count/_sum`；lookbehind 防 `vllm:NAME` 的子串双重报告；跳过 dockerfile/bash 围栏（`chown vllm:vllm` 误报）。

**门禁③（ARC-011 导言完整性）**：每个 part 的 index 必须提及同目录所有页面的 slug。

**修复的存量问题**（门禁首跑的全部产出）：

| 类 | 数量 | 明细 |
|---|---|---|
| 990 vs 989 | 3 处 | `prefill-and-decode`（正文 + 拐点算式 + 耗时算式） |
| `vllm_` 下划线笔误 + 旧名 | 12 处 | `labs/deploy-production-maas`（告警规则 3 条）、`labs/deploy-single-node`（看板 7 表达式） |
| 裸名 / 缺 `_total` / 旧名 | 9 处 | `kv-cache-infra`、`observability-slo`、`troubleshooting`、`observability-platform`、`part5/observability`、`spec-decoding-math`、`multi-tenant`、`managed-ops-runbook` |
| index 漏录 | 20 页 | 五个 part 的导言表格各补对应行 |
| 深挖页六要素欠账 | 34 页 | **登记进 baseline**（可见 + 计数 + 新增即失败），存量按页消化 |

### 7.32 验证（R33）

```text
npm run check / check:strict / build → 全绿，183 页
teeth（植入-断言）                   → SRC-013 ✓ ARC-011 ✓ SRC-014 ✓（初版 SRC-014 是空探针，
                                       根因是 frontmatter 取值路径错误 data.title，fixture 抓出后修复）
catalog.json                         → 50 条规则，VAL-002 双向对账通过
baseline                             → harness.baseline.json 登记 34 条 SRC-014 存量欠账
```

> **审计的全部四级建议至此清零**：P0（R20–21）→ 缺失机制 11 项（R22–31）→ P1（R21/24/32）→ P2 门禁（R33）。防复发三条也全部机器化：公式可复算（SRC-006 常量表 + 脚本对账）、命令可执行（SRC-015 flag 白名单，R34）、稀疏/稠密分列（表格规则 + SRC-011 口径标注）。

### 7.33 第十五轮（R34）：防复发最后半项——SRC-015 命令可执行门禁

**新增 SRC-015**（rules.mjs + catalog.json，规则总数 51 条）：

- 扫描 bash/shell 围栏中 `vllm serve` / `vllm bench serve` / `vllm chat|complete|openapi` / `sglang` 命令（含 `\` 续行），`--flag` 必须命中 `harness.config.json` 的 `cliFlagAllowlist`（4 组：serve 47 / bench 16 / client 4 / sglang 8，含服务端与客户端区分）。
- 点号子 flag（`--attention-config.backend`）按基名判定；注释行不扫描也不中断续行。

**白名单全部逐条核实到官方来源**（这是本规则的价值所在，白名单本身就是一次全量审计）：

| 核实结果 | flag | 来源 |
|---|---|---|
| ✅ 真实（曾怀疑是编造） | `--api-server-count` `--numa-bind/-nodes/-cpus` `--runner` `--convert` `--attention-backend` `--enable-mixed-moe-lora-format` | 官方 cli/serve、pooling_models、features/lora、vLLM 官方博客 |
| ❌ **不存在（首跑抓出）** | `--expert-parallel-size` | 只见于 CSDN 博客；官方机制是 `--enable-expert-parallel` 后 **EP = TP × DP 自动算出**，另有 `--enable-eplb` / `--eplb-config` |
| ❌ 字段名错误 | `--eplb-config '{"rebalance_interval":100}'` | 官方 EPLBConfig 是 `step_interval`（默认 3000） |

**修复**：`labs/capstone-moe-serving` 实验一重写——EP 度扫描改为固定 8 卡换 `(TP, DP)` 组合（`run 8 1 1 / 4 2 2 / 2 4 4 / 1 8 8`），并注明「EP 与注意力并行无法独立扫」这一耦合正是实验要观察的对象；实验四的 `rebalance_interval` → `step_interval`。

### 7.34 验证（R34）

```text
npm run check / check:strict / build → 全绿（183 页）
SRC-015 首跑                          → 100 条告警，其中 98 条是调试期的前缀 bug（-- 前缀未剥离），
                                       修复后 2 条 = attention-backend / attention-config（核实为真实 flag，入表）
teeth（植入-断言）                    → SRC-015 ✓（fixture: 未登记 flag --expert-parallel-size 必须命中）
catalog.json                          → 51 条规则，VAL-002 双向对账通过
产物                                  → capstone 页新命令 + step_interval 均进入 dist
```

> **至此审计报告的全部条目闭环**：P0 ×4 → 缺失机制 ×11 → P1 ×3 → P2 ×3 → 防复发 ×3，无一遗留。校验体系 51 条规则全部有牙齿（teeth 自检覆盖）。

### 7.35 第十六轮（R35）：覆盖矩阵尾巴 ×2——KV 传输（C+→A-）与调度（B-→A-）

正式条目（P0/缺失机制/P1/P2/防复发）闭环后，剩余工作按覆盖矩阵等级从低到高消化。本轮两项：

**① KV 传输的实现语义与时延分解**（`part4/kv-transfer-ecosystem` 新增 §20.4/20.5，原 §20.4–20.6 顺延）：

- **connector 双角色语义**（按 vLLM V1 官方 API 核实）：Scheduler 侧管命中查询/块表下发/释放权（`get_num_new_matched_tokens` 可返回部分命中），Worker 侧全部异步（`start_load_kv`/`save_kv_layer`/`get_finished`）。核心洞察：**传输慢的表现不是阻塞而是"请求晚一步进批"**——命中率虚高的排障方向。
- **三种集成语义表**：P2P 直传（Nixl，ZMQ 握手 + RDMA，两端须在线）／Store 中转（Mooncake，多一跳换复用与 TTL）／Offload（分层缓存同构）。
- **时延分解**（70B GQA、2k prefill、640 MiB KV）：GPU→NIC DMA 10.5 ms（CPU staging 翻倍）< 网络 wire 53.7 ms（100G）→ 13.4 ms（400G）→ 7.7 ms（8×200G 聚合）。
- **逐层流水线的定量根因**：每层传输 0.67 ms（100G）< 每层计算 0.91 ms（72 ms ÷ 80 层）→ 传输完全隐藏，TTFT 增量 ≈ 最后一层。这就是 connector 逐层钩子存在的算术。
- **聚合带宽是 PD 吞吐天花板**：QPS × 640 MiB ≤ 50 GB/s（4×100G）→ 上限 QPS ≈ 74；容量规划先算这条。
- 修复 2 处 MDX 隐患（`<0.7`、`<1` → 文字化）。

**② deadline 与准入控制数学**（`part2/scheduler-deep-dive` 新增 §6，原 §6–9 顺延为 §7–10）：

- **SLO 分解**：`TTFT_deadline = SLO_P99 − t_prefill(ISL) − t_transfer`；ITL 门反解峰值批（与 R30 的 B=64 口径一致）。
- **准入判据**：`W_est = ⌈Q_tokens/C⌉ × t_prefill`，例：队列 30×2k → 8 步 × 72 ms = 576 ms，加传输 702 ms > 500 ms SLO → 拒绝；并指出**深队列时流水线也救不了**。
- **三条纪律**：拒绝要早（prefill 前拒绝成本 0，decode 中抢占 = recompute 全损）；KV 门与 deadline 门都要过（只设其一的两种故障形态）；**goodput 而非吞吐**是准入的目标函数（超载请求贡献负 goodput，拖垮同批）。
- 与公平策略的组合：松弛 >2× 用 lpm 抬命中率，松弛耗尽切 EDF——SGLang 退回 fcfs 的经验是其退化形态。

### 7.36 验证（R35）

```text
npm run check / check:strict / build → 全绿（183 页）
事实核对                              → vLLM KVConnectorBase_V1 双角色 API（官方 readthedocs + DeepWiki 源码索引）
产物                                  → kv-transfer-ecosystem（逐层流水线/get_finished/640 MiB 命中 6 处）、scheduler-deep-dive 进 dist
覆盖矩阵                              → #8 C+→A-、#20 B-→A-；剩余尾巴：#1/#2（PagedAttention/Radix 细节）、#15/#16/#17/#18/#19 的 B 级补项
```

### 7.37 R36：覆盖矩阵尾巴收尾（#1/#2/#15/#16/#17/#18/#19 全部升级）

上一轮消化了 #8/#20，本轮把矩阵剩余 7 个 B+/B 级尾巴全部补齐，**覆盖矩阵自此没有 C 级与 B 级补项**（全部 A− 及以上）：

| 项 | 页面 | 补了什么 | 等级 |
|---|---|---|---|
| #19 YaRN | `long-context` 新 §5.7 | PI→NTK→YaRN 三代机制：分组判据是波长（`λ_j = 2π·b^(2j/d)`，6.3→54k token 跨 4 个量级）、高频组（λ<L/32，占 55%）全插值 / 低频组（λ>L/2）不动、温度 `t=0.1·ln(factor)+1`；factor=4 时 t=1.139 | B+→**A−** |
| #15 量化 | `quantization` 新 §6.6 | FP8 block-wise：激活 1×128 per-token 组（+1.6% 元数据）、权重 128×128 块（DeepSeek-V3/R1 口径）；校准集四纪律（分布对齐/100 万 token 预算/离群靠覆盖/版本资产）+ "scale 失配 vs 方案失配"的数值层判据 | B→**A−** |
| #16 CUDA Graph | `cuda-graph-and-compilation` 新 §4/§5 | piecewise：图在 attention 处切开（attention 取输出张量作输入的工程细节）；`cudagraph_mode` 五档表（V1 默认 FULL_AND_PIECEWISE）；图池显存公式 `Σ B_b·h·2B·n_buf`（数百 MiB–2 GB）+ 先捕获后开 KV 池的顺序 + FULL_DECODE_ONLY 省池的场景 | B→**A** |
| #1 CoW | `paged-attention-source-tour` 新 §1.5 | 触发三条件（共享+不满块+追加）；**前缀共享从不触发 CoW**（完整块不追加），唯一常见触发者是 n>1 的尾块分叉；成本 640 KiB/块（70B GQA TP=8） | A−→**A** |
| #2 Radix 树 | 同页新 §2.3 | 锁的真相：单事件循环天然串行，`lock_ref` 才是真锁；三个真实并发边界（TP/PD/路由器观测滞后——命中率虚高来源）；树的几何级放大：动态字段放头部 = 子树全失效 | B+→**A−** |
| #17 结构化输出 | `constrained-decoding-deep-dive` §3 重写 | 三代锚点：FSM 逐词数十 ms → llguidance ~50 µs → xgrammar ~18 µs（词表二分，99%+ 上下文无关 token 预计算）→ trie 自动机 0.65 µs；mask 数由状态数决定（与词表无关）是预计算有界的根基；重试路线污染共享前缀缓存的多租户外部性 | B+→**A−** |
| #18 EPD | `multimodal-serving` §2 扩充 | 配比公式 `N_E/N_P=(F_E/F_P)·(MFU_P/MFU_E)`：单图 0.12%（≈0.2%）、60 帧视频 7.3%（≈10%）；E 池真实动机是重叠/廉价卡/视频；**P/D 的真负担是视觉 token 的 KV 膨胀**（60 帧 ≈ 10.7 GiB/请求 ≈ 100 张图） | B→**A−** |

事实核对：piecewise / CUDAGraphMode 按官方 `design/torch_compile` 与 `design/cuda_graphs` 文档核实；xgrammar 18 µs / llguidance 50 µs / trie 0.65 µs 均为官方或论文公开口径并挂「以官方文档为准」。SRC-006 拦下新增的 640 KiB → 已作为合法常量登记（区别于 320 KiB/token：一个是每 token、一个是 CoW 单块全层）。

**至此覆盖矩阵全部 25 项均为 A− 及以上；本报告的全部发现（P0×4、缺失机制×11、P1×3、P2×3、防复发×3、技术洞、跨页矛盾、矩阵尾巴）全部闭环。**

### 7.38 R37：待核与口径缺失清单复核（审计最后一组开放项）

对 §4.4（5 条）与 §4.5（4 条）逐条回访原位置，结果：

| 条目 | 处置 |
|---|---|
| capacity-planning 排队占比 vs ρ | ✅ 已修：页面明确「ρ/(1−ρ)÷(1+ρ/(1−ρ)) = ρ」，20% ⟺ ρ=0.2，并指出 0.83 是 4 倍容量之差 |
| capacity-planning 2P:1D | ✅ 已修：改为「两项必须用实测吞吐代入，不能背比值」，附 ISL/OSL 差一个数量级的例子 |
| LMCacheConnector 名 | ✅ 已修：两页统一 `LMCacheConnectorV1`，lmcache-cost 附「名字写错是最常见的第一步失败」排障注 |
| prompt_cache_breakpoint 字段 | ✅ 已挂：页面 63/172/212 三处「以官方文档为准」 |
| pd-disaggregation 带宽口径 | ✅ 已挂：87% 与 47% 显式标注「不同代际、不同测试条件，不能并列当扩容倍数读」 |
| **accelerators 吞吐公式** | ✅ **本轮修复（唯一真未动项）**：`kv_bytes_per_token × batch` 补上 `× seq_len`；示例改为聚合 5,216 / 单流 163 tok/s（复算验证），并说明漏乘 seq_len 会把 KV 项算小几个量级——原「几百 token/s」与代码输出 7,655 的自相矛盾就此消除 |
| performance-playbook 收益区间 | ✅ 已挂：表下「这张表的口径」注（公开区间汇总、连前提一起引） |
| moe-serving 经验值 | ✅ 已挂：ρ 语义澄清 + 64–128 标注「经验阈值，以实测为准」 |
| 910B 规格 | ✅ 已挂：「口径以官方为准」 |

**至此 §4.4 与 §4.5 全部销项——审计报告不再有任何状态的发现。**

### 7.39 R38：增量审计（R21–R37 新增内容同标准复核）

审计本体闭环后，对 R21–R37 新增的约 3,400 行内容执行了一次**同标准增量审计**：逐页过新增行 → 数值全部独立复算 → 跨页一致性核对 → 关键引用外部查证（arXiv 论文 / vLLM 源码 / 第三方基准）→ 修复 → 校验体系回归。结果：**20 处修复，12 个文件**，另在 30 余页完成复算验证（未发现问题）。

**① 量级/口径错误（读者复算即穿帮）**：

| 页 | 问题 | 修复 |
|---|---|---|
| `multi-gpu-parallelism` | §9.2 prefill TP 通信量与 §9.6 表自相矛盾（64/112 MB vs 67/117 MB 两套数）；V3 671B 案例 TP=16 计算量漏乘（错 2×） | 统一为 67/117 MB/18.8 GB/47 ms；671B 改 63.8 ms/4.2×/333 ms（按本页 30% MFU 口径），`6.27 GB` 标注「每 stage（半层）」 |
| `multi-gpu-parallelism` | EP 误判例 106 MB ÷ 400 GB/s 写成 280 μs | 265 μs |
| `edge-inference` | 「算力高 57 倍」混用 H100 峰值与 M4 有效值 | 29 倍（495/17.2=28.8× 对 2680/96.6=27.7×，同口径） |
| `edge-inference` | 「H100 上 4.2 ms」把 FP16 当 Q4 读 | 同为 Q4 的 1.6 ms、FP16 也只要 5.2 ms（同口径有效带宽） |
| `edge-inference` | 手机 26 tok/s 的 DRAM 功耗写成 3.5 W（占空比口径错） | 4.6 W（26 tok/s × 320 KiB × 8 bit ÷ 90% × 2.4 V） |
| `edge-inference` | 统一内存「60% 经验式」不可复算 | 精确比例：128 GB 72% / 32 GB 64% / 16 GB 53% / 8 GB 31% |
| `moe-serving-deep-dive` | §3.4 专家 GEMM 脊线「92 token（FP8）」违反本仓精度不变量 | 185 token（FP8 同 Prefill 不变量，BF16 是 92）；「≤256 token」→「一两百 token」 |
| `moe-serving-deep-dive` | EP144 显存列 1 位小数使「103 pp」复算不出 | 两位小数（4.23/4.76/7.14/19.03），54.6 pp ÷ 0.53 GiB 可复算；§3.4 动态冗余算术改为与表一致 |
| `cuda-graph-and-compilation` | B=256 桶 25–50 MiB 与页面公式矛盾 | 12–24 MiB（TP=8 时 1.5–3 MiB）；默认桶数「十几个」→「几十个（共 30–50 个）」；总量改按 ΣB_b≈10.5k 复算的 0.5–1 GiB |
| `quantization` | block-wise 元数据 `+0.02 bit/元素` | `+0.002 bit/元素`（32 bit ÷ 16,384 元素） |
| `multimodal-serving` | 60 帧 10.7 GiB 与分项和矛盾 | 10.5 GiB；「一帧视频 ≈ 100 张图」→「60 张同尺寸图」 |
| `constrained-decoding-deep-dive` | 128k 词表位图 4 KiB | 16 KiB（131,072 bit ÷ 8） |
| `prompt-cache-semantics` | 两种口径 h* 差 2.4 倍 | 2.7 倍（21.7% vs 58.1%，按页面参数复算） |
| `introduction/structure` | 页数 182 | 183（find 与 check-mdx 均为 183） |

**② 口径标注补强（防误引，非数值错误）**：

- `prefill-optimization`：chunk 表加注——TTFT 列按 `⌈S/C⌉` 离散、放大列是 §4.1 解析式连续近似（C=185：1.17 vs 1.19），消除复算困惑。
- `kernel-deep-dive`：FA 代次表 v4 利用率 72%→**71%**（FA4 论文口径，与本页 §2.4 自洽）；「FA2 在 H100 上 35%」补「FA3 论文口径」；v2→v3 读法补「论文同硬件 1.5–2.0×，跨代与同代不要混引」。
- `constrained-decoding-deep-dive`：Outlines「数十 ms」→「数 ms～数十 ms（随词表与实现漂移）」；trie 5.8 µs 标「第三方实测」；25,450 次 mask 自测标「小规模自测」。
- `performance-playbook`/`moe-serving` 经验值已在 R37 挂口径，本轮复核确认无回归。

**③ vLLM 源码事实核对（2 处）**（`reference/metrics-api`）：

- 抓取 `vllm/v1/metrics/loggers.py` 与 `vllm/v1/spec_decode/metrics.py` 确认：spec_decode 指标不是「V0 调度器导出」，而是**启用投机解码时由 SpecDecodingProm 导出**（`vllm:spec_decode_num_draft_tokens` 等，定义在 `vllm/v1/spec_decode/metrics.py`）；`time_per_output_token_seconds` 不在 V1 loggers，属 **V0 遗留指标**——已分别标注，页首来源补 spec_decode 文件。

**④ 外部查证结论（全部吻合，无修复）**：

- **FA4**（arXiv 2603.05451）：H100 1,613 TF/s @ 71% 利用率、1.3× cuDNN、CuTe-DSL——与页面口径一致。
- **FA3**（arXiv 2407.08608）：FA2 在 H100 上 35%、740 TF/s @ 75%——一致。
- **macyou.co 端侧基准**：五个模型 tok/s 与 `edge-inference` 逐项吻合；顺带证实 1,130 tok/s 是 prompt 处理速率。
- **cudagraph 默认桶**：`[1,2,4]`+8 的倍数到 256+16 的倍数到 512，共 30–50 个。
- **JSONSchemaBench**（arXiv 2501.10868）：Guidance 6.37 vs LM-only 15.40 ms TPOT。

**⑤ 复算通过未修改的页**（抽样列举）：`mla-deep-dive`、`inference-math-toolkit`（实跑输出 382/6/192/4.78 ms 全复现）、`long-context`（YaRN 波长 6.3→54k、t=1.139）、`kv-transfer-ecosystem`（640 MiB、0.67<0.91 ms、QPS≈74）、`scheduler-deep-dive`（702/649 ms）、`decoding-and-sampling`（KV 表 0.82/2.29/7.21/11.14 GB、8.8× 含 ISL、40× 翻转）、`context-parallelism`（3.8k/30k 临界长度精确命中）、`pd-disaggregation`（8.5 s、5.8%、+11%）等 30 余页。

**⑥ 两条被证伪的自我怀疑**（记录以防复发）：① 曾疑 `edge-inference` F_eff 分裂（17.2 vs 15.8 TFLOPS）——按 Qwen2.5-7B 实际 7.62B 参数重算自洽；② 曾疑 `decoding-and-sampling`「500→20k 放大 8.8×」——该 KV 含固定 ISL 2k，(22000/2500)=8.8 正确。

验证（R38 收口）：

```text
npm run check        → error 0 / warn 0 / known 32（SRC-014）
npm run check:strict → 通过
npm run teeth        → 全部门禁有牙齿
npm run build        → 通过（183 页，EPIPE 重试即过，与内容无关）
```

**方法论沉淀**：增量审计的高发区不是「新写的错」，而是①**新旧两处口径漂移**（本页改了、隔壁页没跟）、②**小数位不足以支撑派生断言**（103 pp 需要两位小数才可复算）、③**论文口径与工程口径混引**（FA4 71% 是论文利用率，不是工程 MFU）。这三类均应纳入后续每次新增内容的自查清单。

### 7.40 R40：增量审计（R39/R39b 新增内容复核）

审计本体与 R38 均闭环后，对 R39（等保材料级 + 客户机房演练）+ R39b（`code/backup-dr` 脚本仓库）新增内容执行**同标准增量审计**：逐页过新增行 → 跨页引用锚点逐一核实 → 脚本逻辑审计 + mock 实跑 → 修复 → 校验体系回归。本轮特点：**文档扩写的引用锚点**与**脚本里已移除的 CLI flag** 是两条新高发线。

**① 文档引用锚点错误（纯扩写最容易踩）**：

| 页 | 问题 | 修复 |
|---|---|---|
| `delivery/compliance-and-licensing` (6.9) | 证据材料清单「人员类」行写 `7.9 培训材料`——7.9 是 `on-site-tuning`（纯现场调优，零培训内容） | 改 `6.5 培训材料`：`managed-ops-runbook` (6.5) 的交付物明确列「知识转移 checklist 与培训材料」、且有「## 知识转移」节 |
| `delivery/compliance-and-licensing` (6.9) | 两处引用 `7.11` 称其覆盖「显存清理」——`gpu-hardware-ops` (7.11) 原本只讲 XID/ECC/降频/掉卡/RMA，**无**显存剩余信息清理、无 `nvidia-smi --gpu-reset`、无 MIG | 在 7.11 新增「## 显存剩余信息清理（多租户合规）」小节（per-context 隔离边界 + MPS 禁用 + MIG 优先 + KV 卸载属主机侧 + `--gpu-reset` 整卡慎用的口径），使 6.9 的行 101、行 162 两处 `7.11` 引用成立 |

6.9 其余全部引用（6.1/6.2/6.3/6.5/6.7/7.2/7.3/7.4/7.6/7.8/7.10/5.4/5.9/S4/S5）与 6.5 新节引用（实验7/5.6/7.8/7.10）均用 ripgrep 逐一核实锚点真实存在，无虚引。

**② 脚本侧（R39b）修复（2 处）**：

- `lib/preflight.sh`：`kubectl version --short` 是**已移除 flag**（kubectl ≥1.29 报 `unknown flag: --short`，使 preflight 每次都打印「版本探测失败」）→ 改为 `kubectl version`，跨版本兼容。
- `eval_golden.py` docstring 示例 `--baseline v1.2`（不是文件）→ 改为 `--baseline golden.jsonl --candidate outputs.jsonl`。

**③ 脚本实跑回归（mock 全过）**：四剧本 dry-run 全流程 + L2 `--drill` 写「检测→动作→恢复」三段时间；golden 通过/未达标退出码 0/1 验证正确、warmup 打 mock 端点成功、打死亡端点正确退 1。`bash -n` 语法检查 7 文件全过、`py_compile` 2 文件全过。（注：R39b 初版两个 bug——playbook `SCRIPT_DIR` 多一级、DRILL_DIR 未初始化——已在当时 mock 实跑抓出并修掉，本轮重跑确认无回归。）

**④ 本轮未改动但复核确认的部分**：6.5 新节「GPU 节点不杀 Pod（重建=重载权重分钟级，用 cordon+切流代替）」的判据与 7.8/5.6 一致；warmup.py / eval_golden.py 逻辑与退出码设计自洽；`local_pattern` 变量名（非 `local` 关键字）在子进程经 `source common.sh` 后正常，此前误判为 `local` 关键字 bug 系同名混淆，实跑证伪。

验证（R40 收口）：

```text
npm run check        → error 0 / warn 0 / known 32（SRC-014）
npm run check:strict → 通过
npm run teeth        → 全部门禁有牙齿
npm run build        → 通过（183 页）
```

**方法论沉淀**：本轮增量审计的高发区新增两类——①**跨页引用锚点的页号写错**（纯文档扩写、且目标页标题与编号不完全对应时最易发，7.9→6.5 即典型）；②**代码里残留已移除的 CLI flag**（`--short` 类）。两者都应进「每次新增/扩写后」的自查清单：文档侧用 ripgrep 把每个 `数字.x 描述` 引用回查到真实页，脚本侧用 `--help` 核实每个 flag 仍有效。

---

## 附：审计边界

- 本报告的所有「正确值」均按标准公式与页面自身参数复算，未做任何实测；标注「待核」的条目需要作者确认口径。
- 代理报告的 3 条结论经复核被否（见 4.2），已从问题清单剔除；保留的 12 条硬错误全部有本地复算或官方规格支撑。
- 覆盖矩阵的「深度」判定基于章节结构、公式存在性、边界条件与验证手段四项；未逐行精读全部 182 页（精读 31 页 + 结构化扫描其余）。
