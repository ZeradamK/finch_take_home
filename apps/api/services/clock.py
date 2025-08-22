"""
I abstract time behind a Clock so tests can fast-forward. DefaultClock is UTC now,
FrozenClock is handy for deterministic E2E.
"""
from __future__ import annotations

from datetime import datetime, timezone, timedelta
from typing import Protocol
from fastapi import Depends


class Clock(Protocol):
	def now(self) -> datetime:  # pragma: no cover - protocol signature
		...


class DefaultClock:
	def now(self) -> datetime:
		return datetime.now(timezone.utc)


class FrozenClock:
	def __init__(self, start: datetime | None = None) -> None:
		self._now = start or datetime.now(timezone.utc)

	def now(self) -> datetime:
		return self._now

	def advance(self, delta: timedelta) -> None:
		self._now = self._now + delta


# I'll provide a clock dependency for time calculations so that
# we can inject test clocks for predictable time-based testing.
def get_clock() -> Clock:
	return DefaultClock()


