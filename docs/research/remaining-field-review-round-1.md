# 服务商篇、部署工程篇、Labs、附录、Reference、Introduction 字段级审阅

> 本报告覆盖第四部分之外的剩余页面。重点是交付现场可执行性、实验可复现性、API契约边界、引用/承诺准确性和安全风险。

## 0. 机器基线

- 全库 `node scripts/validate.mjs --json`：250 页，0 error / 0 warn / 0 info / 0 known。
- 机器门禁不能判断：命令是否可复制、施工清单是否真的可 apply、实验是否存在配套代码、API 是建议契约还是已实现协议、数字是否有一手口径。

## 1. 首轮高风险字段

### Labs / Reference / Appendix / Introduction

| 位置 | 字段 | 级别 | 问题 | 最小替换 | 验收 |
|---|---|---:|---|---|---|
| `labs/index.mdx:9,72-95` | 实验承诺/验收阈值 | P0/P1 | “每个实验完整可运行”、30% TTFT、α误差<10%、64×64≥50%、1.5×/1.6×等阈值缺环境/模型/硬件/代码状态；部分实验可能只有文档 | 将“完整可运行”改“页面级实验说明，代码状态见映射”；每项列依赖、是否必需GPU/RDMA/FPGA、示例阈值与项目门禁分开 | 每实验有仓库路径、commit、启动命令、预期产物和失败路径 |
| `labs/index.mdx:38-59` | 环境/目录 | P1 | `python3.11+ && pip install`不可执行 shell；未锁版本/requirements/目录是否真实存在；K8s/FPGA/RDMA前提混在一表 | 改成分平台安装清单和锁文件/镜像digest；命令拆开 | clean环境可执行，失败时明确缺依赖 |
| `reference/index.mdx:17-33,45-67` | API契约 | P0 | “只增不改”、`/v1/models.capabilities`、usage计费、错误语义写成平台规范，未说明建议契约还是已实现协议，也无schema/兼容测试 | 首屏标“建议契约（实现以网关版本为准）”；补OpenAPI/schema、版本、兼容入口；官方OpenAI字段与本项目字段分开 | schema lint、兼容测试、负例和版本差异表 |
| `reference/openai-api.mdx` | OpenAI兼容 | P0/P1 | 错误码、Last-Event-ID、Retry、usage、重试示例可能误导成官方标准/可能重复副作用 | 标“本项目建议兼容子集”；重试仅幂等/未产出/有idempotency key；补官方链接 | 503、stream断流、tool调用、重复请求和usage末包测试 |
| `reference/connector-api.mdx` | Connector代码 | P0 | `self.pending`字典调用`layer_barrier`、`chunk_size`未初始化、接口签名不一致，骨架不可运行 | 改任务对象/字典索引、初始化chunk_size、统一接口；标伪代码或补mock | mock运行、错误路径、层加载顺序和签名测试 |
| `reference/metrics-api.mdx` | 指标契约 | P0 | “所有指标带model_name/engine”、V1源码路径和指标类型缺tag/commit/日期；PromQL goodput可能漏SLO | 固定版本快照和`curl /metrics`；“所有”改“该版本观察到”；请求事件表作权威 | 升级diff、分母测试、request/token-goodput对账 |
| `reference/model-sizing-cheatsheet.mdx` | 规格/容量表 | P1 | H100/H200/B200/MI355X/Rubin/昇腾和MLA/DP规则缺逐项官方规格、日期和实现前提 | 每行厂商URL/快照日期/dense-sparse/支持矩阵；架构规则改条件句 | 规格可复核；模型config→容量脚本一致 |
| `appendix/benchmarks.mdx:120-155` | 数字/命令 | P0 | 525%、30×、9×/11.6×、tokens/s等混不同论文/基线；bash续行反斜杠后有空格和注释，复制失败 | 每数字补模型/硬件/ISL/OSL/batch/SLO/来源；修续行；无口径删数字 | 命令可复制，结果文件/失败路径齐全 |
| `appendix/faq.mdx:24-150` | FAQ阈值/事实 | P0/P1 | α≥.6、S>1.15、缓存60–95%、Redis2GB/s、样本量6000/24600、70B 0.28/8.4s均缺假设；OpenAI重试代码重试所有500+ | 改示例起点/测量方法；补统计假设；重试按幂等/未产出排除503/stream | FAQ数字可复算；重试四路径测试 |
| `appendix/code-mapping.mdx:9-60` | 代码承诺 | P1 | 声称每章有可运行最小实现，但状态大量是“规划”且仓库目录未必存在 | 改“规划蓝图/非现有代码”，列当前真实目录和状态 | 映射表与实际文件/实验commit对账 |
| `introduction/knowledge-map.mdx:32-40` | 学习承诺 | P2/P1 | “一周内跑起来”缺GPU、下载、网络、预算前提；新人无法按承诺规划 | 加CPU/受限网络替代路径和环境预算 | 读者可按环境选择路线 |
| `introduction/getting-started.mdx:15-31` | 安装命令 | P1 | npm/pnpm/yarn/bun并列但固定npm，lockfile/Node版本不清 | 指定唯一推荐包管理器、Node版本和lockfile | clean checkout可复现 |

