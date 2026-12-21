# 第三部分（第 12–17 章）字段级逐段审阅

> 范围：MaaS 总体架构、网关/多租户、KV 基础设施、调度弹性、可观测性/SLO、成本经济学及直接支撑深挖页。
> 本轮不改正文；每项均按字段类型、风险、最小替换和验收标准记录。

## 0. 机器基线

- 全库 `node scripts/validate.mjs --json`：250 页，0 error / 0 warn / 0 info / 0 known。
- 本轮重点人工审阅：API契约、缓存一致性、租户隔离、容量公式、SLO统计、计费幂等、压测命令和成本口径。

## 1. 主章 P0/P1 初审

### 1.1 第 12 章：MaaS 总体架构

| 位置 | 字段 | 级别 | 规则 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|---|
| `maas-architecture.mdx:19-24` | TL;DR/数字 | P0/P1 | SRC-011/人工清单1 | L0–L4顺序、最小2副本、强/最终一致、3–5人年等混合作者建议和生产事实；“3–5人年”会影响采购但无组织规模/服务范围口径 | 将其标为“本书参考成熟度模型/示例团队假设”；人力改为测算模板，不写通用起步数字 | 每个数字有团队规模、服务范围、SLO、值班和来源 |
| `:36-61` | 能力矩阵/成熟度 | P1 | 人工清单7 | L0–L4把成熟度写成线性必经路径；有合规/容灾要求时可跳级，某些能力可独立交付 | 增“非线性依赖图”和“硬约束/可选能力”列；L1→L2改“常见分水岭” | 至少列一个跳级或独立交付例外 |
| `:63-101` | 参考架构/规模表 | P1 | SRC-011 | “几十卡/中/大”缺流量和组织边界；图中P/D/KV/调度依赖被画成普遍结构 | 规模改为示例；每形态增加ISL/OSL、SLO、数据驻留、故障域和带宽前提 | 读者可根据输入条件选择，而非按卡数照抄 |
| `:103-122` | 控制面/数据面一致性 | P0/P1 | 人工清单1/3 | “控制面强一致、数据面最终一致”过度概括；路由/租户/模型版本错误可能是安全或正确性事故，不能一律最终一致 | 按对象拆分：模型版本/缓存键/租户策略强一致或版本化；健康/负载可最终一致；写出 stale-read 处置 | 给故障注入：旧路由、旧缓存、半发布、回滚时分别验证 |
| `:124-134` | 商业MaaS反推 | P1 | SRC-003 | 从价格/公开特性反推“前缀缓存/独立容量池/模型注册表”不是事实证明 | 标为“架构假设/可能实现”；每项给公开原文或删除确定性语气 | 表新增证据等级和反证边界 |
| `:136-148` | 三个账本 | P1 | 人工清单4 | “唯一事实来源”合理，但模型注册表、容量账本、成本账本字段和版本关系未给 schema/owner/更新事务 | 增 schema、owner、版本、时间戳、回滚/审计字段 | 模型发布、扩容、计费三条链路可用同一版本向量对账 |
| `:161-176` | API契约 | P0/P1 | SRC-012/TXT-002 | `/v1/keys`、usage、quota、models字段写成规范但未区分建议契约/当前实现；密钥轮换、权限、分页、审计和幂等未定义 | 首屏标“建议契约（实现以网关版本为准）”；补schema、错误码、分页、幂等键、权限模型 | OpenAPI/schema、兼容测试和负例齐全 |
| `:203-242` | 最小YAML/触发信号 | P0/P1 | SRC-012/人工清单2 | `latest`概念配置、`--enable-prefix-caching`默认、metrics字段和L1→L2映射版本敏感；触发信号没有窗口/阈值 | 标“概念配置，不可直接部署”；固定引擎tag；触发信号补分母、窗口、P95/P99和动作 | 固定环境可启动，触发/不触发/误触发三路径可测试 |

