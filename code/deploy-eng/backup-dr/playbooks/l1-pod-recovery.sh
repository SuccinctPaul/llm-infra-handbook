#!/usr/bin/env bash
# L1 单实例故障恢复：Pod 挂、单卡 XID。
# 对应手册 7.8 页「L1 单实例故障」。
#
# 用法（经 dr.sh 调度，或独立执行）：
#   NODE=<node> POD=<pod> bash l1-pod-recovery.sh
#   NODE=<node> POD=<pod> DRY_RUN=0 bash l1-pod-recovery.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"
# shellcheck source=../lib/preflight.sh
source "${SCRIPT_DIR}/lib/preflight.sh"

# ---- 触发条件（页面口径）----
# readiness 连续失败、NPD 报告 XID、或 kubectl get pod 出现 CrashLoopBackOff。
# 触发由人宣告：确认过上面任一条，再往下跑。
info "触发确认：readiness 连续失败 / NPD XID / CrashLoopBackOff（三选一即进入 L1）"
need POD "故障 Pod 名（kubectl get pod 输出）"
need NODE "故障 Pod 所在节点"

preflight_k8s

# ---- 执行（页面：多数情况自动，人工只做确认）----
banner "L1.1 确认故障域：单 Pod 还是整节点"
run kubectl get pod "${POD}" -o wide
run kubectl get node "${NODE}"
run_shell "kubectl get pod -o wide | grep -v Running"

banner "L1.2 单 Pod 挂：K8s 自动重建，人工只观察"
info "观察命令（Ctrl-C 退出观察后继续）：kubectl get pod -w"
if [[ "$DRY_RUN" == "0" && -t 0 ]]; then
  warn "即将进入 pod watch（10 秒后自动退出）"
  sleep 10
  run kubectl get pod "${POD}"
else
  run kubectl get pod "${POD}"
fi

banner "L1.3 单卡 XID：先摘节点再等重建（判定表见 gpu-hardware-ops）"
if confirm "是否 drain 节点 ${NODE}？（仅单卡 XID / 整节点可疑时才需要）"; then
  run kubectl drain "${NODE}" --ignore-daemonsets --delete-emptydir-data
else
  info "跳过 drain——单 Pod 场景等 K8s 自动重建即可"
fi

# ---- 退出条件（页面口径）----
banner "L1 退出条件核对"
info "期望：新实例 readiness=True、/health 返回 200、错误率回落到基线（约 5 分钟内）"
run kubectl get pod "${POD}"
run_shell "kubectl get pod -l app=vllm -o wide | grep -v Running || echo '（无异常副本）'"

# ---- 回退（页面口径）----
# 新 Pod 同样崩溃（怀疑坏权重/坏配置）→ 不进 L2，直接进 L4。
warn "回退路径：新 Pod 同样崩溃 → 不进 L2，直接进 L4（dr.sh l4 ...）"
