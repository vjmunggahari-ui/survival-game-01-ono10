#!/usr/bin/env python3
"""Run the Lantern Tide mock-judge prompt across the QUAD relays.

Usage: python3 tools/mock-judge.py [relay ...]
With no args, runs all relays in QUAD order. Each relay is one subprocess
call with the prompt read from tools/mock-judge-prompt.md (no shell quoting).
Prints each relay's status + content (truncated), and a compact verdict table.
"""
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PROMPT = (HERE / "mock-judge-prompt.md").read_text()

RELAYS = [
    ("groq", "custom.groq/bin/groq.py", "openai/gpt-oss-120b", 1200),
    ("xkiro", "custom.xkiro/bin/xkiro.py", "cohere/command-r-08-2024", 400),
    ("bluesminds", "custom.bluesminds/bin/bluesminds.py", "meta/llama-3.2-11b-vision-instruct", 800),
    ("requesty", "custom.requesty/bin/requesty.py", "vertex/gemini-4-neon", 800),
    ("coarena", "custom.coarena/bin/coarena.py", "deepseek-v4-1-flash-1017", 800),
    ("100milionseek", "custom.100milionseek/bin/milionseek.py", "deepseek-v4.1-flash-free", 800),
    ("xingchi", "custom.xingchiapi/bin/xingchi.py", "gpt-6.1-sol", 800),
    ("zai", "custom.zai/bin/zai.py", "glm-4.5-flash", 1200),
    ("nvidia", "custom.nvidia/bin/nvidia.py", "moonshotai/kimi-k3.1-pro", 256),
]

CONN = Path.home() / "workspace" / "custom-connectors"


def run_relay(name, script, model, max_tokens):
    cmd = [sys.executable, str(CONN / script), "chat"]
    if model:
        cmd += ["--model", model]
    cmd += ["--prompt", PROMPT, "--max-tokens", str(max_tokens)]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except subprocess.TimeoutExpired:
        return {"relay": name, "ok": False, "error": "timeout 120s"}
    out = (r.stdout or "").strip()
    if not out:
        return {"relay": name, "ok": False, "error": "empty stdout, rc=%d stderr=%s" % (r.returncode, (r.stderr or "")[:300])}
    data = None
    try:
        data = json.loads(out)
    except json.JSONDecodeError:
        # The relay CLI truncates long JSON at ~2000 chars: close the string
        # and the object, allowing literal control characters, and salvage.
        try:
            data = json.loads(out.rstrip() + '"}', strict=False)
        except json.JSONDecodeError as e:
            return {"relay": name, "ok": False, "error": "JSON parse failed (%s); raw tail=%r" % (e, out[-200:])}
    content = data.get("content") or ""
    if not content:
        body = data.get("body", {})
        if isinstance(body, dict):
            content = body.get("content") or ""
            if not content:
                choices = body.get("choices") or []
                if choices and isinstance(choices[0], dict):
                    msg = choices[0].get("message") or {}
                    content = msg.get("content") or ""
    if isinstance(content, list):
        content = " ".join(
            (c.get("text") or "") for c in content if isinstance(c, dict)
        )
    status = data.get("status", "?")
    if status != 200 or not content:
        return {"relay": name, "ok": False, "error": "status=%s content=%r body=%s" % (status, str(content)[:120], str(data)[:300])}
    return {"relay": name, "ok": True, "model": data.get("model", model), "content": content}


def main(argv):
    wanted = argv[1:] or [r[0] for r in RELAYS]
    results = {}
    for name, script, model, tokens in RELAYS:
        if name not in wanted:
            continue
        res = run_relay(name, script, model, tokens)
        results[name] = res
        print("=" * 70)
        print("RELAY %s: %s" % (name, "OK" if res["ok"] else "FAIL"))
        if res["ok"]:
            print(res["content"][:2200])
        else:
            print("ERROR: " + res["error"])
    print("=" * 70)
    print("SUMMARY: " + ", ".join(
        "%s=%s" % (k, "ok" if v["ok"] else "fail") for k, v in results.items()
    ))
    (HERE / "mock-judge-results.json").write_text(json.dumps(results, indent=2))
    print("results saved to tools/mock-judge-results.json")


if __name__ == "__main__":
    main(sys.argv)