### 1.2 第 15 章：调度、弹性与生命周期

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `scheduling-autoscaling.mdx:19-24` | TL;DR数字/策略 | P0/P1 | 3–8分钟、15–40分钟、10–15%热备、AIMD +1/×0.8、3–5倍冷却无环境/流量/版本/统计条件 | 改为示例起点；每项给启动分布、故障域、冷启动P95、控制周期和SLO | 同环境重复演练，报告P50/P95/P99 |
| `:36-76` | K8s组抽象 | P1 | Grove/LWS/DisaggregatedSet职责和重建语义版本敏感；“TP/PP必须组级重建、DP/EP必须单Pod”依引擎能力 | 表增加组件版本和“引擎前提”；把必须改为常见路径/待验证 | rank故障、通信组重建、KV迁移三类故障各有测试 |
| `:80-131` | 重建时间/公式 | P0/P1 | `84GB/12.5GB/s`、N倍拉取、79%阈值、5%故障率、(R−1)/R容量均是特定模型/网络/概率假设；TP/PP“必然”等待也需实现前提 | 标为玩具模型；分单源/扇出/缓存/权重共享；故障率改待测输入 | Monte Carlo/故障注入与公式对照 |
| `:137-204` | 扩缩容信号/命令 | P1 | 3–8/15–40分钟和排队/goodput信号缺控制周期、滞后、冷却、Pending定义；`grep -i pending`可能把历史输出/空结果误判 | 命令加 `kubectl` selector、退出码、窗口；定义扩容触发/稳定/回滚 | Pending、节点就绪、服务就绪三时间戳都产出 |
| `:232-260` | 冷启动量级/拓扑 | P1 | “几十秒～分钟”、ModelWarmup能力和扇出收益缺组件版本/网络/权重大小 | 按阶段记录镜像、权重、H2D、编译、预热；给有效带宽和并发 | 原始日志和阶段时间可复算 |

### 1.3 第 16 章：可观测性、SLO 与容量

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `observability-slo.mdx:19-24` | TL;DR/公式 | P0/P1 | goodput定义为输出token吞吐但前文有request-goodput；ρ=0.7的15倍来自M/M/1特定模型；`fb%`再次被当带宽指标 | 首屏固定 request-goodput/token-goodput；M/M/1标稳态指数服务；删除fb或换DCGM DRAM指标 | 第2章、附录、平台章节同一口径对账 |
| `:36-71` | 指标定义/分层 | P0/P1 | `fb%`“帧缓冲=带宽占用”错误；prefix hits/queries分母未固定；TTFT四段在不同架构可能重叠 | 指标表增加分母、时间边界、版本；用trace span定义重叠关系 | PromQL与原始请求事件可重算 |
| `:73-108` | 排队公式 | P1 | M/M/1 P99和ρ→15倍不能直接用于GPU多服务台/批调度；“真实更温和但方向量级对”缺验证 | 明确只作直觉模型；容量用实测goodput曲线/Erlang-C或trace仿真 | M/M/1、M/M/c和实测三者并列 |
| `:134-157` | 开环压测 | P1 | `vllm bench`参数/版本缺失；coordinated omission示例虽标非实测但缺请求时间戳格式和负载停止策略 | 固定压测工具版本；给请求发出/接收事件schema、warmup、停止条件 | 开环/闭环结果和延迟直方图可复现 |
| `:159-187` | 容量公式 | P0/P1 | `N=λE[T]/(Cρ)`把C并发能力、ρ利用率和goodput曲线混成一式；`E[T]`混合prefill/decode、排队；不能直接采购 | 改为粗估上界；容量以分桶goodput曲线和分布模拟为主；显式加入权重/KV/故障域/冷启动 | P50/P95/P99 ISL/OSL、SLO、整数副本、冗余可复算 |
| `:217-237` | PromQL/命令 | P0/P1 | prefix cache metric分母未验证；`DCGM_FI_DEV_GPU_UTIL`裸指标缺PromQL聚合/标签；bench命令版本敏感 | 先列 `/metrics`验证；PromQL按model/instance/tenant聚合；命令附版本和失败路径 | 指标存在、分母正确、结果与请求日志对账 |

