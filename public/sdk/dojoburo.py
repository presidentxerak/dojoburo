"""Dojoburo SDK for Python 3.9+. One file, standard library only.

Keep it on the server: the key must never reach a client.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request
import uuid
from typing import Any, Callable, Optional


class DojoburoBlocked(Exception):
    """Raised when the guard refuses. `verdict` holds the full answer."""

    def __init__(self, verdict: dict):
        super().__init__(f"Dojoburo: {verdict['reason']}")
        self.verdict = verdict


class DojoburoError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(f"Dojoburo {status}: {message}")
        self.status, self.code = status, code


class Dojoburo:
    def __init__(self, key: str, agent: str, url: str = "https://dojoburo.vercel.app", on_error: str = "closed", timeout: float = 3.0):
        """on_error: "closed" stops the agent if the guard cannot be reached (default), "open" lets it continue."""
        if not key or not agent:
            raise ValueError("key and agent are required")
        self.key, self.agent, self.url = key, agent, url.rstrip("/")
        self.on_error, self.timeout = on_error, timeout

    def _post(self, path: str, body: dict) -> dict:
        req = urllib.request.Request(
            self.url + path, data=json.dumps(body).encode(), method="POST",
            headers={"content-type": "application/json", "authorization": f"Bearer {self.key}", "user-agent": "dojoburo-python/1"},
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as res:
                return json.load(res)
        except urllib.error.HTTPError as e:
            try:
                data = json.load(e)
            except ValueError:
                data = {}
            raise DojoburoError(e.code, data.get("error", "error"), data.get("message", "unexpected answer")) from None

    def check(self, stage: str, content: Optional[str] = None, tool: Optional[dict] = None, run_id: Optional[str] = None) -> dict:
        """Asks for a decision. Read "allowed"."""
        body = {"agent": self.agent, "stage": stage, "content": content, "tool": tool, "run_id": run_id}
        try:
            return self._post("/api/v1/check", {k: v for k, v in body.items() if v is not None})
        except (DojoburoError, OSError) as e:
            # A wrong key or an unknown agent is a mistake to fix, not an outage to tolerate.
            if isinstance(e, DojoburoError) and e.status < 500 and e.status != 429:
                raise
            allowed = self.on_error == "open"
            return {"allowed": allowed, "action": "allow" if allowed else "block", "reason": "The guard could not be reached.",
                    "rule_id": "GUARD-UNREACHABLE", "pack": None, "severity": None, "posture": "normal", "observed": []}

    def ingest(self, *events: dict) -> dict:
        """Sends what already happened: usage, answers, errors."""
        return self._post("/api/v1/ingest", {"events": [{"agent": self.agent, **e} for e in events]})

    def run(self, run_id: Optional[str] = None) -> "Run":
        """One run, one budget. Create one per conversation or per task."""
        return Run(self, run_id or str(uuid.uuid4()))


class Run:
    def __init__(self, client: Dojoburo, run_id: str):
        self.client, self.id = client, run_id

    def _ask(self, **q: Any) -> dict:
        verdict = self.client.check(run_id=self.id, **q)
        if not verdict["allowed"]:
            raise DojoburoBlocked(verdict)
        return verdict

    def input(self, content: str) -> dict:
        return self._ask(stage="input", content=content)

    def output(self, content: str) -> dict:
        return self._ask(stage="output", content=content)

    def tool(self, name: str, args: Any = None, execute: Optional[Callable[[], Any]] = None) -> Any:
        """Checks the call, runs it, then checks what it brings back."""
        call = {"name": name}
        if args is not None:
            call["args"] = args
        self._ask(stage="tool_call", tool=call)
        if execute is None:
            return None
        result = execute()
        content = result if isinstance(result, str) else "" if result is None else json.dumps(result, default=str)
        if content:
            self._ask(stage="tool_result", content=content[:64000])
        return result

    def usage(self, tokens: int = 0, cost_usd: float = 0.0, latency_ms: Optional[int] = None) -> dict:
        event = {"kind": "llm", "run_id": self.id, "tokens": tokens, "cost_usd": cost_usd}
        if latency_ms is not None:
            event["latency_ms"] = latency_ms
        return self.client.ingest(event)


def verify_webhook(raw: bytes, header: str, secret: str, tolerance: int = 300) -> bool:
    """Checks the signature of a kill webhook. `raw` is the body as received."""
    parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
    if "t" not in parts or "v1" not in parts or abs(time.time() - int(parts["t"])) > tolerance:
        return False
    expected = hmac.new(secret.encode(), parts["t"].encode() + b"." + raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, parts["v1"])
