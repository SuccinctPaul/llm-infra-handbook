# 第二部分（第 7–11 章）字段级逐段审阅

> 范围：加速器、推理引擎、多卡协同、PD 分离、异构算力及其深挖页。
> 目标：逐字段给出可直接替换的文本、证据要求和验收标准；本轮不改正文。

## 0. 机器基线

- `node scripts/validate.mjs --json`：250 页，0 error / 0 warn / 0 info / 0 known。
- 机器门禁无法判断：峰值规格是否为同一口径、通信公式是否适用、版本 flag 是否真实、代码是否可运行、性能数字是否来自一手来源。

## 1. 主章 P0/P1 清单

### 1.1 第 7 章：加速器架构基础

| 位置 | 字段 | 级别 | 规则 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|---|
| `accelerators.mdx:19-24` | TL;DR/性能公式 | P1 | SRC-011 | “decode≈带宽/字节”“批处理是唯一不改模型的提升手段”“实测50–70%峰值”缺有效带宽、kernel、batch和来源 | 改为“一阶上界”；把量化、批处理、prefix/KV复用等列为不同机制；50–70%改为目标环境待测范围 | 同一模型在 batch=1/满批分别测有效带宽、聚合吞吐和 ITL |
| `:66-93` | Rubin/CPX规格与产品结论 | P0/P1 | SRC-003/011/012 | 多项 2026 规格、上市时间、CPX“只做prefill”、SHARP 14.4 TFLOPS、CES上下文存储等会直接影响采购，部分来自发布材料且未逐项绑定具体SKU/日期/稠密稀疏口径 | 每一行增加厂商 URL、SKU、发布日期、稠密/稀疏、峰值/有效、是否上市；“只做/必须搭配”改为“发布定位/待实测” | 读者能打开对应规格并区分已上市、预告、厂商峰值 |
| `:95-104` | MI355X支持/比较 | P1 | SRC-012 | MXFP8/6/4、SR-IOV 8分区、vLLM支持和“容量比带宽更值钱”缺ROCm/引擎版本和工作负载 | 绑定 ROCm、vLLM commit、模型/ISL/OSL；将价值判断改成容量/带宽/SLO权衡 | 目标模型在 MI355X/H100 上有同口径 goodput 表 |
| `:115-135` | SRAM/云硬件表 | P0/P1 | SRC-003/011 | WSE-3/WSE-3T/CS-4/Groq/TPU/Trainium数字和“decode协处理器”缺逐项官方规格、可用性和集成接口证据 | 表增加发布日期、可用形态、精度口径、片上/外部内存、是否可自建；未核实型号删数字 | 每个产品至少一个官方规格链接；不得用新闻稿推导可部署能力 |
| `:137-159` | 横向规格表 | P1 | SRC-011 | 稀疏/稠密、HBM/SRAM带宽和容量混在同表；Rubin/WSE峰值不可横比 | 拆“规格表”和“可比推理指标表”；后一表只放同 precision、同 dense/sparse、同工作负载实测 | 同一测试脚本和 SLO 口径下比较 |
| `:184-194` | decode上限公式 | P1 | SRC-003 | 公式漏有效带宽、权重驻留、KV布局、通信和batch；“唯一”不成立 | `throughput ≤ effective_bytes_per_sec / bytes_per_step`，并列忽略项 | 用 Nsight/引擎指标校准 effective bandwidth |
| `:198-233` | 硬件命令/估算脚本 | P1 | 人工清单2/SRC-012 | `nvidia-smi`/`rocm-smi`字段与输出随版本；脚本把GB、GiB、TB/s混用，50–70%和Rubin 6.5×仍是上界 | 固定工具/驱动；函数显式使用十进制或二进制单位；输出“理论上界/非实测” | 命令成功输出、无设备/权限失败路径、单位测试 |

### 1.2 第 8 章：推理引擎架构解剖