### 1.4 第 17 章：成本与推理经济学

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `cost-optimization.mdx:19-24` | TL;DR数字 | P0 | 输入/输出150×、缓存22/53%、PD1.3–2.3×、Spot50–70%混合算例/厂商/论文，缺统一前提 | 每条标证据等级；150×改指定70B/H100算例；删除无条件范围 | 模型/硬件/版本/ISL/OSL/SLO/价格日期齐全 |
| `:36-74` | 单位经济/输入输出 | P0/P1 | `$ / M token`公式把goodput、缓存节省直接相乘，可能重复计算；70B 0.035s/1.04s/150×忽略KV/通信/batch/量化 | 拆“资源成本/有效产出/客户计费”；算例标理论上界；缓存节省单独进入输入token成本 | raw token、达标token、计费token三种分母明确 |
| `:76-121` | 缓存盈亏公式 | P1 | 公式适用于特定三价契约；写入是否落在未命中侧、TTL、重复写、共享前缀归属未定义 | 明确租户/请求/前缀级计费事件和steady-state假设；首写、续租、失效单独建模 | 事件账本与公式在h=0/0.5/1和TTL切换下对账 |
| `:123-142` | 技术-成本表 | P1 | PD1.3–2.3×、Redis2GB/s、混合线性1/3–1/4、扩散“大幅”等仍是无口径结论 | 每行改“候选影响/测量入口”，数字移到有来源的案例表 | 每项有同SLO A/B结果或删除数字 |
| `:144-160` | Spot | P1 | 50–70%缺云厂商/实例/区域/时间；AWS两层信号行为版本敏感；“重算不进客户账单”是计费政策不是技术事实 | 补云厂商文档、region/date、驱逐路径；成本分母明确是否计重算 | 故障注入收到/收不到通知、重复计费和续跑均通过 |
| `:201-241` | 成本计算器 | P0/P1 | 代码只算GPU卡时，忽略存储/网络/电费/运维；PD示例仍用8 GPU且把1.8×直接当goodput；折旧bash无计算输出 | 输入拆卡时、存储、网络、电力、运维和实例数；PD用实际P+D资源；输出原始/达标/计费分母 | 与月度账单/计量事件和A/B goodput对账 |

## 2. 第三部分统一字段验收

- API字段：标“官方标准 / 建议契约 / 当前实现”之一，补schema、版本、兼容测试和负例。
- 缓存字段：定义key、租户边界、版本、分母、TTL、失效、重试和所有权。
- 容量字段：必须有ISL/OSL分布、batch、并发、KV/权重/workspace、安全水位、SLO和故障域。
- 观测字段：指标名、标签、分母、时间边界和聚合方式必须可从原始事件重算。
- 成本字段：区分资源成本、有效产出、客户计费；不要用goodput/缓存节省重复乘除。
- 命令字段：固定版本、成功输出、失败路径、产物位置；概念YAML和伪代码必须明确标注。

