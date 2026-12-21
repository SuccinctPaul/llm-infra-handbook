# `src/pages/deploy-eng` 字段级逐段审阅

范围：14 个页面，覆盖版本矩阵、镜像/制品、网络端口、TLS/PKI、K8s GPU、模型加工、RAG、备份容灾、现场诊断、交付文档、GPU RMA、国产加速卡。未修改正文。

机器基线：`node scripts/validate.mjs --json` 通过，250 页，0 error / 0 warn / 0 info / 0 known。

## P0：复制即失败、破坏性操作或安全错误

| 文件:行号 | 字段类型 | 级别 | 规则 | 问题 | 最小替换 | 验收标准 |
|---|---|---:|---|---|---|---|
| `k8s-gpu-production.mdx:139-171` | YAML/可运行清单 | P0 | 人工清单2、MDX教学 | `topologySpreadConstraints: [/* 上文两条 */]`、`securityContext: {/* 上文 */}` 是非法 YAML；复制 `kubectl apply` 会失败。`resources` 与 probe 也只是占位 | 改成完整合法 manifest，或明确标注“不可 apply 的结构草图”；将引用内容展开 | `kubectl apply --dry-run=server` 通过；再用固定集群做 rollout/health 验收 |
| `single-gpu-tuning.mdx:45-55` | Bash/运维安全 | P0 | 人工清单2、安全 | `pkill -f "vllm serve"` 会杀掉同机所有匹配服务，无 PID 隔离、trap、端口/启动失败处理 | 使用 `$RUN_DIR`、PID 文件、`kill "$pid"`、`trap`、health timeout；参数先校验非空 | 两个实例并行时不误杀；启动失败返回非 0 且保留日志 |
| `activation-memory-management.mdx:96-101` | Bash/Python | P0 | 人工清单2 | Bash 块中裸写 `torch.cuda.memory_summary()`，shell 会报 command not found；“batch=1 排除 KV”技术上错误 | 用 `python - <<'PY' ... PY`；改为“batch=1 仅降低 KV 增长，不能排除 KV” | 命令可直接执行并输出摘要；OOM 实验控制变量明确 |
| `graph-compiler-stack-deep-dive.mdx:49-60` | 编译变换/公式 | P0 | 技术正确性、SRC-011 | 把 RMSNorm 的 `1/sqrt(mean(x²)+eps)` 提前折叠进权重；该值依赖输入，不能常量折叠 | 改为“只有固定常数/纯线性链可折叠；RMSNorm 的归一化因子依赖输入” | 用两组输入证明折叠前后不能宣称等价；compiler pass 测试通过 |
| `graph-compiler-stack-deep-dive.mdx:138-147` | Python代码 | P0 | 人工清单2 | `model` 未定义，torch.compile 示例直接 `NameError` | 补完整模型、device、eval、torch/CUDA 前提，或标题标“伪代码” | 固定环境可运行；输出 compile/cache；graph break 有失败路径 |
| `container-and-artifacts.mdx:25-42` | Dockerfile | P0/P1 | SRC-012、人工清单2 | `vllm==0.11.*`、NVIDIA PyTorch 25.10、旧 `vllm.entrypoints.openai.api_server`、非 root 缓存/写目录均未锁定；wheel 构建还依赖编译环境，不能保证直接 build | 固定 base digest、CUDA/driver、vLLM tag；用当前官方入口；显式设置可写 cache/tmp；补 `docker build` 和 `/health` | offline build、容器启动、GPU 可见性、非 root 写入路径均通过 |
| `container-and-artifacts.mdx:58-67` | Harbor 配置 | P0/P1 | SRC-012/人工清单2 | `harbor.yml` 中 `proxy`、`vulnerability`、`garbage_collection` 结构不像通用 Harbor 配置，版本间字段不同；复制可能被 Harbor 忽略或启动失败 | 标为“配置意图”，另给固定 Harbor release 的合法片段/官方 schema | `harbor.yml` schema/安装检查通过；漏洞策略和 GC 在 UI/API 中可验证 |
| `container-and-artifacts.mdx:115-144` | MinIO/权限命令 | P1 | SRC-012、人工清单2 | `mc ilm` 子命令、EC 参数、策略语义随版本；`mc mb`/policy 命令无版本和错误路径；生产 TLS 只在注释中提醒 | 固定 MinIO/mc release；先 `mc alias`/health；TLS endpoint、root secret 不进入 workload；给 dry-run/权限失败路径 | 读写、版本化、生命周期、最小权限、TLS 和无权限访问均有测试 |
| `model-artifact-pipeline.mdx:81-96` | SHA256命令 | P0 | 人工清单2 | `find . ... > MANIFEST.sha256` 会把已有的 `MANIFEST.sha256` 自身算进清单；重复生成会自引用，校验不稳定 | `find . -type f ! -name MANIFEST.sha256 -print0 | sort -z | xargs -0 sha256sum > MANIFEST.sha256`，固定根目录和相对路径 | 生成两次内容一致；`sha256sum -c` 全部 OK；缺文件/篡改必失败 |
| `backup-and-dr-runbook.mdx:90-99` | 破坏性 Redis 命令 | P0 | 安全/人工清单2 | `redis-cli --scan ... | xargs redis-cli del` 是批量删除操作，未验证 key 数、租户、ACL、dry-run、空输入和 cluster slot；错误 pattern 可能误删 | 先导出计数和样本，要求人工确认/备份；使用 Lua/批量脚本、ACL、namespace/version key；默认 dry-run | 测试环境验证只删除目标版本；空结果不执行；恢复演练可回滚 |
| `backup-and-dr-runbook.mdx:35-63` | K8s恢复命令 | P1 | 人工清单2 | `kubectl drain --delete-emptydir-data`、`kubectl delete node` 破坏性强；命名空间、PDB、确认步骤缺失；对故障节点直接删除可能损失诊断证据 | 加 `--namespace`、PDB 检查、`--dry-run`/人工确认和证据采集；删除 node 只在已确认永久丢失后执行 | 演练环境执行；PDB/副本/权重恢复和审计记录齐全 |
| `on-site-tuning.mdx:13-30` | 一键诊断命令 | P0/P1 | 人工清单2 | `<gateway>`、`<vllm>`、`<engine>`、`<app>` 等占位符不可复制；kubectl 缺 namespace/context；`grep -c '^vllm:'` 指标名/数量随版本 | 脚本参数化并拒绝空值；先确认 context/namespace；以实际 metrics 名称查询而非数量阈值 | 固定环境一键运行；错误 endpoint/context/无指标有明确非零退出和排查 |
| `domestic-accelerators.mdx:80-91` | Docker设备透传 | P0/P1 | SRC-012/安全 | `<image>` 占位；驱动目录和多个 `/dev` 节点直接挂载、无 readonly/版本/最小设备清单；容器可能看到不应看到的卡 | 固定镜像 digest、Ascend release 和 device plugin；使用官方 runtime/device plugin；挂载只读并验证可见设备范围 | 容器只看到申请卡；权限/SELinux/设备缺失各有失败路径 |
| `domestic-accelerators.mdx:134-148` | 安全命令/配置 | P1 | 安全/合规 | `--security-opt label=disable` 作为处理方式会关闭 SELinux 标签隔离，风险高；不应作为默认生产修复 | 优先写策略模块/允许规则；只有经客户安全审批的临时诊断才可 disable，并记录回滚 | 生产 manifest 无 label disable；策略审计通过 |

