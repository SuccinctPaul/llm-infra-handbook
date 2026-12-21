# 第四部分（第 18–23 章）字段级逐段审阅

> 范围：开源引擎、服务框架、KV 传输生态、云厂商案例、贯穿式 MaaS 实战和开放趋势。
> 本轮不改正文；报告用于后续逐段改写和验收。

## 0. 机器基线

- 全库 `node scripts/validate.mjs --json`：250 页，0 error / 0 warn / 0 info / 0 known。
- 本轮重点人工审阅：引擎/框架能力事实、案例来源、版本矩阵、贯穿实战基线、性能与成本数字、评测统计和发布回滚。

## 1. 主章初审 P0/P1

### 1.1 第 18 章：开源推理引擎

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `engines-survey.mdx:19-31` | TL;DR/选型结论 | P0/P1 | “默认vLLM”“SGLang优先”“TRT极致”“dInfer适合生产”“能力差10–30%”缺版本、模型、硬件、SLO；团队熟练度是建议不是事实 | 改“候选起点”；每条绑定模型/硬件/版本/负载；10–30%删除或改自测范围 | 同一流量、SLO、dtype、backend和缓存开关下的goodput矩阵 |
| `:37-63` | 引擎能力 | P0/P1 | vLLM混合KV、完整CUDA Graph、SGLang block diffusion、TRT Wide-EP和dInfer能力均版本敏感；“默认开启/已开放”缺release/source | 每项加tag/commit/日期/硬件；“默认”改“在该版本观察到” | 启动日志、源码或官方release逐项对应 |
| `:65-102` | 生态/横向矩阵 | P1 | TGI维护状态、LMDeploy/LightLLM覆盖与性能、dInfer硬件/模型覆盖缺日期和一手来源；矩阵的“广/强/领先”不可复核 | 增证据等级、版本、核验日期；未知写“未验证” | 每格有官方文档/源码/复测入口 |
| `:104-178` | 决策树/打分卡 | P1 | “前缀重→SGLang”“混合线性→vLLM”把候选变结论；评分权重 `goodput×2`任意，10–30%熟练度数字无来源 | 改成实验决策树；评分权重作为项目可配置参数 | 两候选至少3个负载、重复和CI后再裁决 |
| `:128-160` | 启动命令 | P0/P1 | 三引擎并未真正同一模型/显存/批预算；TRT没有可运行命令；flags版本敏感；成功判据只看日志/metrics名 | 固定tag/镜像digest/模型revision；每引擎给health、metrics、错误和unsupported flag路径 | 同机同模型A/B可运行，结果文件可复核 |

### 1.2 第 19 章：服务框架与平台

> 本章及其深挖页的具体条目在代理审阅结果返回后补入；首轮重点检查框架能力矩阵是否把“项目路线图/已实现能力/作者推断”混为一表。

### 1.3 第 20 章：KV 传输生态

> 本章重点检查 LMCache、Mooncake、NIXL、FlexKV、Redis/Valkey 的 API、版本、协议、吞吐数字和 connector 行为；所有“标准化/零拷贝/跨引擎复用”均需绑定具体实现版本和互操作测试。

### 1.4 第 21 章：云厂商案例

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `cloud-maas-cases.mdx:19-24` | TL;DR/厂商数字 | P0 | GPT-5.6、Terra/Luna、Qwen/DeepSeek缓存门槛、1.25×、278节点、$106,848/日混合动态产品事实/算例/推断；部分缺对应官方产品页和日期 | 按厂商/模型/地区/日期拆表；未核实型号和价格删掉；节点账本明确“假设/案例还原” | 每个数字能打开一手来源并复算 |
| `:36-82` | 架构反推 | P0/P1 | 从缓存价格、PTU、批折扣反推内部组件是推断，不是事实；“至少两条资源通道/单引擎做不出”过度推断 | 使用“信号→假设→置信度→反证”模板；禁止把推断写“必然” | 每条结论有第二信号或标低置信度 |
| `:90-127` | 中国云/官方API | P1 | “价格/缓存比直接反映架构收益”缺模型版本、区域、优惠、合同和SLO；厂商名称与产品字段动态 | 加价格快照、区域、计费条款、模型revision；只比较同口径字段 | 输入/输出/cache write/read三档账单可对账 |
| `:162-178` | DeepSeek成本脚本 | P0/P1 | 278/226.75节点、$2/GPU·h、1T output token都是假设或公开估算；未计电/网络/存储/人力/利用率/重算；不能作为自建采购结论 | 标“公开口径还原/非完整TCO”；输入价格、节点、GPU时价、产出token和假设分开 | 价格日期/地区、GPU类型、利用率和敏感性分析齐全 |