| 位置 | 字段 | 级别 | 规则 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|---|
| `engine-internals.mdx:19-24` | TL;DR | P1 | TXT-002/SRC-012 | “2+N物理核”“fb而非sm”“多LoRA与投机必不兼容”是实现/版本/硬件相关，不是通用定律 | 改为“vLLM V1某tag的起始预算”；兼容性绑定矩阵；fb/sm改为联合观察 | 目标版本压测记录CPU核、fb、sm、调度耗时 |
| `:47-72` | step时序/CPU-GPU归属 | P1 | 人工清单1/4 | 将 scheduler、KV分配、sampler、detokenizer 固定到CPU/GPU；不同引擎/版本可能异步或GPU化；“长prefill不再队头阻塞”过强 | 标“概念时序”；每个阶段写“常见实现/可能异步”；将无阻塞改为“设计目标，需测量” | 给 vLLM/SGLang/TRT-LLM 三个版本的 trace 对照 |
| `:74-80` | vLLM V1行为 | P0/P1 | SRC-012 | EngineCore/ZMQ、chunked prefill默认、recompute、V0移除均需tag/commit；“自然组合”“不会队头阻塞”不能跨版本 | 页首写组件版本/tag/核验日期；每项给官方文档或源码行；删除跨版本绝对句 | `--help`、启动日志和源码三者一致 |
| `:82-112` | 引擎对比表 | P1 | SRC-003/012 | “Radix为内核”“TRT编译期定kernel”“vLLM单步CPU最高”等简化标签和优劣缺版本、流量和benchmark | 表增加证据等级、版本、负载、指标；“哲学”与“事实能力”分开 | 每个✅/❌均能落到源码或实测 |
| `:122-133` | backend注册/互斥 | P1 | SRC-012 | 自动选择优先级、失败不回退、多LoRA×spec decode等兼容关系依实现 | 引用具体 backend registry commit；把“不兼容”改“在该版本矩阵中不兼容” | 给成功/失败配置各一个最小复现 |
| `:135-158` | CPU核数/排障 | P1 | SRC-003 | `2+N`、`1物理核≈2线程`、`fb接近100%`并非通用；NUMA flag也版本敏感 | 改成起始预算和诊断假设；CPU quota、NUMA、kernel gap分别测 | 诊断表包含现象→证据→下一命令→判定 |
| `:172-205` | 配置表/启动命令 | P0/P1 | SRC-012/人工清单2 | 同一表混入 vLLM、SGLang、编译 flag、NUMA flag；多个参数可能不存在或语义变化；成功判据“kernel无明显空隙”没有阈值 | 拆成按引擎版本的配置表；每个命令加 `--help`、版本、健康检查、失败路径；空隙用p95 gap或GPU trace定义 | 固定环境可启动；/health、/metrics、压测和失败输出均可复现 |

### 1.3 第 9 章：多卡协同

| 位置 | 字段 | 级别 | 规则 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|---|
| `multi-gpu-parallelism.mdx:19-24` | TL;DR | P0/P1 | SRC-011 | “MLA attention必须DP-Attention”“TP通信19%”“TP跨机376ms”“EP=64 107%”依模型、shape、MFU、拓扑、重叠和实现 | 改成“本页 Llama/DeepSeek 假设下的算例”；DP-Attention改“某实现的候选路径” | 读者可复算，并看到有效带宽/重叠敏感性 |
| `:38-56` | 并行选择顺序 | P1 | 人工清单1 | “TP→PP→EP→DP”忽略模型、层数、拓扑、显存、SLO；DP-Attention并非唯一解 | 改为决策树输入：权重可放置、KV分片、互联、batch、模型原生支持 | 至少列一个反例（DCP/PP/冗余KV） |
| `:60-108` | 通信量/时间公式 | P1 | SRC-003/011 | all-to-all、all-gather 每rank量定义可能因发/收口径不同；400GB/s、30% MFU、B=1024算例未标有效值；重叠被当串行 | 表头明确 send/recv/aggregate；所有带宽标“有效”；加 overlap 上下界 | ring/tree/all-to-all至少一个真实 microbenchmark 对照 |
| `:124-169` | EP临界与DeepEP | P1 | SRC-011/012 | 13%/107%、“通信/计算与batch无关”、DeepEP相变缺版本、路由drop、padding和拓扑；top-k/hidden计算需确认模型config | 标为一阶、无重叠、无padding算例；补模型revision、EP实现和实测 | sweep batch×EP×top-k，输出通信、计算、goodput和CI |
| `:171-192` | DP-Attention/MLA | P0/P1 | SRC-012 | `r=max(1,TP/h_kv)`、DP后1.07GiB和“必须”依 attention/KV layout；全局token all-gather未说明实现 | 限定为 DeepSeek-V3 + 指定引擎 tag；改“候选实现”；给通信图 | 源码、KV trace和每rank显存三者一致 |
| `:194-314` | PP气泡/ITL/吞吐 | P1 | SRC-003/011 | 多组公式、41.8/5.22ms、17k tok/s、63× KV和厂商数字混合；等长微批、MFU、权重读取假设分散；PP是否降低延迟不能普遍化 | 每段前列假设和单位；将理论上限、厂商测量、本机实测分栏；PP结论改“在该互联/负载下” | 公式脚本和实测表对账；改变M/P/互联时不误外推 |
| `:301-314` | vLLM命令/清单 | P1 | SRC-012/人工清单2 | TP×PP约束、Ray backend、chunked prefill flag版本敏感；清单没有实际输出判据 | 固定 vLLM tag；增加启动日志、拓扑检查、P99 ITL、失败诊断 | 可在两节点环境复制，不能只靠概念配置 |

