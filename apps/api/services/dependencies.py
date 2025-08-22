"""
Dependency evaluation lives here. I compute human-friendly blockers and decide if
a task is ready to trigger, including time gaps after base task completion.
"""
from __future__ import annotations

from datetime import timedelta, timezone
from typing import List, Tuple

from sqlmodel import Session, select

# Support both relative and absolute imports
try:
    from ..models import Dependency, DependencyKind, Task
    from .clock import Clock
except ImportError:
    from models import Dependency, DependencyKind, Task  # type: ignore
    from services.clock import Clock  # type: ignore


# I'll format remaining wait time into readable strings like "3d 2h" so that
# the UI can show clear time-based blocking reasons.
def _humanize_seconds_left(seconds_left: int) -> str:
	if seconds_left <= 0:
		return "0s left"
	days = seconds_left // 86400
	rem = seconds_left % 86400
	hours = rem // 3600
	rem %= 3600
	minutes = rem // 60
	parts = []
	if days:
		parts.append(f"{days}d")
	if hours:
		parts.append(f"{hours}h")
	if not days and not hours:
		parts.append(f"{minutes}m")
	return " ".join(parts) + " left"


# I'll check all dependencies for a task and return human-friendly blocker reasons so that
# the status API and trigger validation can inform users why tasks aren't ready.
def compute_blockers(session: Session, task: Task, clock: Clock) -> List[str]:
	blockers: List[str] = []
	deps = list(session.exec(select(Dependency).where(Dependency.task_id == task.id)))
	for dep in deps:
		if dep.kind == DependencyKind.task:
			assert dep.depends_on_task_id is not None
			parent = session.get(Task, dep.depends_on_task_id)
			if not parent or parent.completed_at is None:
				# Text: "Sign Engagement Letter not complete"
				if parent:
					blockers.append(f"{parent.name} not complete")
				else:
					blockers.append("Required task not complete")
		elif dep.kind == DependencyKind.time:
			assert dep.base_task_id is not None and dep.wait_seconds is not None
			base = session.get(Task, dep.base_task_id)
			if not base or base.completed_at is None:
				if base:
					blockers.append(f"{base.name} not complete")
				else:
					blockers.append("Base task not complete")
			else:
				now = clock.now()
				completed_at = base.completed_at
				if completed_at is not None and completed_at.tzinfo is None:
					completed_at = completed_at.replace(tzinfo=timezone.utc)
				elapsed = (now - completed_at).total_seconds()  # type: ignore[arg-type]
				if elapsed < dep.wait_seconds:
					left = int(dep.wait_seconds - elapsed)
					blockers.append(
						f"Time since {base.name} not met ({_humanize_seconds_left(left)})"
					)
	return blockers


# I'll determine if a task is ready to trigger by checking all dependencies so that
# the trigger endpoint can validate readiness before marking tasks complete.
def are_dependencies_satisfied(session: Session, task: Task, clock: Clock) -> Tuple[bool, List[str]]:
	blockers = compute_blockers(session, task, clock)
	return len(blockers) == 0, blockers


