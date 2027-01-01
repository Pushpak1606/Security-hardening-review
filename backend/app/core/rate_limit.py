"""Lightweight process-local sliding-window rate limiter and runtime metrics."""

from __future__ import annotations

import threading
import time
from collections import deque
from dataclasses import dataclass, field


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window limiter.

    Note: State is process-local. For multi-replica production deployments,
    back this interface with Redis or an API gateway rate limiter.
    """

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._events: dict[str, deque[float]] = {}

    def check(self, key: str, max_attempts: int, window_seconds: int) -> tuple[bool, int]:
        """Record an attempt and return (allowed, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._events.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_attempts:
                retry_after = max(1, int(window_seconds - (now - bucket[0])) + 1)
                return False, retry_after
            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._events.clear()


@dataclass
class ProcessMetrics:
    """Process-local operational metrics (not shared across worker processes)."""

    started_at: float = field(default_factory=time.time)
    total_requests: int = 0
    error_requests: int = 0
    total_duration_ms: float = 0.0
    status_buckets: dict[str, int] = field(
        default_factory=lambda: {"2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0}
    )
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def record(self, status_code: int, duration_ms: float) -> None:
        bucket = f"{status_code // 100}xx"
        with self._lock:
            self.total_requests += 1
            self.total_duration_ms += duration_ms
            if status_code >= 400:
                self.error_requests += 1
            if bucket in self.status_buckets:
                self.status_buckets[bucket] += 1

    def snapshot(self) -> dict[str, object]:
        with self._lock:
            avg_ms = (
                round(self.total_duration_ms / self.total_requests, 2)
                if self.total_requests > 0
                else 0.0
            )
            return {
                "scope": "process_local",
                "uptime_seconds": round(max(0.0, time.time() - self.started_at), 1),
                "total_requests": self.total_requests,
                "error_requests": self.error_requests,
                "error_rate_percent": (
                    round((self.error_requests / self.total_requests) * 100, 2)
                    if self.total_requests > 0
                    else 0.0
                ),
                "average_response_time_ms": avg_ms,
                "status_buckets": dict(self.status_buckets),
            }


rate_limiter = SlidingWindowRateLimiter()
metrics = ProcessMetrics()
