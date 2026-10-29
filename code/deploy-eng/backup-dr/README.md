# backup-dr — 7.8 备份与容灾恢复剧本（可执行版）

对应手册页：`src/pages/deploy-eng/backup-and-dr-runbook.mdx`（7.8 备份与容灾恢复剧本）。
本目录把该页的 L1–L4 命令级剧本落成**可执行脚本**：dry-run 默认开启，演练模式记录三段时间。

## 结构

```text
backup-dr/
├── dr.sh                        # 统一入口：调度 L1–L4，管 dry-run / drill 模式
├── warmup.py                    # L3 第 3 步：Top N 前缀预热（冷启动 KV 池）
├── eval_golden.py               # L4 第 4 步：golden set 通过率验证
├── lib/
│   ├── common.sh                # 日志 / dry-run 执行包装 / 人工确认 / 演练计时
│   └── preflight.sh             # 工具存在性 + 集群连通性前置检查
├── playbooks/
│   ├── l1-pod-recovery.sh       # L1 单实例故障（Pod 挂、单卡 XID）
│   ├── l2-node-recovery.sh      # L2 单节点故障（整机宕机）
│   ├── l3-site-failover.sh      # L3 机房级故障（断电断网，需双活就位）
│   └── l4-bad-data-rollback.sh  # L4 数据坏（坏权重、坏配置全量推送）
└── drills/                      # 演练输出（--drill 时生成，gitignore）
```

## 安全模型（三道闸）

1. **dry-run 默认**：不加 `--execute` 时所有命令只打印不执行——给现场工程师「先看一遍将发生什么」的机会；
2. **人工确认**：破坏性动作（`drain` / `delete node` / `argocd sync` / 删 Redis 键）执行前逐项确认；非交互终端默认拒绝（防流水线误跑），已验证的流水线设 `CONFIRM_ALL=1`；
3. **前置检查**：`preflight.sh` 先验证 `kubectl` / `argocd` / `redis-cli` / `python3` 存在且集群可达，把「敲到一半才发现没装」变成执行前的一次失败。

## 用法

```bash
# 看帮助
./dr.sh --help

# L1 dry-run（默认，安全）
NODE=gpu-node-3 POD=vllm-7b-0 ./dr.sh l1

# L2 演练模式（记录检测/动作/恢复时间戳到 drills/）
NODE=gpu-node-3 ./dr.sh l2 --drill

# L4 实际执行（逐项人工确认）
APP=vllm REVISION=abc1234 BAD_VERSION=v1.3 ./dr.sh l4 --execute

# L3 完整参数
APP=vllm REVISION=abc1234 GSLB_CMD='aliyun alb modify ...' \
  WARMUP_TOP_N=50 WARMUP_CONCURRENCY=8 WARMUP_ENDPOINT=http://dr-gw:8000/v1/chat/completions \
  ./dr.sh l3 --execute
```

独立跑单个剧本也可以（环境变量方式相同）：

```bash
NODE=gpu-node-3 DRY_RUN=0 bash playbooks/l2-node-recovery.sh
```

## 与手册页的对应关系

| 手册页要素 | 脚本落点 |
|---|---|
| L1–L4 剧本的执行步骤 | `playbooks/l*.sh`（命令与页面逐步一致） |
| 剧本四要素的触发/退出/回退 | 各剧本 `banner` 段的信息输出 |
| 「先计数再删」的 Redis 清理纪律 | `l4-bad-data-rollback.sh` 的 count → confirm → del |
| 预热剧本（页面引用 `warmup.py`） | `warmup.py`（Top N 前缀 + 并发 + 时延统计） |
| golden 验证（页面引用 `eval_golden.py`） | `eval_golden.py`（contains/exact 两模式 + 门槛退出码） |
| 演练「检测 → 动作 → 恢复」三段时间 | `--drill` 模式 + `lib/common.sh` 的 `drill_mark` |

## 依赖与边界

- 依赖：`kubectl`（必需）、`argocd`（L3/L4）、`redis-cli`（L4）、`python3`（L3/L4）。
- 命令 flag 以官方文档为准；版本间参数可能变化，**写进客户 runbook 前先在演练环境跑通一次**（页面口径说明）。
- 预热/切流的数字（Top N=50、并发 8、5%→25%→100%）是流程示例，实际以容量模型与 5.5 压测实测为准。
- `drills/` 目录记录的是演练证据，进客户工单系统留痕（6.5 纪律：留痕=免责）。