### 1.5 第 22 章：从零搭建 MaaS

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `build-from-scratch.mdx:19-30` | TL;DR/容量数字 | P0 | `2k/400、QPS50、8×H100够、540并发、32k差10倍`缺硬件/版本/SLO，且后文Day1换成单卡7B，基线不连续 | 统一贯穿模型/硬件/负载；若Day1为smoke profile明确与Day0容量结论不可比较 | Day0–5同一主基线，另列smoke profile |
| `:50-94` | Day0容量公式 | P0 | prefill `280TFLOP/(989×8×50%)`应约70.8ms而非566ms；混用TP/节点/单卡、GB/GiB、平均长度和P95 | 修正算术；列有效算力、权重/KV/workspace、安全水位、P50/P95/P99；请求goodput与token capacity分开 | 公式、脚本、引擎日志和压测一致 |
| `:100-133` | Day1命令 | P1 | `pip install vllm`无版本；单卡7B与Day0 70B/8×H100不一致；curl无health/HTTP错误/固定revision | 固定镜像digest/vLLM tag/model revision；说明Day1独立smoke；补health、错误、usage和失败路径 | 可运行、失败非0、输出schema可验证 |
| `:137-194` | Day2 K8s | P0/P1 | `image: latest`不可复现；readiness 120s与预热未绑定；replicas=1与生产HA冲突；网关只写概念命令 | 固定image digest、startup/readiness分层、预热gate、至少2副本或明确实验环境；补kubectl/metrics验收 | Pending、加载、预热、健康、流量和回滚路径 |
| `:196-243` | Day3/Day4 KV/PD | P1 | Redis/LMCache/connector flags和字段版本敏感；命中率“对得上”无分母；Day4仅概念流程不可执行 | 固定组件tag；命中定义full/partial/token；Day4提供真实manifest或明确伪配置 | 命中、传输P50/P99、goodput同SLO对照 |
| `:245-266` | Day5压测/成本 | P1 | `vllm bench`版本和开环参数未固定；成本输入/输出goodput分母未统一 | 固定压测版本/流量画像；输出request/token-goodput、P50/P99、失败和成本账本 | Day2基线到Day5的SLO/成本可对账 |
| `:270-320` | ADR/交付物 | P1 | ADR示例把“vLLM默认/结构化输出劣势”写成未引用判断；交付仓库实际不存在/状态不明 | 标“模板/示例”；列真实仓库路径、提交、产物状态 | 五天交付物可检查，不把规划当现有代码 |

### 1.6 第 23 章：开放问题与趋势

> 需要逐项检查论文、项目和硬件的发布日期、版本、原文链接；“十年展望”“开放问题”必须和确定性结论分栏。

## 2. 第四部分统一验收模板

- 引擎能力：`project + tag/commit + hardware + model revision + feature test`。
- 云案例：`产品/模型 + region/date + 官方价格/条款 + 负载/SLO + 置信度`。
- 贯穿实战：同一 `model/hardware/dtype/ISL/OSL/QPS/SLO` 贯穿 Day0–Day5；换环境必须标 smoke profile。
- 性能数字：区分 vendor/paper/derived/measured；不能用营销数字替代 goodput A/B。
- 命令：固定版本、预期输出、失败路径、原始结果文件；概念YAML和伪代码必须明确标注。