## 2. 服务商篇补充字段清单

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `discovery-and-design.mdx:9-108` | 项目规模/方案模板 | P1 | 失败根因80%、半天30问、无IB/合规/双活/成本断言无样本/法规/拓扑；模板缺Owner/输入/输出/阻塞 | 改团队经验假设；每条条件化；模板加Owner/输入/输出/验收/阻塞 | 历史记录、法规/拓扑来源、缺项会阻止评审 |
| `project-playbook.mdx:13-113` | 阶段/灰度/报价 | P1 | 3–5天、POC10天、4–8周、1–2周、5→25→100%、7天SLO、8/32/128卡工时和3-4-2-1付款无客户依赖/样本/合同条件 | 全部标“示例基线/可谈判模板”；加开始条件、样本、SLO、延期/失败、客户配合和法务字段 | 每阶段证据产物、每档最小请求数、CI和合同附件一致 |
| `enterprise-deployment.mdx:9-98` | 物料/信创/SBOM | P1 | 镜像8–15GB、模型32GB、pip2GB、CANN/vLLM-Ascend/MindIE组合和完整功能/安全工具命令缺版本/支持矩阵/阈值 | 固定digest/model revision/lock；每组合版本/支持/降级路径；syft/trivy版本、severity和豁免流程 | SHA256/离线安装/SBOM/CVE处理可复核 |
| `service-catalog-sla.mdx:13-75` | SKU/SLA/credit | P0/P1 | 4h/1h/30m响应、99.5/99.9、价格、排除项和赔偿是合同条款；credit公式可负；后文P1响应时间冲突 | 标非法律意见/示例SKU；统一响应/更新/恢复/解决时钟；`credit=max(0,...)`；法务冻结 | 目录/合同/通知同一版本，99.97不产生负credit |
| `managed-ops-runbook.mdx:9-189` | 阈值/PromQL/Bash | P0 | 毛利、15–30分钟、KV85%、磁盘80%、缓存/接受率/token偏差阈值无基线；`max()`不是合法PromQL、q函数空值/HTTP/0除、health失败仍继续 | 改项目起始阈值；用`max_over_time`、HTTP/jq/零分母/失败即红；补授权/低峰混沌演练 | 空指标、Prom不可达、多租户、0分母、health失败测试不误判 |
| `pricing-and-unit-economics.mdx:22-114` | 毛利/价格/LTV | P0/P1 | `成本×(1+m)`是markup不是margin；费率、1.8驻场、1.3信创、毛利/续约/LTV阈值无市场/团队/cohort口径 | `报价=成本/(1-margin)`；价格标历史快照/地区/税/角色/利用率；月/年cohort统一 | 成本100、毛利50%得价200；LTV/CAC可复算 |
| `compliance-and-licensing.mdx:9-129` | 法规/License | P0/P1 | 备案主体、私有化合规、6个月留存、备案周期、模型系License和再分发结论缺法源/地域/revision；不能由SOW绝对转移责任 | 标“截至日期初步技术判断/非法律意见”；逐revision license/法规/法务签核；留存/备案/责任做待确认字段 | 法规/License原文、客户法务、NOTICE和制品清单可追溯 |
| `provider-multi-tenant.mdx:21-164` | 隔离/成本/人力 | P1 | 16卡、30%、缓存50%、1–3客户/1人等无容量/合规/计量口径；跨租户复用、删除和账单分摊政策未定义 | 默认不跨租户复用；显式共享模板另建权限域/TTL；成本和人力改历史基线 | 跨租户探测/删除扫描/账单复算/故障域和人力模型 |
| `client-onboarding.mdx:20-193` | 重试/幂等/联调 | P0/P1 | X-Request-Id≠服务端幂等键；429/503/stream断线重试非通用；2s/10s/5s/300s和2周/80%无契约/样本 | 使用Idempotency-Key和logical/attempt ID；区分HTTP、连接、流重试；timeout按预算冻结；UAT共同签署 | 非幂等tool不重复副作用，断流/Retry-After/超时和UAT报告可复核 |
| `contracts-and-liability.mdx:15-185` | 合同/法律/可用性 | P0 | 输出责任“永远不在平台”、24/72h通知、零留存、KV TTL和滑动窗口credit有法律/公式风险；滑动窗口会重叠计数且credit可负 | 标责任分配初稿；法务冻结；按连续失败区间计时，credit `max(0,...)`；RPO/RTO/DPA字段化 | 1/5/15分钟事故、维护/排除、争议原始数据、DPA和通知演练 |
| `contracts-and-liability.mdx:109-119` | 验收用例 | P1 | AC-01等小样本/99%/P99阈值缺模型、硬件、版本、CI；一次成功不等SLA | 补负载/样本/统计方法/CI/失败重跑 | 第三方从trace复算，验收与售前基线一致 |
| `delivery/* 全部` | 引用/版本/法律 | P1 | 价格、SLA、合规、License、响应和经验阈值多无一手链接/核验日期 | 每页首屏版本/日期/证据等级/非法律意见；法律/License逐项一手链接 | 每数字/法律断言有来源或明确项目待确认 |