### 1.4 第 10 章：PD 分离

| 位置 | 字段 | 级别 | 规则 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|---|
| `pd-disaggregation.mdx:19-24` | TL;DR | P0/P1 | SRC-011 | 1.3–2.3×、0.49s/4.6s、4.29TB/s、60–70%利用率和“2026默认架构”缺统一来源/模型/网络口径 | 改为“公开结果不可横比；本页示例为70B/128k/87GB/s”；删除默认架构断言 | 每个数字有模型、硬件、网络、SLO、来源 |
| `:36-54` | 必须分离/硬件趋势 | P1 | SRC-011/012 | “2026主流”“三个生态必然收敛”“不同硬件无法同进程”都是趋势推断，不是系统定律 | 改“在长ISL/OSL、ITL干扰和角色硬件不同的场景中常见”；趋势标【前沿】 | 给至少两个公开实现与一个反例 |
| `:56-72` | 传输指标 | P1 | SRC-011 | Mooncake 87/190 GB/s不同条件；“聚合带宽=QPS×KV”忽略重传、复制、并发窗口和放大系数定义 | 保留逻辑下界，增加 overhead、replication、retry、有效带宽字段 | 网络压测记录有效GB/s、P99、重传、利用率 |
| `:74-119` | 传输算例 | P1 | SRC-011 | 42.9GB、0.49s、4.6s、6.8ms依FP16/TP/带宽/MFU；单请求KV和每卡KV换算需显式说明 | 把“理论/估算/实测”分栏；显式列每卡/全局、GB/GiB、权重/工作区 | 表中每个数字可从输入复算；实测单列 |
| `:121-138` | P/D配比 | P1 | SRC-003 | `ISL/OSL × decode/prefill`只是一阶稳态模型，忽略并发、batch、SLO、缓存命中和P99；“角色可每步切换”未给实现 | 改“粗估模型”；增加分位数、goodput、KV传输和角色切换成本；动态角色标前沿 | 与容量模拟和真实trace对照 |
| `:140-159` | 范式/厂商能力 | P1 | SRC-003/012 | Mooncake/Dynamo/llm-d组件职责、集成和“2026上下文内存”版本敏感 | 每行加版本/tag、官方文档和能力状态（已实现/实验/规划） | 选型表不把路线图写成现有能力 |
| `:172-195` | YAML/公式草图 | P1 | 人工清单2 | `MooncakeStoreConnector`、NIXL等字段不是统一可运行 schema；YAML标概念但没有明确不可部署 | 标题写“概念拓扑（不可直接应用）”；另给固定版本最小部署清单 | 读者不会把草图复制到生产；实战页有真实配置 |

## 2. 第二部分统一字段验收模板

每条性能/兼容断言必须包含：

```text
模型与revision：
引擎/commit：
硬件/拓扑/驱动：
精度与并行度：
ISL/OSL/并发/QPS：
SLO（TTFT/ITL/goodput）：
统计方法与样本量：
来源等级：derived / paper / vendor / measured
不可外推边界：
```

每条命令必须包含：

1. 固定版本和环境；
2. 成功输出（日志、HTTP、metrics、trace 或产物）；
3. 失败路径及排查命令；
4. 说明是“概念配置、伪代码还是可直接运行”；
5. 单位统一（GB/GiB、TB/s、PFLOPS dense/sparse）。

## 3. 本轮优先修复

1. 第 7 章硬件规格表：拆分厂商峰值与同口径推理实测，删除/标记未上市和未核实型号；
2. 第 8 章 vLLM/SGLang/TRT-LLM 行为和命令：补 tag/commit、拆兼容矩阵；
3. 第 9 章 MLA/DP-Attention“必须”与 PP/EP 多组数字：改成指定模型下算例；
4. 第 10 章 1.3–2.3×、87/190 GB/s、默认架构等：补完整口径或删除；
5. 再处理深挖页中的 kernel、RDMA、CUDA Graph、low-bit 和异构硬件字段。

