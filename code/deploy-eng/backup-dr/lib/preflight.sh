#!/usr/bin/env bash
# preflight.sh — 执行前环境检查：工具存在性、集群连通性。
# 目标：把「命令敲到一半才发现 argocd 没装」变成执行前的一次失败。

need_bin() {
  command -v "$1" >/dev/null 2>&1 || die "缺少依赖命令：$1（安装后确认在 PATH 中）"
}

preflight_k8s() {
  need_bin kubectl
  local ver
  ver="$(kubectl version 2>/dev/null | head -n1 || true)"
  info "kubectl 就绪（${ver:-版本探测失败，继续}）"
  kubectl cluster-info >/dev/null 2>&1 \
    || die "无法连接 K8s 集群：检查 KUBECONFIG 与网络连通性"
  info "集群连通：$(kubectl config current-context 2>/dev/null || echo 'context 未知')"
}

preflight_argocd() {
  need_bin argocd
  argocd version --short >/dev/null 2>&1 \
    || warn "argocd 已安装但无法连接服务端：检查 argocd login 与 ARGOCD_SERVER"
}

preflight_redis() {
  need_bin redis-cli
  local host="${REDIS_HOST:-127.0.0.1}" port="${REDIS_PORT:-6379}"
  if redis-cli -h "$host" -p "$port" ping 2>/dev/null | grep -q PONG; then
    info "redis-cli 就绪，${host}:${port} PONG"
  else
    warn "redis-cli 就绪，但 ${host}:${port} 无响应：确认 REDIS_HOST/REDIS_PORT 与服务状态"
  fi
}

preflight_python() {
  need_bin python3
  info "python3 就绪（$(python3 --version 2>&1)）"
}