## 3. 第 16–17 章及观测/计费页补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `observability-slo.mdx:19-24,36-60` | goodput/硬件指标 | P0 | `fb%`再次被当DRAM吞吐；ρ=.7 P99≈15倍只适用于M/M/1指数服务 | 用 `DCGM_FI_PROF_DRAM_ACTIVE`、Nsight或实际memory throughput；M/M/1标近似，真实用多服务台/实测曲线 | B=1/多副本曲线，监控字段真实存在 |
| `:110-125` | TPOT SLO | P1 | “TTFT看P50够用、TPOT默认P95”会无依据降低SLO分位数 | 同时报P50/P95/P99；签约分位由契约和样本量决定 | SLO表含分位、窗口、样本量 |
| `:159-187` | 容量公式 | P1 | `N=λE[T]/(Cρ)`把KV并发上限当SLO工作点；Little公式不能替代goodput曲线 | 改“在途上界”；实例承载率用按ISL/OSL分桶的goodput@SLO曲线 | 故障冗余、P99、整数副本可复算 |
| `:217-237` | PromQL/压测命令 | P0/P1 | goodput只按TTFT，漏ITL/E2E；裸DCGM指标不是PromQL；metrics分母/labels未验证 | 请求级SLO事件表计算request/token-goodput；先curl `/metrics`确认类型/分母；固定bench版本 | 同窗口、model/tenant标签、失败/超时样本可复算 |
| `part4/observability-platform.mdx:23-76` | DCGM/PromQL | P1 | DRAM_ACTIVE依driver/profiling；“顶满就加卡/量化”忽略kernel、拓扑、调度；query缺recording rule/空流量处理 | 改候选瓶颈证据；与stall、ITL、trace联合；promtool lint和低流量保护 | 字段存在/缺失均有替代诊断路径 |
| `part4/load-testing-platform.mdx:42-199` | 工具状态/trace replay | P0/P1 | GuideLLM/AIPerf/inference-perf/llmperf状态缺日期和官方release；`<m>/<r>`不可复制；空CSV IndexError、未`raise_for_status`、SSE/5xx未校验 | 固定repo/tag和核验日期；空trace非0、HTTP/SSE校验、记录status/first_byte/output_tokens；区分request/token-goodput | 空文件、429/500、断流、正常SSE四路径 |
| `reference/metrics-api.mdx:9-118` | 指标契约/PromQL | P0 | “所有指标带model_name/engine”“V1真实导出”缺tag/commit/日期；goodput PromQL只看TTFT且rate窗口错位 | 页首固定版本/日期，放`curl /metrics`快照；“所有”改“该版本观察到”；请求事件表为权威 | 升级版本diff检测、同窗口同标签对账 |
| `cost-optimization.mdx:19-43` | TL;DR/成本公式 | P0 | 150×、PD1.3–2.3×、Spot50–70%无条件；`有效产出=吞吐×goodput×缓存节省`把缓存节省误当输出吞吐乘数 | 拆资源成本、request/token-goodput和输入缓存成本；缓存不直接乘输出吞吐 | 共址/PD/缓存三账本可复算 |
| `:49-74` | 70B算例 | P1 | prefill漏attention、decode漏KV/通信/有效带宽；150×/RAG/agent墙钟比例只属指定算例 | 标“一阶算例”，列模型/硬件/TP/ISL/OSL/忽略项 | 脚本、实测和goodput分开 |
| `:76-121` | 缓存盈亏 | P1 | 1.25/2.0写入倍率、0.1折扣是供应商契约，不是通用事实；partial hit/首写/TTL/重复写未建模 | 标合同/版本；增加首写、续租、失效、部分命中事件 | h=0/0.5/1和TTL切换可对账 |
| `:123-199` | 成本映射/Spot/绿色 | P0/P1 | PD、Redis、MLA、Spot、24kW跨来源；tokens/watt和$/M漏整机功耗、固定成本、失败重跑 | 每项改候选起点/来源快照；全池成本含存储、网络、PUE、固定成本和重试 | unit economics敏感性表 |
| `:201-241` | 成本计算器 | P0 | `hours_per_mtok`未使用；PD仍使用8 GPU并把1.8×当吞吐；价格无日期/来源 | 参数拆 `p_gpus,d_gpus,network,storage,retry_overhead`；删除未用参数；所有价格标假设 | PD总资源、账单和A/B goodput对账 |
| `datacenter-tco-deep-dive.mdx:23-138` | TCO/电费/命令 | P1 | 峰值功耗×util漏idle/base/PUE变化；11%、40%、18–24月无来源；命令无账单schema | `P=idle+dynamic(util)`，PUE按时间序列；阈值改敏感性输入；补电表/DCGM/账单字段 | 低/中/高负载功率与账单可复算 |
| `metering-billing.mdx:63-329` | 幂等/计费/schema | P0/P1 | request_id作为唯一键会误合并新业务请求；SSE断流不能靠错误体补偿；schema缺attempt/status/price_version/event_time；金额/重试/缓存可能双计 | 分 `logical_request_id/attempt_id/idempotency_key`；结尾SSE usage或调整单；Decimal/最小货币单位；按状态去重 | 首次成功/重复、断流、同key不同body、迟到事件、价格版本测试 |
| `batch-offline-serving.mdx:21-256` | Batch/成本代码 | P0/P1 | 24h/50%折扣、batch compute-bound、吞吐和 `1−interruption_rate×rerun_cost`均是示例；命令不可直接运行；漏存储/编排/重跑 | 标建议契约/算例；输入实例、存储、事件总线、重试、Spot；固定版本命令 | 饱和、取消、部分失败、Spot中断Monte Carlo |
| `guardrails-serving.mdx:43-243` | 级联/流式策略 | P0/P1 | 1/10、1/5、p=30%/2%、50ms无条件；流式拦截、fail-open/closed、错误码和审计未定义 | `Σ调用率×阶段成本`；按风险类别校准；定义SSE终止、policy_id、不可重试错误码和审计 | 正常、policy block、5xx、断流和版本灰度四路径 |
| `multimodal-serving.mdx:38-179` | 视觉token/encoder/脚本 | P0/P1 | 40% MFU、72ms、token公式、180MiB/10.5GiB及“encoder不到千分之一”仅属特定config；processor/merge/flags版本敏感 | 以目标processor实际token、有效FLOPs和SLO复测；能力按引擎tag矩阵；成本函数显式价格版本 | 图/视频/文本trace、视觉token、KV、encoder模式和计费事件对账 |
| `speech-serving.mdx:40-170` | RTF/API | P1 | `1/RTF×.7`、全双工资源倍数和API字段缺模型/管线/供应商条件 | 标单阶段基线；端到端pipeline压测；固定网关契约和版本 | 半/全双工、chunk/采样率、空音频、断流和非2xx测试 |
| `reliability-and-failover.mdx:31-209` | 故障/重试/可用性 | P0/P1 | 未初始化显存静默错误和公开issue需一手复核；`Last-Event-ID`不代表系统支持续传；`request_failure_total`与metrics-api不一致；RPO/RTO和drain缺契约 | 改条件性风险表；统一重试/幂等/首字节语义；按实际 `gw:requests_total` 或 `request_success_total` 派生；RPO拆推理/业务/计费状态 | 半传输、校验失败、未初始化保护、断流、503、SIGTERM、重复计费和RTO演练 |

