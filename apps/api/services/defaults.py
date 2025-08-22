"""
I seed the default matter workflow here. It's the canonical graph the assessment
asks for: Intake → Sign → Collect → Demand, with Check-in gated by Sign and +14d.
"""
from __future__ import annotations

from typing import Dict

from sqlmodel import Session

# Support both relative and absolute imports
try:
    from ..models import Task, Dependency, DependencyKind, TaskState
except ImportError:
    from models import Task, Dependency, DependencyKind, TaskState  # type: ignore


TWO_WEEKS_SECONDS = 14 * 24 * 3600


# I'll create the canonical law firm workflow when a new matter is created so that
# we have the demo tasks that match the assessment requirements.
def seed_default_tasks(session: Session, matter_id) -> Dict[str, Task]:
	"""Create default tasks and dependencies for a new Matter.

	Returns a mapping from task name to Task instance.
	"""
	name_to_task: Dict[str, Task] = {}

	def add_task(name: str) -> Task:
		t = Task(matter_id=matter_id, name=name, state=TaskState.pending)
		session.add(t)
		session.flush()
		name_to_task[name] = t
		return t

	# Create tasks
	intake = add_task("Intake Call")
	sign = add_task("Sign Engagement Letter")
	collect = add_task("Collect Medical Records")
	checkin = add_task("Client Check-in")
	demand = add_task("Create Demand")

	# Create dependencies
	# Sign depends on Intake complete
	session.add(Dependency(task_id=sign.id, kind=DependencyKind.task, depends_on_task_id=intake.id))

	# Collect depends on Sign complete
	session.add(Dependency(task_id=collect.id, kind=DependencyKind.task, depends_on_task_id=sign.id))

	# Client Check-in depends on Sign complete AND 2 weeks after Intake
	session.add(Dependency(task_id=checkin.id, kind=DependencyKind.task, depends_on_task_id=sign.id))
	session.add(Dependency(task_id=checkin.id, kind=DependencyKind.time, base_task_id=intake.id, wait_seconds=TWO_WEEKS_SECONDS))

	# Create Demand depends on Collect complete
	session.add(Dependency(task_id=demand.id, kind=DependencyKind.task, depends_on_task_id=collect.id))

	return name_to_task


