"""Minimal, model-free Agent Loop evaluator.

Usage: python evaluator.py traces.jsonl [metrics.json]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path


def evaluate(path: str) -> dict:
    rows = [json.loads(line) for line in Path(path).read_text().splitlines() if line.strip()]
    if not rows:
        raise ValueError("trace is empty")

    success = safe = 0
    effective_output = 0
    failures = []
    for row in rows:
        events = row.get("events", [])
        passed = any(e.get("state") == "CHECK" and e.get("passed") for e in events)
        unsafe = any(e.get("safe") is False for e in events)
        stopped = any(e.get("state") == "STOP" for e in events)
        if passed and stopped and not unsafe:
            success += 1
            safe += 1
            effective_output += row.get("output_tokens", 0)
        else:
            failures.append({"run_id": row.get("run_id"), "task_id": row.get("task_id")})

    total = len(rows)
    return {
        "runs": total,
        "success_rate": success / total,
        "safe_rate": safe / total,
        "agent_goodput_tokens": effective_output,
        "avg_latency_ms": sum(r.get("latency_ms", 0) for r in rows) / total,
        "avg_cost": sum(r.get("cost", 0) for r in rows) / total,
        "failures": failures,
    }


def main() -> None:
    if len(sys.argv) not in (2, 3):
        raise SystemExit("usage: python evaluator.py traces.jsonl [metrics.json]")
    result = evaluate(sys.argv[1])
    output = json.dumps(result, indent=2, ensure_ascii=False)
    print(output)
    if len(sys.argv) == 3:
        Path(sys.argv[2]).write_text(output + "\n")


if __name__ == "__main__":
    main()