## 3. 部署工程篇补充

完整字段级清单另见：[deploy-eng-field-review-round-1.md](deploy-eng-field-review-round-1.md)

最高优先级：

- `k8s-gpu-production.mdx:139-171`：manifest 含 `/*...*/`，不是合法 YAML，复制 apply 必失败。
- `single-gpu-tuning.mdx:45-55`：`pkill -f "vllm serve"` 会误杀同机全部服务。
- `activation-memory-management.mdx:96-101`：Bash 中裸 `torch.cuda.memory_summary()` 会 `command not found`，且 batch=1 不能排除 KV。
- `graph-compiler-stack-deep-dive.mdx:49-60,138-147`：RMSNorm 错误常量折叠；`model` 未定义会 `NameError`。
- `model-artifact-pipeline.mdx:81-96`：生成 MANIFEST 时会把 MANIFEST 自身纳入清单，形成自引用。
- `backup-and-dr-runbook.mdx:90-99`：`redis-cli --scan | xargs del` 是危险批量删除，没有 dry-run、ACL 和租户确认。
- `container-and-artifacts.mdx:25-67`：基础镜像、vLLM、entrypoint、tag 未固定，Harbor 配置字段需要版本核对。
- `tls-and-pki.mdx:44-95`：客户 CA 私钥放 K8s Secret 的风险；证书链深度判断和 `showcerts` 数量混淆。
- `network-and-ports.mdx:15-36`：Ray、6443、RDMA/TCP 端口清单过度泛化。
- `domestic-accelerators.mdx:80-148`：设备透传、占位镜像和 `label=disable` 建议存在安全/可运行性风险。

