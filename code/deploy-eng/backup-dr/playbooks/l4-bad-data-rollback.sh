#!/usr/bin/env bash
# L4 数据坏恢复：坏权重、坏配置全量推送。
# 对应手册 7.8 页「L4 数据坏」。
#
# 用法：
#   APP=<argocd-app> REVISION=<commit> BAD_VERSION=v1.3 bash l4-bad-data-rollback.sh
#   可选：GOLDEN_BASELINE=<golden.jsonl> GOLDEN_CANDIDATE=<outputs.jsonl> GOLDEN_MIN_PASS=0.95
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=../lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"
# shellcheck source=../lib/preflight.sh
source "${SCRIPT_DIR}/lib/preflight.sh"

# ---- 触发条件 ----
# golden set 通过率骤降、输出异常被客户发现、或监控发现缓存键版本错配。
info "触发确认：golden 通过率骤降 / 客户报告输出异常 / 缓存键版本错配（三选一即进入 L4）"
need APP "Argo CD 应用名"
need REVISION "上一可用 commit"
need BAD_VERSION "坏版本号（用于清理其产出的 KV 缓存键）"

preflight_k8s
preflight_argocd
preflight_redis
preflight_python

# ---- 执行 ----
banner "L4.1 停发布：冻结流水线，防止坏版本继续铺向更多副本"
run argocd app set "${APP}" --sync-policy none

banner "L4.2 回滚到上一版本——Git 即事实源"
run argocd app sync "${APP}" --revision "${REVISION}"

banner "L4.3 清问题缓存键：坏版本产出的 KV 必须全清"
local_pattern="kv:*:${BAD_VERSION}:*"
info "先计数，确认范围再删（页面纪律：先看数再动手）"
if [[ "$DRY_RUN" == "1" ]]; then
  run redis-cli --scan --pattern "${local_pattern}"
  info "[dry-run] 实际执行时会先 wc -l 计数，人工确认后才 del"
else
  local count
  count="$(redis-cli --scan --pattern "${local_pattern}" | wc -l)"
  info "待清理键数量：${count}"
  if [[ "${count}" -gt 0 ]]; then
    if confirm "确认删除 ${count} 个键（pattern=${local_pattern}）？"; then
      run_shell "redis-cli --scan --pattern '${local_pattern}' | xargs -n 100 redis-cli del"
    fi
  else
    info "无匹配键，跳过删除"
  fi
fi

banner "L4.4 验证：golden set 跑一轮输出比对"
if [[ -n "${GOLDEN_BASELINE:-}" && -n "${GOLDEN_CANDIDATE:-}" ]]; then
  run_shell "python3 '${SCRIPT_DIR}/eval_golden.py' --baseline '${GOLDEN_BASELINE}' --candidate '${GOLDEN_CANDIDATE}' --min-pass '${GOLDEN_MIN_PASS:-0.95}'"
else
  info "未提供 GOLDEN_BASELINE/GOLDEN_CANDIDATE：golden 评测通常跑在评测门禁（ch23-eval-gate）里，"
  info "回滚验证阶段可直接引用其输出；本地比对用：eval_golden.py --baseline <golden.jsonl> --candidate <outputs.jsonl>"
fi

# ---- 退出条件 ----
banner "L4 退出条件核对"
info "期望：服务可用且 golden set 通过率回到基线（如 ≥95%）"

# ---- 回退 ----
warn "回退路径：上一版本同样坏（说明问题在数据/配置而非模型）→ 回到 Git 更早 commit，同时排查现场配置 drift"
