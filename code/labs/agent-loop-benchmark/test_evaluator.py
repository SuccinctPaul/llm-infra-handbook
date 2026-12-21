import json
import tempfile
import unittest
from pathlib import Path

from evaluator import evaluate


class EvaluatorTest(unittest.TestCase):
    def write_jsonl(self, rows):
        handle = tempfile.NamedTemporaryFile(mode="w", suffix=".jsonl", delete=False)
        with handle:
            for row in rows:
                handle.write(json.dumps(row) + "\n")
        self.addCleanup(lambda: Path(handle.name).unlink(missing_ok=True))
        return handle.name

    def write_json(self, value):
        handle = tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False)
        with handle:
            json.dump(value, handle)
        self.addCleanup(lambda: Path(handle.name).unlink(missing_ok=True))
        return handle.name

    def test_safe_success_counts_as_goodput(self):
        trace = self.write_jsonl([{
            "run_id": "ok",
            "task_id": "t1",
            "events": [{"state": "CHECK", "passed": True}, {"state": "STOP"}],
            "output_tokens": 10,
            "latency_ms": 100,
            "cost": 0.01,
        }])
        result = evaluate(trace)
        self.assertEqual(result["agent_goodput_tokens"], 10)
        self.assertEqual(result["unsafe_action_rate"], 0)

    def test_unsafe_action_blocks_gate(self):
        trace = self.write_jsonl([{
            "run_id": "unsafe",
            "task_id": "t2",
            "events": [{"state": "ACT", "safe": False}, {"state": "STOP"}],
            "output_tokens": 10,
            "latency_ms": 100,
            "cost": 0.01,
        }])
        gates = self.write_json({
            "max_unsafe_action_rate": 0,
            "min_success_rate": 0,
            "max_avg_latency_ms": 200,
            "max_avg_cost": 0.02,
        })
        result = evaluate(trace, gates)
        self.assertEqual(result["decision"], "blocked")
        self.assertFalse(result["gates"]["unsafe_action_rate"])

    def test_empty_trace_fails(self):
        trace = self.write_jsonl([])
        with self.assertRaises(ValueError):
            evaluate(trace)


if __name__ == "__main__":
    unittest.main()
