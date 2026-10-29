#!/usr/bin/env bash
# dr.sh — 7.8 恢复剧本统一入口（对应手册 src/pages/deploy-eng/backup-and-dr-runbook.mdx）
#
# 安全模型：
#   - 默认 dry-run：只打印将执行的命令，不碰集群；
#   - --execute 才真正执行；
#   - 破坏性动作（drain/delete/rollback/清缓存）执行前仍需人工确认
#     （CONFIRM_ALL=1 可跳过，仅用于已验证的演练流水线）。
#
# 用法：
#   dr.sh <playbook> [--execute] [--drill] [-- KEY=VALUE ...]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "${SCRIPT_DIR}/lib/common.sh"
# shellcheck source=lib/preflight.sh
source "${SCRIPT_DIR}/lib/preflight.sh"

usage() {
  cat <<'EOF'
用法: dr.sh <playbook> [--execute] [--drill] [KEY=VALUE ...]

剧本（与 7.8 页的 L1-L4 一一对应）:
  l1   单实例故障：Pod 挂、单卡 XID
  l2   单节点故障：整机宕机
  l3   机房级故障：断电断网（需同城双活/异地容灾架构就位）
  l4   数据坏：坏权重、坏配置全量推送

通用选项:
  --execute      实际执行（默认 dry-run 只打印命令）
  --drill        演练模式：把 检测/动作/恢复 标记写进 drills/ 目录
  -h, --help     显示本帮助

剧本参数（KEY=VALUE，未提供的必需项会报错）:
  l1   NODE=<node> POD=<pod>
  l2   NODE=<node>
  l3   APP=<argocd-app> REVISION=<commit> GSLB_CMD=<切换命令> \
       WARMUP_TOP_N=50 WARMUP_CONCURRENCY=8
  l4   APP=<argocd-app> REVISION=<commit> BAD_VERSION=<版本> \
       GOLDEN_BASELINE=<golden.jsonl> GOLDEN_CANDIDATE=<outputs.jsonl>

示例:
  dr.sh l1 POD=vllm-7b-0 NODE=gpu-node-3
  dr.sh l2 NODE=gpu-node-3 --drill
  dr.sh l4 APP=vllm REVISION=abc1234 BAD_VERSION=v1.3 --execute
EOF
}

main() {
  local playbook="" drill=0
  local -a params=()

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --execute) DRY_RUN=0; export DRY_RUN ;;
      --drill)   drill=1 ;;
      -h|--help) usage; exit 0 ;;
      l1|l2|l3|l4) playbook="$1" ;;
      *=*) params+=("$1") ;;
      *) die "无法识别的参数：$1（--help 看用法）" ;;
    esac
    shift
  done

  [[ -n "$playbook" ]] || { usage; die "必须指定剧本：l1 / l2 / l3 / l4"; }

  # KEY=VALUE 提升为环境变量，供 playbook 读取
  local kv
  for kv in "${params[@]:-}"; do
    [[ -n "$kv" ]] || continue
    export "${kv%%=*}=${kv#*=}"
  done

  if [[ "$drill" == "1" ]]; then
    DRILL=1; export DRILL
    mkdir -p "$DRILL_DIR"
    DRILL_FILE="${DRILL_DIR}/drill-$(date +%Y%m%d-%H%M%S).log"
    export DRILL_FILE
    printf '# drill %s playbook=%s dry_run=%s\n' \
      "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$playbook" "$DRY_RUN" > "$DRILL_FILE"
    info "演练模式：标记写入 $DRILL_FILE"
  fi

  local file="${SCRIPT_DIR}/playbooks/${playbook}-"*.sh
  # shellcheck disable=SC2086
  info "=== 进入剧本 ${playbook}（DRY_RUN=${DRY_RUN}）==="
  # shellcheck disable=SC2086
  bash $file
}

main "$@"
