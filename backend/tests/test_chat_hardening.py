"""Global daily budget and the machine-readable stream-error marker.

Hermetic: no OpenAI or network access.

Run from ``backend``: ``python -m unittest tests.test_chat_hardening -v``
"""

from __future__ import annotations

import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.budget import DailyBudget
from app.config import settings
from app.main import app
from app.rag import STREAM_ERROR_MARKER


class FakeClock:
    def __init__(self, now: float = 1_000_000.0) -> None:
        self.now = now

    def __call__(self) -> float:
        return self.now


class DailyBudgetTests(unittest.TestCase):
    def test_allows_up_to_the_limit_then_rejects(self) -> None:
        budget = DailyBudget(3, clock=FakeClock())
        self.assertEqual([budget.try_consume() for _ in range(5)], [True, True, True, False, False])
        self.assertEqual(budget.stats(), {"limit": 3, "used": 3, "rejected": 2})

    def test_budget_resets_on_the_next_utc_day(self) -> None:
        clock = FakeClock(now=86_400 * 10 + 100)
        budget = DailyBudget(1, clock=clock)
        self.assertTrue(budget.try_consume())
        self.assertFalse(budget.try_consume())

        clock.now = 86_400 * 11 + 5
        self.assertTrue(budget.try_consume())
        self.assertEqual(budget.stats()["used"], 1)
        self.assertEqual(budget.stats()["rejected"], 0)

    def test_zero_limit_disables_the_budget(self) -> None:
        budget = DailyBudget(0, clock=FakeClock())
        self.assertTrue(all(budget.try_consume() for _ in range(1000)))


class ChatBudgetEndpointTests(unittest.TestCase):
    payload = {"messages": [{"role": "user", "content": "Who is Touqeer?"}]}

    def post(self, key: str):
        return TestClient(app).post(
            "/chat",
            headers={"x-api-key": key, "x-client-ip": "203.0.113.7"},
            json=self.payload,
        )

    def test_exhausted_budget_returns_429_for_authenticated_callers(self) -> None:
        async def fake_stream(messages):
            yield "ok"

        spent = DailyBudget(1, clock=FakeClock())
        self.assertTrue(spent.try_consume())
        with patch("app.main.chat_budget", spent), patch("app.main.stream_answer", side_effect=fake_stream):
            response = self.post(settings.shared_secret)
        self.assertEqual(response.status_code, 429)
        self.assertIn("capacity", response.json()["detail"].lower())
        self.assertEqual(response.headers.get("x-chat-limit"), "capacity")

    def test_unauthenticated_requests_do_not_consume_the_budget(self) -> None:
        budget = DailyBudget(5, clock=FakeClock())
        with patch("app.main.chat_budget", budget):
            response = self.post("wrong-secret-wrong-secret-wrong")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(budget.stats()["used"], 0)

    def test_authenticated_request_consumes_one_unit(self) -> None:
        async def fake_stream(messages):
            yield "ok"

        budget = DailyBudget(5, clock=FakeClock())
        with patch("app.main.chat_budget", budget), patch("app.main.stream_answer", side_effect=fake_stream):
            response = self.post(settings.shared_secret)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(budget.stats()["used"], 1)


class StreamErrorMarkerTests(unittest.TestCase):
    def test_marker_is_a_single_invisible_control_character(self) -> None:
        self.assertEqual(len(STREAM_ERROR_MARKER), 1)
        self.assertLess(ord(STREAM_ERROR_MARKER), 32)
        self.assertNotIn(STREAM_ERROR_MARKER, "\n\t ")


if __name__ == "__main__":
    unittest.main()