## 5. 第 12–13 章及网关/安全/缓存语义页补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `maas-architecture.mdx:19-24` | TL;DR/数字 | P0 | “L1→L2最大分水岭”、2副本、3–5人年无组织、流量、SLO和成本口径 | 改“本手册成熟度模型/示例起点”；人力改项目估算模板 | 团队规模、流量、SLO、组件版本和成本可复算 |
| `:107-122` | 控制面/数据面一致性 | P1 | 强/最终一致和“选错实例只是多算一次”过度概括，旧KV/跨租户/版本错配可能是正确性或安全事故 | 按模型版本、KV键、租户策略、健康/负载视图拆分一致性；给失效协议 | 旧KV、切流、回滚、stale route故障测试 |
| `:161-240` | API/YAML契约 | P0 | key/usage/quota/models缺schema、RBAC、幂等、分页、错误码；YAML/metrics不是可部署schema；flags版本敏感 | 首屏标“建议契约（非已实现协议）”；补OpenAPI、Idempotency-Key、401/403/409/429/5xx、health/metrics路径；概念YAML明确不可部署 | schema lint、重放幂等、权限越权、错误响应、metrics成功/失败路径 |
| `gateway-routing-tenancy.mdx:19-24,77-89` | 路由数字/公式 | P0 | 10副本轮询8%、亲和80%和“命中率差=Prefill差”只在均匀会话/稳定副本/单前缀假设成立；部分命中和热实例漏建模 | 分别定义请求命中、命中token、完整前缀；改合成算例 | trace、网关重复率、cached_tokens、goodput和ITL P99对账 |
| `:43-55,107-217` | 字段透传/一致性哈希/usage | P0/P1 | 未知字段盲目透传可能注入未验证安全字段；schema/tenant需进入键；哈希偏差公式非标准；stream usage/重试边界不清 | 白名单+未知字段策略；键含模型/adapter/租户/模板版本；公式标模拟；定义幂等与末chunk缺失 | 未知字段、schema、stream断开、429/503、越权和重试去重测试 |
| `gateway-traffic-control.mdx:20-167` | CPU/分词/SSE | P1 | “全部CPU”、fast tokenizer flag、token差异和write/flush次数均实现相关；流中重试无副作用边界 | 改“常见实现”；固定tag；默认禁透明stream retry，仅幂等且未产出可重试 | CPU profile、慢客户端、取消传播、重试风暴压测 |
| `request-lifecycle.mdx:43-126` | E2E/trace/curl | P1 | E2E可能重复TTFT/首token；量级无条件；span合计不适用于并行/overlap；curl和trace schema不完整 | 明确 TTFT 边界，拆wall-clock/exclusive time；固定endpoint/header/timeout和OTel属性 | span可重建E2E，4xx/5xx/连接复用路径可判定 |
| `control-plane-api.mdx:11-123` | Admin API | P0 | `/admin/v1`、强一致、Git+DB双写、6个月审计缺OpenAPI/RBAC/ETag/异步operation；`quotits`拼写错误；PUT示例不可运行 | 标建议契约；补schema、RBAC、If-Match、Idempotency-Key、202 operation、409/422/429/503、outbox；修正`quotas` | mock server创建/重复PUT/冲突/dryRun/异步/回滚测试 |
| `service-mesh-llm.mdx:17-121` | Envoy/Istio/长流 | P1 | proxy timeout/buffer/retry随版本；流式透明retry有副作用；HTTP/3和`X-Accel-Buffering`语义被泛化 | 固定代理版本；流式默认禁透明retry；按Nginx/Envoy分别给配置 | config dump、慢客户端、断流、buffer、drain和重试测试 |
| `large-scale-connections.mdx:23-208` | 连接容量/sysctl/压测 | P0/P1 | fd/端口公式漏worker/metrics/监听；容器内sysctl可能改错namespace；`tcp_tw_reuse`/TIME_WAIT依内核；Python压测未鉴权/状态/异常，任务可打爆本地 | 节点级sysctl并注明风险；固定内核/代理；限并发semaphore、timeout、raise_for_status、取消传播 | 1万/10万连接、slow client、OOM/fd/conntrack、取消和失败分类 |
| `security-governance.mdx:19-132` | 租户/KV/PII/审计 | P0/P1 | tenant进KV key、KV反推原文、TTL删除、6个月留存、PII入模前、权重签名等混合安全原则/法域/攻击模型 | 拆技术键、计量归属、权限域和存储删除；留存按法域/合同冻结；PII默认入模前但允许受控路径 | 跨租户、删除/备份、残留扫描、PII映射、恶意制品和审计测试 |
| `streaming-implementation.mdx:20-151` | SSE/UTF-8代码 | P0 | `errors='ignore'`会丢不完整UTF-8；finish/usage事件语义和Pydantic对象未定义；代理header被泛化 | 用 incremental decoder；finish/usage独立事件；标概念骨架或提供完整fixture | emoji/截断字节、B>1、finish_reason、usage、代理缓冲测试 |
| `prompt-cache-semantics.mdx:28-199` | 厂商契约/价格/键 | P0/P1 | GPT-5.6、1024/128门槛、TTL、断点、95%折扣、GPU本地存储等动态产品事实无版本/来源；跨厂商混成统一契约 | 按厂商/模型/日期拆表；未知标待核验；自建KV不要从厂商行为直接推导 | 官方文档、API响应、TTL、usage和账单逐项对账 |
| `semantic-caching.mdx:33-188` | 理论/攻击/代码 | P1 | `γd`与服务成本单位不一致；NP-hard断言缺问题定义/来源；命中率/收益范围无任务/SLO；概念代码未定义变量且query/response参数错位 | 改简化决策模型，修集合符号；给威胁模型和质量CI；标伪码或补mock | 合成数据、paraphrase set、跨租户/侧信道/敏感绕过测试 |
| `lora-adapter-serving.mdx:40-255` | 显存/flags/动态resolver | P0/P1 | 显存和“秒级挂载/与spec不兼容”缺revision/负载；resolver使用私有`s3fs._get`、不稳定`hash()`、async阻塞、无鉴权 | 固定tag/config；概念伪码改公开API、sha256、稳定ID、executor和租户授权；动态端点默认禁用 | mock S3恶意路径/签名失败/重启ID稳定/旧新adapter并发/KV隔离 |
| `embedding-rerank-serving.mdx:20-318` | 任务/容量/API | P0/P1 | CPU/GPU成本和QPS数字无模型/runner/batch；pooling flags/端点/字段版本敏感；`<model>`不可复制 | 绑定model revision/vLLM tag；实际processor/vector norm/shape校验；启动命令加health/HTTP错误 | 固定模型输出、norm、QPS/P99、向量库写入和unsupported runner路径 |