## 4. 第 10–11 章深挖页 P0/P1 补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `pd-ratio-solving-deep-dive.mdx:13-18` | 阶段成本公式 | P1 | prefill 公式漏 attention O(L²)、KV/cache和batch；decode全量读权重依具体布局 | 标“一阶权重读取模型”，长上下文另加attention项，按目标TP/量化/KV测 bytes | 给适用范围和反例 |
| `:56-85` | 静态效率公式 | P0 | `1-c/4`及14–33%节省只适用于特定均匀、对称、线性截断需求模型，却写成采购结论 | 标“玩具模型”；给ρ分布、拒绝/排队策略；生产用离散trace仿真 | 公式与随机仿真对账，不称真实卡节省 |
| `:87-102` | 切换/预留 | P1 | 68ms、10s/400s、150–6000×、`r≈...`缺启动/warmup/KV迁移/排空 | 改为给定参数算例，按burst trace与启动P95仿真 | 至少三种burst形状 |
| `:123-159` | 步骤/命令 | P1 | 30/50/70%阶梯、20%偏差、GPU带宽指标无协议和实际入口 | 增版本、warmup、重复、P99、原始JSON和失败判据 | 固定环境可复跑 |
| `next-gen-accelerators-deep-dive.mdx:9-23` | NVFP4/PD结论 | P0 | 将 NVFP4、2:4、decode收益、NVL72和PD默认混成一条结论，缺发布快照和模型支持 | 分开格式规格、kernel支持、模型校准和端到端结果；删除“默认” | 每项有官方/实测证据 |
| `:40-77` | NVFP4公式/误差 | P0 | scale粒度、2:4 metadata、误差独立相加、疑似“2:3”表述缺格式定义 | 按具体 Blackwell/TensorRT tag 定义；不假设误差独立；修正2:4 | bytes/token、metadata、质量联合结果一致 |
| `:79-105` | NVL72/PD | P1 | “通信接近单卡内部”“405B TP默认”“PD硬件化”缺拓扑有效带宽和software support | 改为“候选形态，需 collective benchmark” | TP/EP/PP同SLO对照 |
| `:133-142` | 验证命令 | P1 | 没有模型、量化、版本、指标和质量判据；“×2”无噪声带 | 增模型revision、校准产物、warmup、重复、TTFT/ITL/goodput/质量CI | 一键可复现 |
| `edge-inference.mdx:86-103` | 端云KV门槛 | P0 | 519Mbps、8k/32k节省秒数依7B Q4、KV大小、prefill速率、无TLS/丢包等假设 | 标为指定算例，加入序列化、TLS、重传和P99 | 网络A/B测端到端TTFT |
| `:117-167` | 端侧性能/脊线 | P0/P1 | `Bw_eff=W×tok/s`漏KV/launch；±5%、M4带宽、178/185等缺来源和batch条件 | 标“短上下文 batch=1 一阶拟合”；补raw benchmark和CI | batch1/8、短/长上下文对照 |
| `:169-252` | 功耗/容量/batch | P1 | 40pJ/byte、26 tok/s、75% GPU、3.5GB常驻、手机永远batch1均缺设备/温控/runtime | 改为设备快照；启动时query可用内存；功耗测整机稳态 | 时间序列、温度和OOM边界 |
| `gpu-sharing-primitives.mdx:23-66` | 隔离定义 | P1 | MPS/MIG/P2P/TP能力依GPU/driver；MIG profile跨代不可套用 | 绑定GPU/driver快照和官方矩阵 | 每结论有命令证据 |
| `:74-172` | profile/MPS命令 | P0/P1 | profile、R570起P2P、带宽1/8、180GB口径缺日期/官方锚点；命令和入口版本敏感 | 以 `nvidia-smi mig -lgip`/真实UUID为准，固定driver；补权限/daemon失败路径 | 创建、启动、OOM、销毁四路径 |
| `:267-335` | MIG命令/容量脚本 | P0/P1 | `CUDA_VISIBLE_DEVICES=MIG-1g.10gb/0`不是稳定UUID；`instances=None`仍做除法；GB/GiB混用 | 读取 `nvidia-smi -L` 的MIG UUID；instances必填；统一GiB | profile表、OOM路径和计算可复算 |
| `multimodal-kernels.mdx:27-41` | 视觉token公式 | P0 | 2D merge可能是 `factor²`，当前 `/merge_ratio`与VLM页冲突；padding/processor未定义 | 以实际 processor 输出为准；公式注明 `patch / factor²`仅为算例 | 图片token数与processor对账 |
| `:88-99` | Python/命令 | P0 | `Image`未导入，`input_ids`未必是视觉token；没有实际命令和预期输出 | 补固定模型 processor、PIL、视觉字段和版本 | 图像规格、视觉token、encoder吞吐、缓存命中可观察 |
| `vlm-diffusion-serving.mdx:73-117` | 缓存/容量 | P1 | 典型命中率、L2>L3、2–4倍、`k`未定义，缺完整cache key和权重/workspace | 删除典型范围，定义k和key字段，加入安全水位 | 单请求/总KV可复算，跨版本不能误命中 |
| `diffusion-serving-deep-dive.mdx:40-57` | DiT FLOP公式 | P0 | `2×P×T_latent`漏attention、cross-attn、投影、VAE；600M/0.5s不可迁移 | 标一阶估算；按具体block拆FLOP，端到端计时单列 | 分项公式和实测一致 |
| `:59-98` | CFG/VAE/蒸馏 | P1 | w=0/1是否跳分支依pipeline；text-to-image无encode；87%只是去噪FLOP上界 | 按 diffusers 版本测forward次数；区分text-to-image与img2img | 两类pipeline拆分时延 |
| `:104-224` | 性能表/脚本 | P1 | 1.79×/6.32×/18.2×、`<model>`、8→30和0→5加速无完整口径 | 固定revision、diffusers/CUDA、warmup、CUDA Event；报告UNet/DiT、VAE、总时延和峰值显存 | 脚本可运行，真实输出与理论分开 |
| `model-engine-co-design.mdx:36-125` | KV/benchmark | P1 | KV公式不含MLA/状态；19万token纯KV被当容量；脚本/flags未定义 | 分架构计账；固定tag和完整fixture；补quality CI和回滚条件 | benchmark和golden set可运行 |
| `operator-fusion-deep-dive.mdx:105-121` | Python公式 | P0 | `traffic_ns=(op_bytes*2)/hbm_bw_gbps*1e6`单位错误；128KiB/3.35TB/s应约78ns而非ms级 | 用 `op_bytes*2/(hbm_bw_gbps*1e9)*1e9`，并区分峰值/有效带宽 | 输出量级约78ns并与Nsight对账 |
| `operator-fusion-deep-dive.mdx:11-101` | 融合结论 | P0/P1 | “融合不能减少HBM字节”“纯逐元素无精度风险”“RMSNorm→Linear无损”“batch1反而更慢”均过宽 | 改为在指定layout/归约/occupancy条件下可能成立；做数值与流量回归 | 融合前后dram bytes、kernel数、误差、TTFT/ITL齐全 |

