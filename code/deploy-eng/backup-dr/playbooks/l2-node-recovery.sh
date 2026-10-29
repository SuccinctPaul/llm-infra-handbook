#!/usr/bin/env bash
# L2 单节点故障恢复：整机宕机。
# 对应手册 7.8 页「L2 单节点故障」。
#
# 用法：
#   NODE=<node> bash l2-node-recovery.sh
#   NODE=<node> DRY_RUN=0 bash l2-node-recovery.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"
# shellcheck source=../lib/preflight.sh
source "${SCRIPT_DIR}/lib/preflight.sh"

# ---- 触发条件 ----
# 节点 NotReady 超过阈值、或机房通知整机下架。
info "触发确认：节点 NotReady 超阈值 / 机房通知整机下架（二选一即进入 L2）"
need NODE "故障节点名"

preflight_k8s

# ---- 执行 ----
banner "L2.1 摘掉故障节点，防止调度器继续往里放 Pod"
if confirm "是否 drain 节点 ${NODE}？（节点已失联时用 --force）"; then
  run kubectl drain "${NODE}" --ignore-daemonsets --delete-emptydir-data --force
  run kubectl taint node "${NODE}" node.kubernetes.io/unreachable:NoSchedule
else
  info "跳过 drain（已由自动化完成或节点已失联，补污点即可）"
  run kubectl taint node "${NODE}" node.kubernetes.io/unreachable:NoSchedule
fi

banner "L2.2 确定不回来的节点直接移除"
if confirm "是否 delete node ${NODE}？（仅确认该节点不再回来时）"; then
  run kubectl delete node "${NODE}"
else
  info "保留节点对象（等机房维修后回归）"
fi

banner "L2.3 确认重建：新 Pod 落在健康 node，引擎日志走完权重加载"
run_shell "kubectl get pod -o wide | grep vllm"
info "确认上面输出里没有落在 ${NODE} 的 Pod"
run_shell "kubectl get pods -l app=vllm -o name | head -n1 | xargs -r -I{} kubectl logs {} | grep -i 'loading model' | tail -n5"

banner "L2.4 权重若在故障节点本地盘：从对象存储副本回填，校验通过才算数"
if [[ -n "${WEIGHTS_DIR:-}" ]]; then
  run_shell "cd '${WEIGHTS_DIR}' && sha256sum -c MANIFEST.sha256"
  info "期望：全部 OK；有 FAILED 就是坏副本"
else
  info "未设置 WEIGHTS_DIR：本地盘权重场景需设置后重跑本步（对象存储直读场景可跳过）"
fi

# ---- 退出条件 ----
banner "L2 退出条件核对"
info "期望：全部副本 readiness=True、错误率回落、预热剧本跑完（KV 池回到目标水位）"
run_shell "kubectl get pods -l app=vllm -o wide"
info "KV 池预热：见 l3 剧本的 warmup.py（目标水位以容量模型与 5.5 压测实测为准）"

# ---- 回退 ----
warn "回退路径：权重回填失败 → 用上一可用版本先行恢复服务，坏副本隔离后排查（转入 L4）"
