#!/usr/bin/env python3
"""eval_golden.py -- L4 数据坏恢复的 golden set 验证。

对应手册 7.8 页 L4 剧本第 4 步：
    python eval_golden.py --baseline golden.jsonl --candidate outputs.jsonl

输入为两个 JSONL 文件，按 id 对齐：
  --baseline   golden.jsonl：每行 {"id": ..., "prompt": ..., "expect_contains": [...]}
               expect_contains 可省略（此时只校验 id 覆盖，不做内容断言）。
  --candidate  outputs.jsonl：每行 {"id": ..., "output": ...}

判定规则（默认 contains 模式）：
  通过 = output 中包含 expect_contains 的任一条（大小写敏感）。
  可通过 --mode exact 改为全等匹配（适合有严格基线输出的场景）。

退出码：0 = 通过率达标；1 = 未达标（L4 未恢复，不要退出剧本）；2 = 输入错误。
"""

from __future__ import annotations

import argparse
import json
import sys


def load_jsonl(path: str) -> list[dict]:
    rows = []
    with open(path, encoding="utf-8") as f:
        for ln_no, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as e:
                raise ValueError(f"{path}:{ln_no} 不是合法 JSON：{e}") from e
    return rows


def judge(expected_mode: str, expects: list[str], output: str) -> bool:
    if not expects:
        return True  # 无内容断言：id 覆盖即算过
    if expected_mode == "exact":
        return any(output == e for e in expects)
    return any(e in output for e in expects)


def main() -> int:
    ap = argparse.ArgumentParser(description="golden set 通过率验证（L4 恢复退出条件）")
    ap.add_argument("--baseline", required=True, help="golden.jsonl（id/prompt/expect_contains）")
    ap.add_argument("--candidate", required=True, help="待验证输出 outputs.jsonl（id/output）")
    ap.add_argument("--min-pass", type=float, default=0.95, help="通过率门槛（默认 0.95）")
    ap.add_argument("--mode", choices=["contains", "exact"], default="contains",
                    help="匹配模式：contains（默认，包含任一条即过）/ exact（全等）")
    ap.add_argument("--verbose", action="store_true", help="打印每条明细")
    args = ap.parse_args()

    try:
        goldens = load_jsonl(args.baseline)
        candidates = load_jsonl(args.candidate)
    except (OSError, ValueError) as e:
        print(f"[golden] 输入错误：{e}", file=sys.stderr)
        return 2

    if not goldens:
        print("[golden] baseline 为空，无法判定", file=sys.stderr)
        return 2

    cand_by_id = {c["id"]: c.get("output", "") for c in candidates if "id" in c}
    missing = [g["id"] for g in goldens if g.get("id") not in cand_by_id]
    if missing:
        print(f"[golden] 警告：{len(missing)} 个 id 在 candidate 中缺失（计入未通过）：{missing[:5]}…"
              if len(missing) > 5 else f"[golden] 警告：缺失 id：{missing}", file=sys.stderr)

    passed = 0
    failures: list[str] = []
    for g in goldens:
        gid = g.get("id")
        expects = g.get("expect_contains", []) or []
        output = cand_by_id.get(gid)
        if output is None:
            failures.append(f"{gid}: 输出缺失")
            continue
        if judge(args.mode, expects, output):
            passed += 1
        else:
            preview = output.replace("\n", " ")[:60]
            failures.append(f"{gid}: 未命中（输出前缀「{preview}」）")

    total = len(goldens)
    pass_rate = passed / total

    print("\n===== golden 验证结果 =====")
    print(f"样本数     : {total}")
    print(f"通过       : {passed}")
    print(f"通过率     : {pass_rate:.1%}（门槛 {args.min_pass:.1%}，模式 {args.mode}）")
    if args.verbose:
        for f in failures:
            print(f"  未通过：{f}")

    if pass_rate >= args.min_pass:
        print("[golden] 通过：满足 L4 退出条件（服务可用且通过率回到基线）")
        return 0
    print(f"[golden] 未达标：不满足 L4 退出条件。回退路径：上一版本同样坏 → 回更早 commit，排查现场配置 drift")
    return 1


if __name__ == "__main__":
    sys.exit(main())
