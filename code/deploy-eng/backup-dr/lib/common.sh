#!/usr/bin/env bash
# common.sh — 公共函数：日志、dry-run 执行包装、人工确认、演练计时。
# 由 dr.sh source 后导出给各 playbook 使用；不要单独执行。
#
# 安全模型的核心是 run()/run_shell()：所有会改变集群状态的命令都必须
# 经过它们，保证 dry-run 模式下一行都不会真正执行。

DRY_RUN="${DRY_RUN:-1}"     # 1=只打印（默认），0=实际执行
DRILL="${DRILL:-0}"         # 1=演练模式
_COMMON_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DRILL_DIR="${DRILL_DIR:-${_COMMON_DIR}/drills}"
DRILL_FILE="${DRILL_FILE:-}"

_ts() { date -u +%Y-%m-%dT%H:%M:%SZ; }

info() { printf '%s [INFO]  %s\n'  "$(_ts)" "$*"; }
warn() { printf '%s [WARN]  %s\n'  "$(_ts)" "$*" >&2; }
err()  { printf '%s [ERROR] %s\n'  "$(_ts)" "$*" >&2; }
die()  { err "$*"; exit 1; }

# run <command...>：dry-run 只打印；实跑时打印命令并在失败时返回 1
run() {
  if [[ "$DRY_RUN" == "1" ]]; then
    info "[dry-run] $*"
  else
    info "+ $*"
    if ! "$@"; then
      err "命令失败（exit=$?）：$*"
      return 1
    fi
  fi
}

# run_shell <整条 shell 字符串>：用于管道、重定向、xargs 等复合命令
run_shell() {
  if [[ "$DRY_RUN" == "1" ]]; then
    info "[dry-run] $1"
  else
    info "+ $1"
    if ! bash -c "$1"; then
      err "命令失败：$1"
      return 1
    fi
  fi
}

# confirm <提示语>：破坏性动作前的人工确认。
# 非交互终端默认拒绝（防流水线里误跑破坏性步骤）；CONFIRM_ALL=1 跳过。
confirm() {
  local prompt="$1" reply
  if [[ "${CONFIRM_ALL:-0}" == "1" ]]; then
    info "[confirm] CONFIRM_ALL=1，跳过人工确认：${prompt}"
    return 0
  fi
  if [[ ! -t 0 ]]; then
    die "非交互终端且未设 CONFIRM_ALL=1，拒绝执行破坏性动作：${prompt}"
  fi
  read -r -p "!! ${prompt} [y/N] " reply
  [[ "$reply" =~ ^[Yy]$ ]]
}

# need <KEY> <用途说明>：检查必需的环境变量参数
need() {
  local key="$1" desc="$2"
  [[ -n "${!key:-}" ]] || die "缺少必需参数 ${key}（${desc}）"
  info "参数 ${key}=${!key}"
}

# drill_mark <标记>：演练模式记录 检测/动作/恢复 时间戳（7.8 页：沉淀为 SLA 依据）
drill_mark() {
  [[ "$DRILL" == "1" && -n "$DRILL_FILE" ]] || return 0
  printf '%s\t%s\n' "$(_ts)" "$1" >> "$DRILL_FILE"
  info "[drill] 标记：$1"
}

# banner <标题>：剧本阶段分隔
banner() { info "---------- $* ----------"; }