## 4. 第三部分统一事实源

以下字段必须在全平台层只保留一份权威定义，其余页面只链接：

| 字段 | 权威定义应包含 |
|---|---|
| `request-goodput` / `token-goodput` | 请求级SLO、ITL/TTFT/E2E门槛、时间窗口、分母、失败/取消处理 |
| 缓存命中率 | token/request分母、完整/部分命中、TTL、租户、模型/版本和指标来源 |
| 计量事件 | logical/attempt/idempotency、status、event_time、pricing_version、retry/重算、币种和舍入 |
| 成本分母 | 原始token、达标token、计费token、失败重跑、存储/网络/电力/固定成本 |
| API契约 | 官方标准/建议契约/当前实现、schema、版本、兼容矩阵和负例 |

## 5. 第 14–15 章 KV/弹性深挖页补充

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `kv-pooling-control-deep-dive.mdx:98-119` | TTL公式 | P0 | `u(T)`推导出的 `T*=1.2785τ`错误；方程只有x=0，不存在该极值 | 删除1.28τ；按复用间隔分布做离散扫描/仿真；闭式需重定义目标函数并证明 | 数值扫描与导数一致；不同τ不再宣称通用阈值 |
| `kv-storage-media-deep-dive.mdx:263-280` | SSD寿命代码 | P0 | DWPD寿命少乘365，代码/注释/输出不一致 | `rated_gb_per_day * 365 / actual_gb_per_day`；统一TB/GiB、DWPD/TBW、WAF | 3.84TB/1DWPD/WAF5/200GB日≈3.9年；WAF1.3≈15.1年 |
| `graceful-degradation-deep-dive.mdx:90-137` | 容量表/脚本 | P0 | TP表忽略act=2GB但脚本计入，TP1/2 KV不可复算 | 统一 `HBM*u-weight/TP-act-workspace`，标GB/GiB并对齐脚本 | TP1/2/4/8/16表格、脚本、引擎日志一致 |
| `kv-storage-system-overview.mdx:165-172` | 重算/迁移公式 | P0 | 70B dense写177µs，实际70B/400TFLOPS约350µs，疑似混入37B active | 明确70B dense或37B active单一口径；计序列化、握手、拥塞、并发、SLO | 重算/迁移A/B曲线 |
| `kv-cache-infra.mdx:19-30,109-136` | Redis临界 | P0 | “>2GB/s才划算”与代码8B≈3.0、7B≈1.6、70B≈0.9、MLA≈0.4矛盾 | 改交叉点公式；2GB/s仅某8B/H100工作点 | TL;DR与每模型代码同口径 |
| `kv-cache-infra.mdx:84-90` | 厂商性能数字 | P0 | ParaCache TTFT−89%、吞吐26–27×、PD TTFT−95%缺模型/硬件/负载/SLO/基线且为自报/二手 | 补原始URL与条件；不能核实删数字改测量方法 | 每数字可回到一手表格并复算 |
| `kv-cache-infra.mdx:44-72,158-186` | 分层/热度/键 | P1 | 标称/有效带宽混杂；Redis/对象存储同L3；元数据QPS/热度未定义窗口；七维键遗漏tokenizer/template/RoPE/tenant/backend/编辑策略 | 拆介质与有效RTT/BW；定义事件/窗口；键分必需/实现依赖/隔离字段并绑定connector版本 | 同token不同template/RoPE/tenant/backend不会误命中 |
| `kv-cache-infra.mdx:222-282` | ROI/命令 | P0/P1 | ROI混用GB/s、$/GB月和¥；metrics分母未固定；`<chunk_hash>`会诱导复制缺完整键 | 统一币种/时间单位；查询先确认metrics；键示例标不可复制或补全 | ROI量纲可审计，指标失败路径明确 |
| `kv-storage-system-overview.mdx:15-27,83-113,200-252` | 一致性/容量/命中 | P0/P1 | 弱一致“保证不读错KV”只是目标，旧epoch可能静默错读；容量漏weight/workspace；命中分母/命令未固定 | 加epoch/generation fencing/checksum；拆单请求/聚合/消息率；定义request/token/transport hit | 注入旧/孤儿/重复副本必须拒绝或重算 |
| `kv-storage-media-deep-dive.mdx:13-209` | 延迟/NVMe/FDP | P0/P1 | HBM/DRAM/PCIe/NVMe/RDMA把延迟、RTT、峰值混表；4KB随机与1MiB顺序混用；HBF/FDP多为二手/厂商宣传 | 增方向、消息大小、单向/RTT、平台；分4KB IOPS/P99和顺序带宽；前沿数字标快照 | 每行来源或microbenchmark，FDP实际firmware测WAF/TBW |
| `kv-eviction-policy-deep-dive.mdx:9-206,274-288` | 驱逐/仿真 | P1 | 链式哈希级联、Belady/TinyLFU/S3FIFO结果被过度推广；脚本/metrics不存在或分母不明 | 改条件性结论；多seed/扫描/漂移/大小/共享引用；分Redis/引擎/request-goodput指标 | 命令可运行或明确概念，CI和分母可复算 |
| `kv-pooling-control-deep-dive.mdx:32-249` | 控制面公式 | P0/P1 | 元数据QPS、2M ops/s、0.1%泄漏、目录10倍、沉浮不等式未定义协议/单位；T*推导错误 | 标概念协议/稳态toy；统一秒或货币单位；用trace+Monte Carlo替代硬门槛 | 写失败/重建/孤儿发现/目录波动和成本产物 |
| `cache-edits-deep-dive.mdx:31-175` | Cache edits/代码 | P1 | 2.2–5×缺模型/SLO；重旋转非简单反向正向；edits与链式哈希可用namespace/策略键共存；toy除零/脚本不存在 | 绑定论文/模型/α/SLO；策略版本进键；修mock/zero；定义TTFT/质量CI | 同样本全量/edits三策略可复跑 |
| `scheduling-autoscaling.mdx:19-443` | 弹性/重建/容量 | P0/P1 | 3–8/15–40min、10–15%热备、84GB/12.5GB/s、k*=3.6、故障率5%、custom metric和AIMD无环境/版本；TP/PP组重建过绝对 | 改项目起点/指定拓扑算例；绑定K8s/Grove/LWS版本；补启动分布、Pending、P/D容量、SLO | 1/8/72卡和不同存储出口故障/扩容演练 |
| `capacity-planning.mdx:26-146` | 容量公式/脚本 | P0/P1 | 混用token-goodput/QPS/平均服务时间/并发；忽略P/D、cache、长度分布、batch、headroom | 拆request/token capacity；输入P50/P90/P99、P/D曲线、cache hit、SLO，卡数ceil/headroom | 不同ISL/OSL同QPS不能给同卡数 |
| `config-search-methodology-deep-dive.mdx:19-244` | 搜索/统计 | P1 | 剪枝比例、±50/±20/±5%、δ>28%是假设；mem_ok漏workspace/graph/碎片；P99非正态 | 标待校准算例；支持配对bootstrap/CI/真实config；剪枝不写通用比例 | 候选稳定性、非整除shape、异方差和热身测试 |
| `graceful-degradation-deep-dive.mdx:36-319` | 降级/重算/状态机 | P0/P1 | “只取决TP/PP”“DP/EP可继续服务”、ISL*=58、迁移公式、N≥3和可用性公式过泛；容量表/脚本不一致 | 绑定引擎/并行组；统一容量账；按重算/迁移/拒绝和SLO决策；分别报availability/goodput/degradation时长 | DP/EP/TP/PP故障注入和三策略A/B |
| `incident-management.mdx:11-212` | 事故策略 | P1 | SEV/5min/错误预算阈值/MTTR是组织策略；命中率骤降不等于输出错误 | 标项目政策/日期；定义业务影响、SLO、缓存/输出错误和回滚namespace | 事件回放判级一致，MTTD/MTTA/MTTR分开 |
| `multi-region.mdx:17-138` | 多区容量/RTO/RPO | P1 | AZ/Region延迟、N+1、10–15min、1/(1-h)和跨区缓存假设无provider/流量/缓存分布 | 按云/Region/网络实测；RPO拆会话/业务/计费账本；切流按full/partial/miss模拟 | AZ/Region/冷缓存/DNS/存量流四场景演练 |