| 位置 | 字段 | 级别 | 问题 | 最小改法 | 验收 |
|---|---|---:|---|---|---|
| `heterogeneous-compute.mdx:19-24` | TL;DR/硬件事实 | P0/P1 | “五层”“CPX只做prompt”“跨品牌延迟30%+”“MI355X最多8分区”混合趋势、厂商定位和实测，缺逐项来源与SKU | 将“第五层”标【前沿】；数字绑定产品/版本/日期/测试条件；“只做”改“发布定位” | 区分已实现、厂商路线图和本机实测 |
| `:36-55` | 分类表/形态断言 | P1 | “前四层换参数、第五层换接口”“decode卡必须只做decode”是抽象判断，可能误导架构设计 | 增加“常见形态/非必要约束”列；改为“通常需要专用运行时或适配层” | 至少列一个通用设备反例 |
| `:57-64` | 统一抽象路线 | P1 | API→调度→传输→kernel的难度排序是作者判断；组件能力随版本变化 | 标为“工程优先级假设”，给投入/收益判据和组件版本 | 每层有能力边界与验证入口 |
| `:68-74` | 池化/切分数字 | P0/P1 | HAMi“10+加速器”、SR-IOV 8分区、节省37卡、纳管10+等缺逐项一手来源和日期 | 每项补官方产品/案例链接与硬件/服务数量口径；无法复核则删除数字 | 案例数字可从原文复算，不把宣传口径当通用收益 |
| `:76-83` | 异构性能结论 | P1 | 跨品牌+30%和“默认后端翻转”缺 hardware/engine/backend/负载；换卡差异可能来自多变量 | 改成诊断假设；列固定 backend、dtype、batch、ISL/OSL、SLO 控制变量 | 有同模型同配置 A/B benchmark |
| `:85-99` | 放置矩阵 | P1 | “prefill=算力卡”“decode=带宽卡”“EP跨机走IB”忽略容量、拓扑、软件覆盖和SLO | 增加前提和失败判据；推荐改为候选放置而非默认 | 每行有测量指标和拒绝条件 |
| `:126-145` | HAMi YAML | P0/P1 | `gpumem/gpucores` 是插件版本特定，`latest`镜像不可复现；未给设备插件配置 | 固定 HAMi tag、device plugin、镜像 digest；注明概念 YAML 不可直接复制 | K8s dry-run、调度结果、容器内可见显存/算力和失败路径齐全 |
| `:113-124` | 开放问题 | P2 | “截至2026没有业界公认答案”是时间敏感断言；NIXL/Mooncake/Cerebras“各成一套”需版本 | 加核验日期和证据等级；改为“本次检索未发现统一规范” | 后续更新有变更记录 |

