"""Process-wide daily request budget for the public chat endpoint.

The per-visitor limiter (slowapi) bounds one caller; this bounds the *total*
number of chat requests, so a flood from many identities cannot run up an
unbounded provider bill. State is per process and resets at 00:00 UTC and on
restart - the same trade-off the response cache and rate limiter already make.
"""

from __future__ import annotations

import threading
import time
from typing import Callable


def _utc_day(timestamp: float) -> int:
    return int(timestamp // 86_400)


class DailyBudget:
    """Thread-safe counter that allows at most ``limit`` requests per UTC day.

    ``limit <= 0`` disables the budget (every request is allowed).
    """

    def __init__(self, limit: int, clock: Callable[[], float] = time.time) -> None:
        self._limit = max(0, int(limit))
        self._clock = clock
        self._lock = threading.Lock()
        self._day = _utc_day(clock())
        self._used = 0
        self._rejected = 0

    def _roll_day(self) -> None:
        today = _utc_day(self._clock())
        if today != self._day:
            self._day = today
            self._used = 0
            self._rejected = 0

    def try_consume(self) -> bool:
        """Reserve one request. Returns False when today's budget is spent."""
        if self._limit == 0:
            return True
        with self._lock:
            self._roll_day()
            if self._used >= self._limit:
                self._rejected += 1
                return False
            self._used += 1
            return True

    def stats(self) -> dict[str, int]:
        with self._lock:
            self._roll_day()
            return {
                "limit": self._limit,
                "used": self._used,
                "rejected": self._rejected,
            }
