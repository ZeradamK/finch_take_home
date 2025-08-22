from __future__ import annotations

import uuid

from sqlmodel import Session

from apps.api.db import engine, init_db
from apps.api.models import Matter, Task, Dependency, DependencyKind
from apps.api.services.cycle import detect_cycle_with_edge


def setup_module():
	init_db()


def test_cycle_rejects_simple_back_edge():
	with Session(engine) as session:
		m = Matter(name="M1")
		session.add(m)
		session.commit()
		session.refresh(m)

		task_a = Task(matter_id=m.id, name="A")
		task_b = Task(matter_id=m.id, name="B")
		session.add(task_a)
		session.add(task_b)
		session.commit()

		# A -> B edge exists
		session.add(Dependency(task_id=task_b.id, kind=DependencyKind.task, depends_on_task_id=task_a.id))
		session.commit()

		# Adding B -> A should cycle
		has_cycle, path = detect_cycle_with_edge(session, m.id, task_b.id, task_a.id, include_time_edges=False)
		assert has_cycle
		assert task_a.id in path and task_b.id in path


