#!/usr/bin/env bash
# L3 机房级故障恢复：断电断网（需同城双活/异地容灾架构就位）。
# 对应手册 7.8 页「L3 机房级故障」。
#
# 用法：
#   APP=<argocd-app> REVISION=<commit> GSLB_CMD='<切换命令>' bash l3-site-failover.sh
#   可选：WARMUP_TOP_N=50 WARMUP_CONCURRENCY=8 WARMUP_ENDPOINT=http://<备机房网关>/v1/chat/completions
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"
# shellcheck source=../lib/preflight.sh
source "${SCRIPT_DIR}/lib/preflight.sh"

# ---- 触发条件 ----
# 机房级网络中断或供电故障，且双活/容灾架构已就位（见 5.6 ha-dr）。
warn "L3 是机房级剧本：确认双活/异地容灾架构已就位后再进入"
need APP "Argo CD 应用名"
need REVISION "上一可用 commit（last-good-commit）"

preflight_k8s
preflight_argocd
preflight_python

# ---- 执行 ----
banner "L3.1 入口切换：DNS/GSLB 把流量切到备机房（切换命令本身要提前演练）"
if [[ -n "${GSLB_CMD:-}" ]]; then
  if confirm "是否执行 GSLB 切流：${GSLB_CMD}"; then
    run_shell "${GSLB_CMD}"
  fi
else
  warn "未提供 GSLB_CMD：入口切换通常是客户侧控制台/脚本操作，人工执行后继续"
fi

banner "L3.2 备机房按 Git 清单重建——CI 回放，不是手工搭"
run argocd app sync "${APP}" --revision "${REVISION}"
run_shell "argocd app get '${APP}' | grep -i sync"
info "期望：SYNC 状态转 Synced"

banner "L3.3 缓存冷启动：预热剧本对 Top N 前缀发构造请求"
run_shell "python3 '${SCRIPT_DIR}/warmup.py' --top-n '${WARMUP_TOP_N:-50}' --concurrency '${WARMUP_CONCURRENCY:-8}' ${WARMUP_ENDPOINT:+--endpoint '${WARMUP_ENDPOINT}'}"
info "期望：L2 命中率向目标爬升（目标值为示例口径，以容量模型与 5.5 压测实测为准）"

banner "L3.4 渐进切流：5% → 25% → 100%，每档观察 TTFT P99 与错误率再放下一档"
info "切流档位由客户侧负载均衡/GSLB 控制；每档停顿期间观察："
info "  - TTFT P99（PromQL 口径见 reference/metrics-api）"
info "  - 错误率（5xx 占比）"
info "  - KV 命中率（L2）"
info "每档确认无劣化再放下一档；瞬间全切等于用冷缓存击穿自己（5.6 教训）"

# ---- 退出条件 ----
banner "L3 退出条件核对"
info "期望：备机房 SLO 达标且切流 100% 完成（切流完成度以 GSLB 权重实测为准）"

# ---- 回退 ----
warn "回退路径：原机房恢复更快时切回原入口"
warn "双跑期间 KV 属租户数据：双写/回切的数据一致性风险要在 DPA 与 6.7 合同里预先覆盖"