## 3. 第 18–19 章引擎/框架/观测页补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `engines-survey.mdx:20-31` | TL;DR/选型矩阵 | P1 | 默认vLLM、SGLang/ TRT/dInfer优先、能力差10–30%、goodput×2无版本/负载/SLO/一手证据 | 改候选起点；固定tag/model/hardware/ISL/OSL/SLO；评分权重由ADR冻结 | 每结论有来源或A/B数据，删除无源绝对词 |
| `:37-102` | 引擎能力/矩阵 | P0/P1 | vLLM混合KV/CUDA Graph、SGLang block diffusion、dInfer、TGI维护状态、LMDeploy等定位和能力版本敏感；“最广/领先/周级”不可比 | 加tag/commit/日期/硬件/证据等级；未知写未验证 | 每格官方release/source或最小测试 |
| `:104-160` | 决策树/启动命令 | P0/P1 | 按模型族直接选引擎忽略许可证/硬件/SLO；TRT没有可运行流程；不同显存预算参数不等语义；metrics未固定 | 先筛许可证/硬件/模型支持，再同负载goodput；固定tag分别给help/health/metrics | 三引擎启动、输出schema、失败排查可复现 |
| `serving-frameworks.mdx:13-212` | 框架能力/矩阵/最小栈 | P0/P1 | 全页2026-10快照但无各项目tag；llm-d/AIBrix/Dynamo/KServe/Ray能力、许可证和“最正统/全集/中立”动态；概念栈不是可部署manifest | 表分框架原生/插件/引擎依赖/未验证，补release/license；最小栈标概念或补固定CRD/curl/metrics | schema/health/路由/排水/缓存命中可观察 |
| `community-cases-vllm.mdx:9-104` | 故障证据/检索 | P0/P1 | “32案例全有出处”缺commit/核验日；issue状态会变；案例结论可能过度泛化；GitHub检索只是注释 | 每条给repo/tag/日期/原文片段/fix commit；区分issue观察与通用教训；给`gh issue list`或标检索式 | 复现/不复现/升级修复三路径 |
| `community-cases-platform.mdx:9-129` | 证据等级/处置模板 | P1 | S级证据边界不清；NUMA、MIG、llm-d/Dynamo路线图和许可证缺日期；表无命令/失败路径 | 定义证据级别/快照；每条增加命令、指标、成功/失败分支；路线图单列 | 模板可执行并有证据产物 |
| `community-cases-cache.mdx:9-94` | 缓存案例/连接器 | P0/P1 | “真实生产/数字实测”缺rig；Redis默认、noeviction、lazyfree、connector标准化版本敏感；“无统一标准”需日期 | 每条tag/硬件/负载/统计/fix commit；按Redis/Valkey版本核对；统一标准改检索结论 | CONFIG/metrics/source与修复前后测试 |
| `ai-gateway-selection.mdx:20-132` | 网关矩阵/公式/命令 | P0/P1 | 通用网关+EPP例外未列；LiteLLM性能/能力和许可证缺版本；TTFT P99相减不等网关开销；EPP YAML/ curl不可复制 | 用trace配对分解；矩阵加edition/tag/license/test；配置标概念或补schema；curl用`-fsS --fail-with-body`和jq | 流式/工具/429/断连/预算/路由conformance |
| `inference-optimization-panorama.mdx:13-307` | 预算/公式/性能矩阵 | P0/P1 | goodput、TTFT/ITL、并发=KV、50–90%命中、10–30%、1.5–3×、PD1.3–2.3×等口径漂移/无来源；代码只读权重且单位混乱 | 分request/token-goodput；公式标一阶和忽略项；区间改待测/补条件；代码补有效ITL/KV/queue/headroom | 与第16/17章、脚本、实测trace一致 |
| `performance-playbook.mdx:24-124` | 基线/决策树/门禁 | P1 | `<m>/<r>`、生产trace无schema；GPU<60%、抢占>0、alpha等硬阈值无窗口；矩阵收益区间无口径；A/B无CI | 固定环境/结果JSON/trace；阈值改诊断起点；配对bootstrap、分层golden set和回滚阈值 | 三轮稳态、CI、噪声带和失败处置 |
| `observability-platform.mdx:21-173` | DCGM/metrics/PromQL | P0/P1 | DRAM_ACTIVE依driver/config；“顶满只有加卡/量化”过绝对；metrics/labels分母未固定；trace curl body非法JSON；Grafana JSON不可直接导入 | 改候选信号并联合trace/ITL/stall；固定tag/metric schema；真实JSON、pipefail、Grafana schema或标骨架 | 指标缺失/零流量/V0-V1/trace断链均可判定 |
| `load-testing-platform.mdx:21-199` | 工具/trace replay | P0/P1 | 工具维护状态缺日期/tag；命令占位；Python空CSV IndexError、未raise_for_status、未校验SSE/输出token、失败样本和模型schema | 固定工具版本；空输入非0；HTTP/SSE/status/first_byte/output_tokens校验；分request/token-goodput | 空文件、429/500、断流、超时、正常流、并发上限六路径 |

