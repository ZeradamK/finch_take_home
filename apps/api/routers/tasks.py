from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
import uuid
from sqlmodel import Session, select

import sys
from pathlib import Path

project_root = Path(__file__).parent.parent.parent.parent
if str(project_root) not in sys.path:
	sys.path.insert(0, str(project_root))

try:
	from ..db import get_session
	from ..models import Dependency, DependencyKind, Matter, Task, TaskState, Event, EventKind
	from ..schemas import TaskCreate, DependencyCreate, TriggerSuccess, TriggerFailure, ErrorResponse
	from ..services.cycle import detect_cycle_with_edge
	from ..services.dependencies import are_dependencies_satisfied
	from ..services.clock import DefaultClock, Clock, get_clock
	from ..services.cache import delete_keys
except ImportError:
	from apps.api.db import get_session
	from apps.api.models import Dependency, DependencyKind, Matter, Task, TaskState, Event, EventKind
	from apps.api.schemas import TaskCreate, DependencyCreate, TriggerSuccess, TriggerFailure, ErrorResponse
	from apps.api.services.cycle import detect_cycle_with_edge
	from apps.api.services.dependencies import are_dependencies_satisfied
	from apps.api.services.clock import DefaultClock, Clock, get_clock
	from apps.api.services.cache import delete_keys


router = APIRouter(prefix="/matters/{matter_id}/tasks", tags=["tasks"])


def _get_matter(session: Session, matter_id):
	m = session.get(Matter, matter_id)
	if not m:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Matter not found"})
	return m


# I'll add a new task to a matter and enforce name uniqueness so that
# we maintain data integrity, then log events and bust caches for UI refresh.
@router.post("/", response_model=dict)
def create_task(matter_id: uuid.UUID, payload: TaskCreate, session: Session = Depends(get_session)):
	_get_matter(session, matter_id)
	# Enforce unique name within matter
	existing = session.exec(select(Task).where(Task.matter_id == matter_id, Task.name == payload.name)).first()
	if existing:
		raise HTTPException(status_code=409, detail={"error": "DUPLICATE", "message": "Task name must be unique within matter"})
	task = Task(matter_id=matter_id, name=payload.name, state=TaskState.pending)
	session.add(task)
	session.commit()
	session.refresh(task)
	# Log event
	session.add(Event(matter_id=matter_id, task_id=task.id, kind=EventKind.task_created, message=f"Task {task.name} created"))
	session.commit()
	# Bust caches
	delete_keys(f"status:{matter_id}", f"graph:{matter_id}")
	return {
		"id": task.id,
		"matter_id": task.matter_id,
		"name": task.name,
		"state": task.state,
		"completed_at": task.completed_at,
		"created_at": task.created_at,
	}


# I'll connect tasks via dependency edges and detect cycles so that
# we prevent workflow deadlocks, then log events and invalidate caches for UI updates.
@router.post("/{task_id}/dependencies", responses={409: {"model": ErrorResponse}})
def add_dependency(matter_id: uuid.UUID, task_id: uuid.UUID, payload: DependencyCreate, session: Session = Depends(get_session)):
	_get_matter(session, matter_id)
	task = session.get(Task, task_id)
	if not task or task.matter_id != matter_id:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Task not found"})

	if isinstance(payload, dict):
		kind = payload.get("kind")
	else:
		kind = payload.kind

	if kind == DependencyKind.task:
		depends_on_task_id = payload.depends_on_task_id  # type: ignore
		# cycle detection on task edges only
		has_cycle, path = detect_cycle_with_edge(session, matter_id, depends_on_task_id, task_id, include_time_edges=False)
		if has_cycle:
			raise HTTPException(status_code=409, detail={"error": "CYCLE", "message": "Dependency would create a cycle", "details": {"path": [str(x) for x in path]}})
		dep = Dependency(task_id=task_id, kind=DependencyKind.task, depends_on_task_id=depends_on_task_id)
		session.add(dep)
		session.commit()
		# Log event
		session.add(Event(matter_id=matter_id, task_id=task_id, kind=EventKind.dependency_added, message="Task dependency added"))
		session.commit()
		delete_keys(f"status:{matter_id}", f"graph:{matter_id}")
		return {"ok": True}
	elif kind == DependencyKind.time:
		base_task_id = payload.base_task_id  # type: ignore
		wait_seconds = payload.wait_seconds  # type: ignore
		dep = Dependency(task_id=task_id, kind=DependencyKind.time, base_task_id=base_task_id, wait_seconds=wait_seconds)
		session.add(dep)
		session.commit()
		# Log event
		session.add(Event(matter_id=matter_id, task_id=task_id, kind=EventKind.dependency_added, message="Time dependency added"))
		session.commit()
		delete_keys(f"status:{matter_id}", f"graph:{matter_id}")
		return {"ok": True}
	else:
		raise HTTPException(status_code=400, detail={"error": "BAD_REQUEST", "message": "Unknown dependency kind"})


# I'll attempt to complete a task if all dependencies are satisfied so that
# workflow progresses correctly, then stamp completion time or return blocking reasons.
@router.post("/{task_id}/trigger", responses={200: {"model": TriggerSuccess}, 400: {"model": TriggerFailure}})
def trigger_task(matter_id: uuid.UUID, task_id: uuid.UUID, session: Session = Depends(get_session), clock: Clock = Depends(get_clock)):
	_get_matter(session, matter_id)
	task = session.get(Task, task_id)
	if not task or task.matter_id != matter_id:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Task not found"})

	if task.state == TaskState.complete and task.completed_at is not None:
		return {
			"message": f"Task {task.name} complete.",
			"task": {
				"id": task.id,
				"matter_id": task.matter_id,
				"name": task.name,
				"state": task.state,
				"completed_at": task.completed_at,
				"created_at": task.created_at,
			},
		}

	satisfied, blockers = are_dependencies_satisfied(session, task, clock)
	if satisfied:
		from datetime import datetime, timezone
		task.state = TaskState.complete
		task.completed_at = datetime.now(timezone.utc)
		session.add(task)
		session.commit()
		# Log event
		session.add(Event(matter_id=matter_id, task_id=task.id, kind=EventKind.task_completed, message=f"Task {task.name} completed"))
		session.commit()
		delete_keys(f"status:{matter_id}", f"graph:{matter_id}")
		return {
			"message": f"Task {task.name} complete.",
			"task": {
				"id": task.id,
				"matter_id": task.matter_id,
				"name": task.name,
				"state": task.state,
				"completed_at": task.completed_at,
				"created_at": task.created_at,
			},
		}
	else:
		from starlette.responses import JSONResponse
		# Log blocked trigger
		session.add(Event(matter_id=matter_id, task_id=task.id, kind=EventKind.trigger_blocked, message=f"Task {task.name} blocked: {'; '.join(blockers)}"))
		session.commit()
		return JSONResponse(status_code=400, content={"message": f"Task {task.name} not ready", "reasons": blockers})