## 4. Labs / Reference / Appendix / Introduction 补充字段清单

| 位置 | 字段 | 级别 | 问题 | 最小替换/修复 | 验收 |
|---|---|---:|---|---|---|
| `labs/mini-inference-engine.mdx:63-188` | BlockPool/KV/模型语义 | P0 | `self.free`遮蔽方法；prefix命中未更新`n_computed`；toy hash碰撞；只输入新片段无历史KV，不能称完整PagedAttention/增量解码 | 改free_blocks/release；命中设置计算起点；定长token编码；标调度/块管理toy或补真实KV状态 | pytest全绿、OOM/释放/碰撞/全序列reference对齐 |
| `labs/mini-inference-engine.mdx:272-303` | 测试 | P1 | prefix断言恒真；释放前后未比较；TTFT≥30%无噪声带；continuous batching只比较step数 | 加命中token/计算token计数、free_blocks前后、warmup/CI和请求时间吞吐 | 注入错误必失败，性能阈值同环境基线 |
| `labs/benchmark-lab.mdx:101-208` | async/trace/报告 | P0 | create_task未gather；trace不等响应；全失败pctl对None；失败/成功分母、seed、环境、goodput混用 | task list+gather(return_exceptions)、记录HTTP/超时；空ok失败报告；固定seed/model/env；拆request/token-goodput | 空/部分/全成功、429/500、断流和漏项四路径 |
| `labs/index.mdx:7-95` | 实验承诺/阈值/环境 | P1 | “完整可运行”和30%/1.6×/85%/ITL+3%等阈值无依赖/噪声/代码状态；安装命令无版本，`python3.11+ && pip install`不可执行 | 现有/规划分开；阈值改项目门禁模板；锁依赖/镜像、CPU/无网路径、产物/失败路径 | 每实验入口、依赖、expected output和结果文件可定位 |
| `labs/deploy-production-maas.mdx:42-313` | K8s/安全/监控 | P0 | latest镜像、Secret明文、connector flags敏感；ServiceMonitor端口未命名；HPA缺Prometheus Adapter/APIService/指标；概念清单不能声称生产 | 固定digest/版本；ExternalSecret/KMS；named http port；补adapter/metrics schema；概念页明确不可直接生产 | kubeconform/dry-run、target UP、HPA随队列变化、secret扫描 |
| `labs/deploy-production-maas.mdx:317-378` | 故障/灰度 | P1 | `--force`绕过优雅停机；bench.py/AnalysisTemplate未提供；回滚阈值缺样本/窗口 | 分强杀与SIGTERM；补脚本/CRD/AnalysisTemplate；绑定SLO和质量CI | 恢复P95、流式在途、自动回滚可观察 |
| `reference/connector-api.mdx:78-120` | Connector骨架 | P0 | dict调用`layer_barrier`、chunk_size未初始化、签名不一致，运行必错 | 任务对象/字典索引、初始化、统一签名、mock | layer barrier/save/flush/get_finished/故障降级测试 |
| `reference/index.mdx:17-67` | API契约 | P0 | 只增不改、capabilities、usage和错误语义未区分官方/建议/当前实现 | 首屏标建议契约，补schema/version/兼容测试和差异表 | schema lint、官方字段与项目字段对照 |
| `reference/openai-api.mdx:9-191` | 协议/重试 | P0/P1 | 错误/Last-Event-ID/cached_tokens混官方标准；重试代码仍重试503/流式/非幂等工具 | 分官方/建议/已实现；仅幂等未产出500重试，排除503/stream/非幂等 | 500/503/断流/tool副作用/usage末包测试 |
| `reference/metrics-api.mdx:9-118` | 指标 | P1 | 所有label/类型和PromQL分母未固定tag；升级可能静默错 | curl快照、commit/date、recording tests和分母说明 | 目标版本指标非空、升级diff |
| `reference/engine-config-dictionary.mdx:23-160` | 配置词典 | P1 | 默认/支持只泛化官方文档；引擎/硬件/版本边界不清 | 页首tag/date，每行官方锚点，不确定默认改help确认 | 升级diff矩阵 |
| `reference/model-sizing-cheatsheet.mdx:89-180` | 规格/容量 | P0/P1 | 多代硬件和MLA/DP规则缺逐项来源和实现限定 | 官方规格快照、dense/sparse、模型config、全量/每rank/工作区账 | 公式与启动日志对账 |
| `appendix/benchmarks.mdx:106-155` | 数字/命令 | P0 | 论文/厂商数字无硬件/负载/SLO/直链；反斜杠后空格和注释导致bash续行失败 | 每数字补一手条件或删；修命令并加成功/失败输出 | 复制退出0、结果JSON/排查路径 |
| `appendix/faq.mdx:13-150` | FAQ阈值/重试 | P0/P1 | α/S/命中率/Redis/样本量/70B数字无条件；决策断言跨厂商/版本 | 改示例起点/方法/来源；按引擎/厂商分表 | 每项可复算/不可外推，重试四路径 |
| `appendix/code-mapping.mdx:9-143` | 代码承诺 | P0/P1 | “保证每章可运行”与大量“规划”状态冲突，`code/`目录非现状 | 改“规划蓝图/非现有代码”，列真实labs路径和状态 | glob/CI可证明状态 |
| `appendix/opensource-list.mdx` | 项目状态/许可 | P1 | 静态定位/许可/集成缺日期/官方仓库，动态描述与自身纪律不一致 | snapshot date+repo/docs/license，动态句条件化 | 链接和日期可追溯 |
| `appendix/learning-path.mdx:46-197` | 学习命令 | P1 | `<model>`、样本/三轮/±5%占位；Triton示例边界不全；Nsight版本敏感 | 固定fixture/版本/expected output/失败；无GPU/无网路径 | 新venv/GPU可复跑 |
| `introduction/knowledge-map.mdx:11-40` | 学习承诺 | P1 | “一周跑起来”缺GPU/下载/预算/网络和每日产物 | 加条件化里程碑、CPU替代和预算 | 限制环境也有可行路径 |
| `introduction/getting-started.mdx:13-130` | 安装/脚手架 | P1 | 多包管理器但固定npm；new/sync-nav语法需与AGENTS统一 | 唯一推荐包管理器/Node/lockfile；统一命令和成功输出 | clean环境创建页、check、sync-nav退出0 |
| `introduction/deep-dive-standard.mdx:90-116` | 写作契约/引用 | P1 | 要求量化但HiCache/Mooncake无一手URL/日期；链接存在不等内容覆盖 | 证据等级/缺口状态/官方URL；允许无自测只给方法 | 每优化点六字段可定位 |
| `introduction/structure.mdx` | 导航/事实源 | P1 | structure/sidebar/附录F易漂移，规划与现状混合 | 声明vocs事实、structure规划、F映射快照；CI对账 | 三处无差异或差异显式 |

## 3. 剩余页面统一验收模板

- 交付页面：每条 SOP 有前置、命令、预期输出、失败路径、回滚、负责人和产物。
- 实验页面：依赖、版本、输入、seed、warmup、重复次数、原始结果、统计方法和阈值。
- API/reference：标官方标准/建议契约/当前实现；schema、版本、兼容测试和负例齐全。
- 附录数字：一手来源、模型/硬件/负载/SLO/样本量/日期；否则改测量方法。
- 学习/代码承诺：区分现有可运行代码、伪代码和规划目录。