## 4. 第 22–23 章贯穿实战、生产部署、评测与发布补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `build-from-scratch.mdx:19-94` | TL;DR/Day0容量 | P0 | 8×H100够、540并发、32k约10节点把一阶纯KV/平均长度账写成生产结论；prefill算式前后口径不一致 | 标70B/FP16/TP8/H100/有效带宽/平均ISL-OSL一阶算例；输入P50/P95/P99、workspace/安全水位和实测goodput | 脚本、引擎日志和整数节点/CI一致 |
| `:50-130` | 五天基线/命令 | P0 | Day0是70B/8×H100/QPS50，Day1却单卡7B，后续收益无法归因；`pip install vllm`无锁/版本 | 统一主baseline ID；7B明确smoke profile不用于容量/收益；固定镜像/tag/model revision | Day0–5报告均回到同一baseline |
| `:137-220` | K8s/Redis/LMCache | P0/P1 | `latest`、浅readiness、缺PDB/ServiceMonitor/拓扑；Redis无auth/TLS/持久化/资源上限；connector flags敏感 | 固定digest/版本；warmup gate；实验Redis与生产Redis分开；补dry-run/health/metrics/隔离 | 启动/预热/滚动/节点故障/跨租户/重启恢复路径 |
| `:222-320` | PD/压测/ADR | P1 | Day4只是注释流程，不可部署；Day5压测未固定开环/trace/SLO/成本输入；ADR把未引用能力写成决定 | 标概念或补manifest/CSV/schema；固定开环、warmup、重复、SLO、输入/输出成本 | Day2基线到Day5 goodput/成本同口径 |
| `reproduction-lab.mdx:11-94` | 环境/脚本 | P0/P1 | 8×H100缺driver/CUDA/NCCL；P99重复不足；`parse_bench_output`未定义、returncode/timeout/stderr未检查、TTFT单位疑似混用、bench参数可能错位 | 固定manifest hash/model/ISL/OSL/QPS/SLO/seed/温控；实现JSON parser、失败非0、统一单位、分服务端/客户端参数 | mock输出、命令失败、单位和CSV重放测试 |
| `vllm-production-deploy.mdx:23-196` | 版本/命令/多机 | P0/P1 | V1默认数字、`37561`残留、`VLLM_BATCH_INVARIANT`未证实；NCCL只给单机、GID hardcode 3、`head`掩盖错误、health grep错误 | 固定digest/tag；删除残留；双机官方命令、枚举GID、保存完整日志/退出码；HTTP用`curl -fsS -o /dev/null -w` | 单机/双机/IB/TCP/参数失败四路径 |
| `:317-404` | HA/rollout/容量命令 | P0/P1 | 强杀绕过preStop却用来证明优雅HA；`bench.py`、AnalysisTemplate、trafficRouting缺失；HPA指标未证实 | 分强杀故障与优雅drain；补完整Rollout/AnalysisTemplate/metrics adapter或标概念；按pod名选择 | 分析失败自动回滚、PDB、流式在途、恢复P95可观察 |
| `deploy-production-maas.mdx:42-254` | Secret/部署 | P0 | 明文API key格式、`latest`镜像、单Redis无TLS/ACL/持久化/NetworkPolicy，却称生产级；router/Ingress片段不完整 | ExternalSecret/KMS占位、digest/SBOM、Redis生产HA/ACL/TLS、完整router/Ingress/NetworkPolicy | 仓库无secret、镜像可复现、Redis故障/重启/网络分区测试 |
| `paper-readings.mdx:11-91` | 论文性能/落地状态 | P0/P1 | PagedAttention、DistServe、Mooncake、MegaScale/NSA数字混不同模型/硬件/负载/SLO；“生产化/五篇已落地”无证据 | 每行给论文表/页、模型/硬件/ISL/OSL/batch/SLO；状态分论文/社区/生产证据等级 | 每数字可回到原文，不能横向合并 |
| `trends-2026.mdx:9-67` | 趋势快照 | P0 | vLLM/SGLang/Dynamo版本、400k+GPU、8×/−85%、+70%、EAGLE/FP4数字缺release/rig/SLO/日期；双寡头/默认等绝对 | 每项加官方release、核验日期、证据等级和性能口径；未核实删数字，趋势句标【观察】 | 季度复审可逐项更新 |
| `agentic-rl-inference.mdx:15-241` | 流量/同步/前沿数字 | P0/P1 | 1T 53→7.2s、7×、1.31–2.05×、3000 GPU、<2%等缺模型/硬件/协议/SLO；“必须flush/标准化”过强；概念YAML和flush API不可部署 | 按论文/commit/模型/任务/基线逐项引用；权重版本bump隔离旧KV；命令绑定引擎版本 | 更新期间旧KV拒绝、policy lag/KL/同步P99、真实endpoint测试 |
| `eval-quality-loop.mdx:54-166` | 样本/统计门 | P1 | 50–100/500–2000/κ<.7/6000/24600等是项目起点，缺power/多重比较/分层/序贯规则 | 标假设；补power、CI、分层golden、停止规则和judge校准 | 小流量转离线/影子，报告效应量/CI |
| `eval-quality-loop.mdx:257-308` | Python统计代码 | P0 | 未定义`stat/quantile_99`、空样本/NaN/delta=0未处理、差值函数命名错、gate只看平均分和格式语义混乱 | 实现输入校验/真实quantile/`bootstrap_diff_ci`；gate接质量/格式/性能/成本/错误率 | 空样本、NaN、零差值、单层回归测试必失败 |
| `model-release-canary.mdx:23-240` | 版本键/灰度/回滚 | P0/P1 | 版本向量漏架构/dtype/backend/layout/schema/safety；灰度1/10/50%和阈值缺样本/CI；`flush_cache`和状态机概念/版本敏感 | 定义不可变artifact ID和完整key；按会话hash/样本量灰度；回滚runbook含冻结、bump key、drain、验证、审计 | 权重/adapter/quant/tokenizer/template/world/layout变化均旧KV命中0；小样本不误回滚 |

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `cloud-maas-cases.mdx:19-24,49,68` | 厂商价格/限制 | P0 | 1.25×、GPT-5.6、Terra/Luna、1024/4、278节点/$106,848采购级数字疑似混淆产品，缺产品页、区域、日期、模型ID | 改“待核验线索”；每个数字绑定官方产品页/区域/日期；无法核实删具体型号与数字 | 每数字可打开一手页并复算 |
| `kv-transfer-ecosystem.mdx:21-32,105-128` | 传输公式/性能 | P0 | QPS74、54ms/21s、0.67/0.91ms、87/190GB/s、2GB/s临界、1–2×放大缺硬件/版本/有效带宽/SLO | 标70B/GQA/2k/FP16指定算例；用有效payload带宽、P50/P99、重传/压缩/复制字节 | GB/GiB统一，per-request/aggregate分开，公式与网络压测对账 |
| `kv-transfer-ecosystem.mdx:84-187` | Connector/RDMA | P0/P1 | KVConnector方法、P2P/Store/Offload、MoRIIO/NIXL/LMCache能力版本敏感；`ib_write_bw --dmersg=100`疑似非法且无server/client | 固定vLLM/connector/perftest commit；方法表标概念；给双端命令、`--help`、busbw/latency/P50/P99/#wrong | 固定版本connector测试、异构TP round-trip hash一致 |
| `kv-transfer-path-deep-dive.mdx:13-247` | 延迟/BDP/Python | P1/P0风险 | PCIe/wire/70B每层/400GbE BDP/NVMe-oF/GDR缺拓扑/有效带宽/协议；效率模型把所有收益归因BDP；`tail -1`掩盖失败 | 标指定模型一阶账；补MTU/QP/RTT/消息分布/版本；双端脚本和退出码 | 16KB–4MB、多流、GDR/NVMe-oF原始CSV和E2E TTFT |
| `kv-store-system-deep-dive.mdx:9-191` | 一致性/存储性能 | P0/P1 | 3FS/Mooncake一致性、1–5µs RTT、6.6TiB/s、87/190GB/s、块大小和分层能力缺commit/拓扑/客户端数；“读旧只会重算”可能掩盖版本/租户错误 | 区分论文概念/实现行为；表增加拓扑、协议、revision、单流/聚合；旧读必须经过epoch/key校验 | 源码/协议测试、失效/驱逐、单流/聚合对照 |
| `china-ecosystem.mdx:9-129` | 生态状态/厂商案例 | P0/P1 | “截至2026-Q4”“V4当日适配”“最完整/最优”“跨卡性能弱”等缺release/tag、测试来源 | 每项目列release、支持矩阵、model revision、核验日期；删除绝对评价，改快照 | 官方URL/commit与能力矩阵逐项对应 |
| `datacenter-architecture.mdx:25-156` | 功率/网络/规划 | P1 | 8–15/15–30/40–100kW、H100 6–8kW、200–400Gb/s、70B/1.4TB/H2D−40%等缺机型/dtype/协议/有效值 | 区分规划范围/厂商规格/现场实测；统一GB/GiB，公式标下界 | 能力卡和原始仪表/网卡/功率CSV对账 |
| `ha-dr-multiactive.mdx:21-167` | HA/熔断代码 | P0/P1 | PDB/preStop不能保证在途完成；Redis/Mooncake故障数字缺版本；breaker半开无single-flight、无锁、状态无限增长 | 增HALF_OPEN单探测、锁/CAS、TTL清理；故障案例绑定issue/tag；RTO取演练P90 | 并发半开只放1探测，失败OPEN、成功CLOSED、长跑内存有界 |
| `gpu-resource-management.mdx:21-121` | 资源方案/YAML | P0/P1 | MIG/MPS/HAMi/Volcano边界和20%/N−1等数字缺版本；YAML放bash代码块且字段敏感 | YAML独立围栏；固定HAMi/device-plugin/driver/K8s；给CRD/Helm dry-run和失败路径 | schema通过、Pod分配、UUID重编号、OOM/抢占可观察 |
| `multi-model-heterogeneous-deploy.mdx:21-143` | 版本向量/容量 | P0/P1 | 72B/540goodput、7B/80QPS、embedding/150等无口径；四维版本向量遗漏架构/dtype/backend/layout；公式忽略P95、级联和故障余量 | 版本向量加权重/架构/tokenizer/dtype/engine/backend/parallel/layout/adapter；容量输入P50/P95/P99、goodput曲线、ceil/headroom | 池画像、敏感性、级联和故障场景与原始CSV对账 |