## 5. 第 9 章及通信/调度深挖页补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `multi-gpu-parallelism.mdx:19-30` | TL;DR/决策表 | P0 | “MLA必须DP-Attention”“通信比与batch无关”写成普遍定律，正文自身已显示B=1与大batch跨memory/compute ridge | 改为指定 Llama/DeepSeek config、引擎、硬件下算例；DP-Attention改候选实现 | B=1/大batch两套公式可复算 |
| `:60-70` | 通信公式表 | P1 | all-reduce/all-gather/all-to-all混用每rank、send/recv和aggregate口径 | 表头拆 `per-rank send/recv/aggregate`，定义S是全局还是每rank | N=8、S=16KB四种原语可手算 |
| `:72-108` | Roofline算例 | P1 | 峰值/有效带宽、MFU、拓扑、NCCL算法、overlap未分开；18.8GB/376ms只是串行上界 | 标“Llama-3.1-70B/BF16/H100/指定NCCL的一阶算例”，列忽略项 | 理论与microbenchmark分栏 |
| `:130-169` | EP通信 | P1 | 均匀路由、top-k、padding、token histogram和有效带宽未显式建模 | 标“均匀路由上界”；输出每rank bytes P50/P99并与表对账 | batch×EP×top-k sweep |
| `:171-190` | DP-Attention | P1 | `r=max(1,TP/h_kv)`非整除不严谨；“一次all-gather/零通信”依实现 | 按具体引擎 layout 重写；给通信时序图 | 源码、KV trace、每rank显存一致 |
| `:220-314` | PP公式/表/命令 | P1 | stage imbalance、microbatch、overlap、激活/KV临时缓冲缺失；“PP不是容量工具/单机NVLink无理由”过绝对 | 标等长、均衡stage的简化模型；与同卡TP/DP同SLO压测 | 公式脚本和端到端结果对账 |
| `:326-337` | DeepSeek生产案例 | P0 | EP32/144/320、278节点、$87k/日等采购级数字无就近一手来源、模型/价格/SLO | 每个数字补原报告页码、模型/节点/GPU/负载/价格日期；无法核实删成本 | 每数字可打开一手来源并复算 |
| `collective-communication.mdx:17-129` | 算法/命令/阈值 | P1 | ring/tree延迟随N、NVLS/CollNet默认、batch≥64/128、IB 24–26GB/s等缺拓扑/版本；`nvidia-smi -M`需核实 | 以 `nvidia-smi topo -m`和NCCL日志为准；固定NCCL tag；补双机server/client、P50/P99和#wrong | 命令退出0，输出能定位算法/拓扑 |
| `context-parallelism.mdx:33-131` | CP公式/决策/命令 | P1 | 3.8k/30k临界、短<8k负收益、DCP唯一形态、rank≤1.1均依实现；flag/日志未固定 | 标指定模型和有效带宽；CP/DCP/TP在GQA/MLA/并发下对照 | 成功/不支持flag/跨机/rank失衡四路径 |
| `moe-serving-deep-dive.mdx:48-219` | 负载/冗余/指标 | P0/P1 | `ρ_floor`是启发式；V3 EP32/144/320、2.38GiB、103pp/50倍、95%+和ρ≤1.1缺模型/trace/版本 | 表增加model revision、dtype、专家参数、G/GPU、窗口；指标先查 `/metrics` | 真实每专家token、tile、通信与GPU利用率分开报告 |
| `moe-grougemm-deep-dive.mdx:13-110` | 机制/代码 | P0 | Triton grouped GEMM无边界mask、pid未覆盖N、`tl.arange(0,K)`和尾块不安全；不能称可运行 | 标概念伪码或补二维 pid、M/N/K mask、accumulator、真实调用 | 随机非整除M/N/K与torch matmul对齐，无越界 |
| `compute-communication-overlap-deep-dive.mdx:13-139` | overlap公式/命令 | P1 | `P/(1+Tcomm/Tcompute)`、`max()`忽略fill/drain、资源竞争、依赖；`<engine>`占位且`head`掩盖失败 | 标一阶/稳态模型；补固定命令、warmup、n≥30、E2E CI和失败路径 | 时间线、occupancy、SMEM/register、goodput齐全 |
| `rdma-collective-programming-deep-dive.mdx:15-202` | RDMA/verbs/阈值 | P1 | 24–26GB/s、GDR前提、PFC/ECN、0.8健康阈值均非通用；verbs伪码缺QP/recv/错误路径 | 标控制路径伪码；固定rdma-core/perftest/NCCL/MTU/QP；采样delta/rate | 双端命令、busbw、latency、#wrong、P50/P99可复核 |
| `scheduler-deep-dive.mdx:15-161` | 调度伪码/公式 | P0/P1 | V1策略、decode优先、recompute默认版本敏感；E2E公式可能重复TTFT，72/54ms算例缺条件 | 定义TTFT是否含排队；统一 `E2E=TTFT+(OSL−1)×ITL`；绑定tag/source | 时间戳分解不重复，仿真与trace一致 |
| `kv-sharding-and-placement-deep-dive.mdx:31-208` | TP副本/放置/脚本 | P0/P1 | `r=ceil(T/Hkv)`、`max(Hkv,T)`等公式混乱；PP/CP临时buffer和layout漏项；启动日志字段敏感 | 按具体实现重写 `heads_per_rank`/复制系数；区分纯KV上界和峰值显存 | Hkv=4、T=2/4/8/16与引擎日志/手算一致 |
| `profiling-attribution-deep-dive.mdx:42-187` | Roofline/Little/NCU/A-B | P0/P1 | H100 989 TFLOPS dense/sparse口径混乱；Little公式单位不一致；指标名/样本/CI不符合正文 | 核对官方规格；拆请求级 `N=λR` 与SM模型；配对bootstrap、P50/P95/P99、固定n | metric query、trace、统计结果和失败路径齐全 |
| `latency-bandwidth-first-principles-deep-dive.mdx:29-209` | 延迟阶梯/公式/命令 | P0/P1 | 0.3ns→150ms约9数量级而非6；NVLink双向/单向、BDP/SSD/NUMA口径混用；`ib_write_bw`缺双端 | 修正倍率，统一方向和消息口径；补server/client、时间窗和CSV | 每行来源/实测可复核 |
| `hardware-network-walls-deep-dive.mdx:35-243` | 容量/脚本/拓扑 | P0/P1 | `kv_gb`含concurrency却把transfer_s当单请求；decode_tps忽略KV/batch；TP必须NVLink过绝对；命令缺双端 | 拆 `kv_per_request`、`aggregate_kv`、`transfer_one_request_s`、`transfer_aggregate_s`；跨机改“默认优先、实测允许” | 单请求/聚合时间、B=1/B>1曲线、拓扑和频率原始产物 |