## P1：版本、合规、口径和安全边界

| 文件:行号 | 字段类型 | 级别 | 规则 | 问题 | 最小替换 | 验收标准 |
|---|---|---:|---|---|---|---|
| `stack-version-matrix.mdx:40-54` | 版本兼容论断 | P1 | SRC-012 | “驱动向后兼容 CUDA”“toolkit 与驱动协同”“CANN 严格对应”过于简化；minor compatibility、driver branch、container toolkit、torch build 需绑定版本和官方矩阵 | 改为指定 driver/CUDA/torch/engine 组合的验证规则；补官方 compatibility matrix | 每个黄金组合有 tag/digest/driver/kernel/CANN/torch/engine 和验证日期 |
| `stack-version-matrix.mdx:88-115` | Stack Manifest/命令 | P1 | SRC-012/人工清单2 | `kubectl version --short` 在新版本可能已移除；`docker run ... vllm:0.11 nvidia-smi` 可能被镜像 ENTRYPOINT 劫持且 tag 不存在；`nvidia-smi` CUDA Version 是驱动支持上限，不是 runtime | 使用 `kubectl version -o json`；`docker run --entrypoint nvidia-smi <digest>`；容器内分别读取 torch/CUDA；manifest 使用 digest | 命令在固定工具版本退出 0；能区分 host driver、container runtime、torch runtime |
| `container-and-artifacts.mdx:9-21` | 经验数字/制品原则 | P1 | SRC-011 | “90%无公网”“镜像8–15GB”“权重32–200GB”无来源；“权重不入镜像”不是所有离线/immutable deployment 的绝对规则 | 改为经验范围/项目假设；说明 OCI artifact、只读镜像和权重卷的取舍 | 交付物记录实际大小、网络条件、更新频率和安全边界 |
| `container-and-artifacts.mdx:82-103` | chat template验收 | P1 | SRC-012/人工清单2 | “缺模板引擎退到默认模板”依 tokenizer/引擎；“逐字比对”可能受 whitespace/版本影响 | 固定 model revision/tokenizer/transformers；比较 token IDs、role markers 和 schema 行为，不只文本字符串 | 转换前后同输入 token IDs/结构化输出一致；缺模板应显式失败 |
| `network-and-ports.mdx:15-36` | 端口表 | P0/P1 | SRC-012/人工清单1 | Ray 动态端口默认范围不是通用 `10001-19999`；6443 方向写“控制面→全部节点”过粗；NCCL/RDMA 不能简化为“不开端口”；6379 冲突只在同监听地址/主机成立 | 以实际 Ray `--node-manager-port/--object-manager-port/--min/max-worker-port` 和 K8s CNI/IB/RoCE 方案生成端口表；区分 TCP firewall 与 RDMA fabric ACL | 端口表由部署参数生成；逐项连通性测试和拒绝测试通过 |
| `network-and-ports.mdx:38-57` | 带宽公式 | P1 | SRC-011 | 公式假设所有 prefill token 都传 KV，未计量化、复制、重传、有效带宽、P99；“25GbE以上”不能由理论值直接承诺 | 改为 logical KV、wire bytes、effective bandwidth、P50/P99 分开；加入安全余量和重传 | 用目标模型真实 KV layout 和网络压测复算 |
| `network-and-ports.mdx:70-93` | TLS拓扑/网络模板 | P1 | SRC-012 | “内部HTTP或mTLS按客户安全等级”未给数据分级/威胁模型；NTP、DNS、RDMA、SSE idle timeout 需写具体责任方和验证 | 端口表增加监听地址、ACL方向、TLS终止点、证书责任、SSE timeout、NTP/DNS来源 | 网络团队可按表执行，nmap/curl/openssl/RDMA验收产物齐全 |
| `tls-and-pki.mdx:44-73` | cert-manager YAML/告警 | P0/P1 | 安全/合规/SRC-012 | 将客户 CA 私钥放入 Kubernetes Secret 是高风险；`certmanager_certificate_expiry_timestamp` 指标名可能错误；duration/renewBefore 需 CA policy | 优先 Vault/外部 Issuer/客户签发；绝不把企业根 CA 私钥常规放 workload namespace；固定 cert-manager release 和真实 metric 名称 | Secret 权限/审计、Issuer Ready、轮换演练、告警实际触发均通过 |
| `tls-and-pki.mdx:77-95` | openssl验收 | P1 | 人工清单2 | TLS 服务通常不发送根证书；“showcerts证书数=链深度”不可靠；`curl` 不带 `--cacert` 只能证明客户端不信任，不是服务端故障 | 验证 leaf+intermediate、SAN、EKU、链验证分别执行；客户端用 `--cacert`/企业 truststore | Java/curl/Python 三类客户端均通过；过期/缺中间/SAN错误可复现 |
| `tls-and-pki.mdx:104-128` | mTLS/Redis/监控 | P1 | SRC-012/安全 | vLLM SSL 参数、Redis TLS flag、Prometheus tls_config 均版本/部署敏感；“关闭验证”即使内网也需高风险审批 | 每段绑定组件版本；禁止 `insecure_skip_verify` 默认；证书轮换需热更新/滚动重启 runbook | mTLS双向验证、轮换不中断或明确维护窗、失效证书拒绝 |
| `k8s-gpu-production.mdx:25-38` | GPU/CPU资源 | P1 | SRC-012 | GPU requests/limits语义依 device plugin；“4–8核/GPU”“内存 requests不含权重”是经验，不是普遍规则；mmap/page cache仍消耗节点内存 | 绑定 device plugin/K8s版本；CPU/内存作为容量基线，不写硬规则 | Pod资源、page cache、KV offload、OOM和调度结果实测 |
| `k8s-gpu-production.mdx:40-61` | PriorityClass/抢占 | P1 | 安全/运维 | 1,000,000/100,000/1,000 的优先级会触发抢占；未写 `preemptionPolicy`、ResourceQuota、租户边界，可能导致平台组件抢占业务或反之 | 明确 priority/preemption/Quota/PDB；在非生产集群测试抢占路径 | 生产/实验 pod 抢占顺序和恢复行为符合 ADR |
| `k8s-gpu-production.mdx:63-107` | NUMA/probe/topology | P1 | SRC-012/人工清单1 | `single-numa-node` 可能导致大量 Pending；/health 是否深检查版本敏感；`nvidia.com/gpu.product` 标签不保证存在；温度/10–20%数字无卡型来源 | 按 kubelet/device plugin/NFD 版本验证；probe 使用真实深端点；标签缺失有 fallback | startup/readiness/liveness、NUMA affinity、label 缺失三类路径可测 |
| `k8s-gpu-production.mdx:109-171` | IPC/安全/YAML | P0/P1 | 安全/人工清单2 | `hostIPC:true` 扩大隔离面；`emptyDir shm` 和 hostIPC 二选一需安全评估；综合 manifest 含非法注释占位；local-path PVC 假设未给 StorageClass | 默认使用显式 `/dev/shm` emptyDir；hostIPC 需例外审批；展开合法 YAML、固定 StorageClass/PVC 绑定 | PSS restricted、NCCL、跨节点共享内存和安全扫描均通过 |
| `model-artifact-pipeline.mdx:34-75` | 量化验收数字 | P1 | SRC-011 | 校准集128–512条、PPL≤2%、golden 95%、吞吐+38%缺任务/样本/CI；报告看似实测但未标示来源 | 明确“工程示例/非行业标准”；补模型revision、硬件、ISL/OSL、重复和置信区间；不能复核删收益数字 | golden set、PPL、格式/截断、成本和SLO分开门禁 |
| `model-artifact-pipeline.mdx:100-110` | LoRA/License | P1 | SRC-012/合规 | “adapter若改过模板”与 tokenizer 兼容、License/派生权重义务不完整；合并 LoRA 后 tokenizer 不一定改变 | 增加基座 revision、adapter revision、license obligations、合并前后 hash 和 tokenizer 行为 | model-card/License 审核、合并可复现、回滚 artifact 均通过 |
| `rag-private-infra.mdx:36-49` | 权限/删除 | P0/P1 | 安全/合规 | “标量过滤或网关改写二选一”不应禁止纵深防御；删除/版本化必须验证向量、metadata、缓存和异步索引均不可见 | 以存储层强制 ACL 为主，网关做二次校验；定义 tombstone、索引版本、删除传播 SLA | 越权、删除后查询、旧索引/缓存、重建切流均零泄露 |
| `rag-private-infra.mdx:57-90` | 容量/延迟公式 | P1 | SRC-011 | 只算向量 payload，漏 metadata、ID、索引、replica、segment、压缩；“百万级单机放得下”不能指导生产 | 把 raw vector、metadata、index、replica、headroom 分开；P95/P99端到端测量 | 与 Milvus/pgvector/ES 实测内存和磁盘对账 |
| `rag-retrieval-quality.mdx:9-11` | 经验比例 | P1 | SRC-011 | “80%检索/20%生成”无统计来源，容易成为责任归因 | 改“排查起点/经验假设”，不要作为行业比例 | 以客户 golden set 分层归因 |
| `rag-retrieval-quality.mdx:45-59` | RRF代码/结论 | P1 | 人工清单2/SRC-012 | `k=60` 是启发式；代码没有 tie-break、空结果、去重、文档版本和权限过滤 | 标为概念实现；补 doc_id 去重、空路、版本/ACL；k 作为实验参数 | 固定查询集可复现，权限/版本不串库 |
| `backup-and-dr-runbook.mdx:15-24` | RPO/RTO表 | P1 | SRC-011 | “零丢失”“分钟级”“十分钟级”“随分发速度”不是承诺口径；对象存储多副本不等于跨域可恢复 | 改为目标值+测量条件+地域/副本/窗口；RPO/RTO写入合同前先演练 | 故障注入记录真实检测/恢复时间 |
| `backup-and-dr-runbook.mdx:73-83` | 切流/预热 | P1 | 人工清单2 | `argocd app sync --revision`、`warmup.py`占位；5→25→100%没有自动回滚/租户一致性/缓存双写边界 | 固定 Argo/脚本版本；提供健康门禁和回滚；明确 KV 双跑/租户数据边界 | 备机房真实切流、回切、数据一致性演练 |
| `on-site-tuning.mdx:13-31` | 诊断脚本/阈值 | P1 | 人工清单2/SRC-011 | placeholder不可复制；`>30` metrics、83℃、NV12/PIX、P99判据缺GPU/版本；`grep`无匹配可能误判 | 参数校验、固定 metrics 名、DCGM 温度/throttle；失败非零并保留采集包 | 新人可按 SOP 复跑，异常输出可定位 |
| `gpu-hardware-ops.mdx:23-45` | XID/ECC判定 | P0/P1 | SRC-003/012 | XID含义和“48/95立即隔离”“任一uncorrectable=立即隔离”需绑定 GPU/driver/NVIDIA官方版本；历史字段和计数语义会变 | 表增加 GPU/driver/官方链接；把策略标为组织阈值，区分 device reset、node drain、RMA | 故障注入/厂商诊断输出与策略表一致 |
| `gpu-hardware-ops.mdx:58-85` | 自动隔离/数据清理 | P1 | 安全/人工清单2 | 自动 taint/drain 可能造成级联容量下降；MPS/显存残留/`gpu-reset`结论依 driver/GPU；“显存归零”不等于数据擦除证明 | 增加 blast radius、PDB、速率限制和人工审批；清理策略分 MIG/context/host KV/disk | 单卡、整节点、多租户、GPU reset 四种演练 |
| `gpu-hardware-ops.mdx:113-120` | 巡检命令 | P1 | SRC-012/人工清单2 | `dcgmi diag -r 3`、`perfquery`、`ipmitool`字段/权限/耗时随平台；`WARN`是否隔离没有策略 | 固定 DCGM/NVML/firmware/tool versions；定义 WARN/FAIL处置和采样窗口 | 巡检报告含 raw output、趋势和基线 |
| `domestic-accelerators.mdx:40-111` | 国产版本/命令/容器 | P1 | SRC-012/人工清单2 | CANN/driver/firmware/torch_npu/vLLM-Ascend 严格配套但无具体版本矩阵；`set_env.sh`、`npu-smi`、Ascend设备名、vLLM入口随release；Docker设备透传可过度授权 | 固定厂商 release/镜像 digest/设备插件；命令先校验路径和版本；容器最小设备集 | 每路线 capability matrix、容器可见卡、算子/精度/性能/稳定性通过 |
| `domestic-accelerators.mdx:134-151` | OS安全/合规 | P1 | 安全/SRC-012 | SELinux `label=disable`风险高；升级内核/驱动、关闭安全策略需客户审批；`ldd`/THP/NUMA结论依OS | 以策略模块/白名单替代关闭；所有主机变更进 ADR 和回滚 | 安全扫描、主机变更审批、容器设备访问测试 |
| `ops-documentation.mdx:56-98` | 验收模板 | P1 | 人工清单1/2 | F1 有“200率100%”疑似 typo；性能 P3 只写吞吐、SLA未冻结；S2“S2端口外无明文”无扫描命令；S4“磁盘检索不到prompt”无方法 | 修正字段；每项给输入、命令、样本量、P95/P99、误差/CI、证据产物和失败路径 | 新人可执行，验收产物可审计 |
| `index.mdx:9-11` | 全篇承诺 | P1 | 人工清单1 | “任何技术问题都能定位”“拿到现场就能用”过度承诺，部分页面实际是概念模板且含占位符 | 改为“覆盖常见交付问题”；区分可直接运行清单、概念模板、版本待核验项 | 每页首屏标记适用版本和可执行级别 |

## 重点修复顺序

1. 删除/修复可破坏生产或安全的命令：`pkill -f`、Redis 批量 `DEL`、无确认 `kubectl delete node/drain`、SELinux `label=disable`。
2. 修复不可执行示例：K8s 非法 YAML、Docker GPU 检查 ENTRYPOINT、`MANIFEST.sha256` 自引用、占位符脚本。
3. 修复 cert-manager 私钥与 TLS 验证：不要常规导入客户根 CA 私钥；使用外部 Issuer/Vault；验证 leaf/intermediate/SAN/EKU 和实际指标。
4. 版本化端口、Ray、NCCL、K8s、vLLM、CANN、MinIO、Argo、DCGM、cert-manager 命令和字段。
5. 删除或重写所有无完整口径的“经验数字”：90%、1.7×、30%、80/20%、50–200ms、RPO/RTO、XID策略和量化收益。
6. 所有交付验收项补齐：输入、命令、预期输出、失败路径、原始证据、统计口径、责任方和回滚方式。
