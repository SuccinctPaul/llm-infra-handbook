#!/usr/bin/env python3
"""warmup.py -- L3 冷启动预热：对 Top N 前缀发构造请求，把 KV 池拉到目标水位。

对应手册 7.8 页 L3 剧本第 3 步：
    python warmup.py --top-n 50 --concurrency 8

两种前缀来源：
  1) --prefixes FILE（推荐）：生产流量画像导出的 Top N 真实前缀，一行一个。
     预热的意义在于命中真实前缀， synthetic 仅用于冒烟测试。
  2) 不提供 FILE：生成长度递增的合成 prompt（冒烟测试用，命中率参考意义为零）。

只依赖标准库。端点默认为 OpenAI 兼容的 /v1/chat/completions；
token 计费注意：预热请求照常计费，纳入演练成本（见 6.8 单位经济模型）。

退出码：0 = 全部成功；1 = 存在失败请求；2 = 参数或环境错误。
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import statistics
import sys
import time
import urllib.error
import urllib.request

DEFAULT_ENDPOINT = "http://localhost:8000/v1/chat/completions"
DEFAULT_MODEL = "default"


def synthetic_prefixes(n: int) -> list[str]:
    """冒烟测试用合成前缀：长度递增，覆盖短/中/长三类。"""
    base = "请用中文简要介绍分布式推理系统的以下主题："
    topics = [
        "KV 缓存的分页管理",
        "张量并行的通信模式",
        "连续批处理的工作原理",
        "前缀缓存的命中率优化",
        "专家并行的负载均衡",
    ]
    out = []
    for i in range(n):
        topic = topics[i % len(topics)]
        pad = "。".join([f"背景段落{ j }：推理服务在私有化部署中需要考虑延迟与吞吐的平衡" for j in range(i % 4)])
        out.append(f"{base}{topic}。{pad}")
    return out


def load_prefixes(path: str, top_n: int) -> list[str]:
    with open(path, encoding="utf-8") as f:
        lines = [ln.strip() for ln in f if ln.strip()]
    if not lines:
        raise ValueError(f"前缀文件为空：{path}")
    return lines[:top_n]


def send_one(endpoint: str, model: str, prompt: str, max_tokens: int, timeout: float) -> tuple[bool, float, str]:
    body = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tokens,
        "temperature": 0,
    }).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    t0 = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read()
        return True, time.monotonic() - t0, ""
    except urllib.error.HTTPError as e:
        return False, time.monotonic() - t0, f"HTTP {e.code}: {e.reason}"
    except Exception as e:  # 超时、连接拒绝等
        return False, time.monotonic() - t0, f"{type(e).__name__}: {e}"


def main() -> int:
    ap = argparse.ArgumentParser(description="L3 冷启动预热：对 Top N 前缀发构造请求")
    ap.add_argument("--top-n", type=int, default=50, help="预热前缀数（默认 50）")
    ap.add_argument("--concurrency", type=int, default=8, help="并发 worker 数（默认 8）")
    ap.add_argument("--endpoint", default=DEFAULT_ENDPOINT, help=f"chat completions 端点（默认 {DEFAULT_ENDPOINT}）")
    ap.add_argument("--model", default=DEFAULT_MODEL, help="模型名（默认 default）")
    ap.add_argument("--prefixes", default=None, help="真实前缀文件（一行一个）；不提供则用合成前缀冒烟测试")
    ap.add_argument("--max-tokens", type=int, default=16, help="每个预热请求的生成 token 数（默认 16）")
    ap.add_argument("--timeout", type=float, default=60.0, help="单请求超时秒数（默认 60）")
    args = ap.parse_args()

    try:
        if args.prefixes:
            prompts = load_prefixes(args.prefixes, args.top_n)
            print(f"[warmup] 前缀来源：{args.prefixes}（取前 {len(prompts)} 条）", file=sys.stderr)
        else:
            prompts = synthetic_prefixes(args.top_n)
            print(f"[warmup] 未提供 --prefixes，使用 {len(prompts)} 条合成前缀（冒烟测试，无命中率参考意义）", file=sys.stderr)
    except (OSError, ValueError) as e:
        print(f"[warmup] 错误：{e}", file=sys.stderr)
        return 2

    print(f"[warmup] endpoint={args.endpoint} model={args.model} top_n={len(prompts)} "
          f"concurrency={args.concurrency} max_tokens={args.max_tokens}", file=sys.stderr)

    t0 = time.monotonic()
    results: list[tuple[bool, float, str]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        futs = [pool.submit(send_one, args.endpoint, args.model, p, args.max_tokens, args.timeout) for p in prompts]
        for fut in concurrent.futures.as_completed(futs):
            results.append(fut.result())
    elapsed = time.monotonic() - t0

    ok = [r for r in results if r[0]]
    fail = [r for r in results if not r[0]]
    lat = sorted(r[1] for r in results)

    print("\n===== 预热结果 =====")
    print(f"总请求     : {len(results)}")
    print(f"成功       : {len(ok)}")
    print(f"失败       : {len(fail)}")
    print(f"总耗时     : {elapsed:.1f}s（并发 {args.concurrency}）")
    if lat:
        p50 = lat[int(0.50 * (len(lat) - 1))]
        p99 = lat[int(0.99 * (len(lat) - 1))]
        print(f"时延 P50   : {p50 * 1000:.0f} ms")
        print(f"时延 P99   : {p99 * 1000:.0f} ms")
    if ok:
        print(f"吞吐       : {len(ok) / elapsed:.1f} req/s")
    for _, _, msg in fail[:10]:
        print(f"  失败样例：{msg}")
    if len(fail) > 10:
        print(f"  ……其余 {len(fail) - 10} 条失败省略")

    print("\n[warmup] 下一步：观察 KV 池水位与 L2 命中率曲线（口径见 5.4 / reference/metrics-api），")
    print("[warmup] 目标水位以容量模型与 5.5 压测实测为准，不要背默认值。")
    return 0 if not fail else 1


if __name__ == "__main__":
    sys.exit(main())