## 6. 第 7–8 章深挖页补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `accelerators.mdx:19-24` | TL;DR/监控公式 | P0 | “量化乘在公式分子”方向错误；量化减少分母；`fb%`接近100不等于HBM带宽饱和；“批处理唯一手段”“50–70%效率”无条件 | 改为 `effective_bw / (weight_bytes + kv_bytes)`；量化减少分母；用 DCGM DRAM_ACTIVE、Nsight SpeedOfLight 或实际 memory throughput；batch不是唯一手段 | 公式方向正确，监控字段可用，固定负载有CI |
| `accelerators.mdx:36-55` | 容量/带宽公式 | P1 | 漏权重副本、workspace、碎片、安全水位、batch、权重驻留和有效带宽；卡型倾向写成普遍事实 | 标“一阶上界”，增加 `effective_bw`、batch、TP/DP、可用显存项；卡型结论改条件句 | 给出反例和可复算字段 |
| `accelerators.mdx:59-159` | 硬件规格表 | P0/P1 | Rubin/CPX/NVLink6/SHARP/CES、MI355X、WSE/Groq/TPUv7等未来规格、片上聚合带宽、稠密/稀疏峰值混杂 | 每行加SKU、厂商URL、发布日期、dense/sparse、片上/外部带宽、软件状态；宣传定位与可用能力分栏 | 每格可追溯；不横比不同层级带宽 |
| `accelerators.mdx:180-233` | 命令/脚本 | P1 | `nvidia-smi -q -d MEMORY`不测HBM带宽，`dmon fb%`判据错误；GB/GiB/有效带宽/权重重读未分开 | 用DCGM/ncu实际指标；脚本显式单位和忽略项；输出“理想上界、非实测” | 无权限/驱动失败路径，理论与实测分栏 |
| `engine-internals.mdx:19-24,47-72` | TL;DR/step时序 | P1 | “2+N物理核”“前四步纯CPU”“step 5–8 GPU”“无队头阻塞”是版本实现事实，不是通用架构 | 标“某vLLM V1 tag概念时序”；CPU/GPU归属以trace确认 | 提供指定tag的nsys/引擎trace |
| `engine-internals.mdx:74-112` | vLLM/引擎比较 | P0/P1 | EngineCore/ZMQ、chunked prefill/recompute默认、V0移除、SGLang/ TRT性能领先均缺tag/负载/来源；比较矩阵把概念标签当能力边界 | 页首固定tag/commit；表增加模型/硬件/负载/指标；删除“领先/最高”绝对句 | 升级版本有复查矩阵，源码/benchmark可打开 |
| `engine-internals.mdx:137-157` | CPU/排障 | P0/P1 | `2+N`是进程数不是物理核下限；“1核≈2线程”与需求表述矛盾；`fb%`不是通用带宽判据 | 分开进程数、线程数、CPU affinity和quota；用固定配置实测P95调度延迟 | process tree、核绑定、DCGM/metrics和失败路径齐全 |
| `engine-internals.mdx:176-205` | 配置/启动命令 | P0/P1 | `--numa-bind`、`-O2/-O3`、`--enable-metrics`、`lpm`、`--enforce-eager`混在通用表；版本/成功输出缺失 | 按引擎/版本拆表；加`--help`、health、metrics、实际gap比例和失败路径 | 固定环境可运行并记录失败原因 |
| `deployment-topologies.mdx:13-171` | 拓扑/容量脚本 | P1 | ≤14B、EP32/144/320、reserve=5GB、15%误差、KV不复制等缺model/config/实现来源；TP可跨节点但性能可能差 | 将规模改示例；reserve由profiling输入；补workspace/graph/通信；跨机TP改条件句 | 每拓扑有容量、通信、故障域账本 |
| `engine-source-map.mdx:11-160` | 源码地图/脚本 | P1 | 路径、类职责、V0移除随commit漂移；`rglob`缺目录会静默0；clone默认master与版本要求冲突 | 固定repo/tag/commit/日期；目录存在性失败；clone后打印commit | 同一commit路径/LOC结果可复现 |
| `backend-compatibility.mdx:40-343` | 后端/矩阵/命令 | P0 | backend优先级、参数、自动回退、SMEM、LoRA×spec、硬件矩阵和编译等级均版本敏感；正文又同时写“失败不回退”和“透明回退” | 按引擎tag×backend×硬件×模型拆矩阵；分“显式指定失败”和“自动选择降级”；未知写“未验证” | 每格有最小测试/源码/日志；冷启动、缓存命中和强制失败可复现 |
| `single-gpu-tuning.mdx:45-55` | bash调优脚本 | P0 | `pkill -f "vllm serve"`会杀同机全部服务；占位符、无trap、无health timeout | RUN_DIR/PID文件/`kill "$pid"`/trap清理；参数环境变量校验 | 两实例并行不误杀；启动失败非0且保留日志 |
| `activation-memory-management.mdx:96-101` | bash代码 | P0 | 裸 `torch.cuda.memory_summary()` 会被shell当命令；batch=1不能排除KV | 用 heredoc Python；改为“batch=1仅降低KV增长” | 命令直接执行并输出摘要 |
| `engine-testing.mdx:25-98` | 正确性/性能门禁 | P1 | 99.9%元素allclose可能掩盖NaN/致命logit；固定容差、3次、5%回归无噪声/CI | finite、max/percentile、任务质量、配对bootstrap、硬件指纹；阈值按指标定义 | 注入NaN/极端logit时测试必失败 |
| `checkpoint-and-weight-loading.mdx:72-145` | GDS/Streamer性能/命令 | P0/P1 | 28→5s、3–6×、50→215GB/s、10–20min→6.4s、45→5s缺硬件/版本/模型/SLO；GDS静默回退和S3 5500 GET/s不可泛化 | 逐条补一手链接和完整口径；不能核实删数字；固定region/权限/工具版本 | 原始日志、有效带宽、失败路径和统计产物齐全 |
| `cuda-graph-and-compilation.mdx:60-129` | graph模式/编译 | P0/P1 | 五档`cudagraph_mode`、FULL_AND_PIECEWISE默认、capture 30–50桶、0.5–1GiB等依tag/硬件；graph break/autotune依版本 | 绑定vLLM/PyTorch/Triton/CUDA tag，读取实际日志/graph break/cache | 冷启动、缓存命中、强制失败三路径 |
| `graph-compiler-stack-deep-dive.mdx:49-60` | 编译变换 | P0 | 将 RMSNorm 的 `1/sqrt(mean(x²)+eps)`折叠进权重；该值依输入，不能常量折叠 | 明确只有固定常数/纯线性链可折叠；给x1/x2反例和pass测试 | 折叠前后不宣称等价，编译测试通过 |
| `graph-compiler-stack-deep-dive.mdx:138-147` | Python代码 | P0 | `model`未定义，torch.compile示例直接NameError | 补完整model/device/eval/version，或标题标“伪代码” | 固定环境编译、缓存输出和graph break失败路径 |
