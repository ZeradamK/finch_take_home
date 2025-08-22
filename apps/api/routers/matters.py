from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
import uuid
from sqlmodel import Session, select

# Robust import strategy
import sys
from pathlib import Path

# Add project root to path if not already there
project_root = Path(__file__).parent.parent.parent.parent
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

try:
    from ..db import get_session
    from ..models import Matter, Task, TaskState, Dependency, Event, EventKind
    from ..schemas import MatterCreate, MatterRead, MatterListItem
    from ..services.defaults import seed_default_tasks
    from ..services.dependencies import compute_blockers
    from ..services.clock import DefaultClock
except ImportError:
    from apps.api.db import get_session
    from apps.api.models import Matter, Task, TaskState, Dependency, Event, EventKind
    from apps.api.schemas import MatterCreate, MatterRead, MatterListItem
    from apps.api.services.defaults import seed_default_tasks
    from apps.api.services.dependencies import compute_blockers
    from apps.api.services.clock import DefaultClock


router = APIRouter(prefix="/matters", tags=["matters"])


# I'll create a new matter, seed default tasks, and log an event so that
# the UI gets a fully hydrated matter with tasks, dependencies, and blockers.
@router.post("/", response_model=MatterRead)
def create_matter(payload: MatterCreate, session: Session = Depends(get_session)):
	matter = Matter(name=payload.name)
	session.add(matter)
	session.commit()
	session.refresh(matter)

	# Seed defaults
	seed_default_tasks(session, matter.id)
	session.commit()

	# Log event
	session.add(Event(matter_id=matter.id, kind=EventKind.matter_created, message=f"Matter {matter.name} created"))
	session.commit()

	# Load tasks with deps and blockers
	tasks = list(session.exec(select(Task).where(Task.matter_id == matter.id)))
	deps = list(session.exec(select(Dependency).where(Dependency.task_id.in_([t.id for t in tasks]))))
	clock = DefaultClock()

	return MatterRead(
		id=matter.id,
		name=matter.name,
		created_at=matter.created_at,
		tasks=[
			{
				"id": t.id,
				"matter_id": t.matter_id,
				"name": t.name,
				"state": t.state,
				"completed_at": t.completed_at,
				"created_at": t.created_at,
				"dependencies": [
					{
						"id": d.id,
						"kind": d.kind,
						"depends_on_task_id": d.depends_on_task_id,
						"base_task_id": d.base_task_id,
						"wait_seconds": d.wait_seconds,
					}
					for d in deps
					if d.task_id == t.id
				],
				"blockers": compute_blockers(session, t, clock) if t.state != TaskState.complete else [],
			}
			for t in tasks
		],
	)


# I'll list all matters with aggregated task counts so that
# the dashboard can render KPI cards and overview tiles efficiently.
@router.get("/", response_model=list[MatterListItem])
def list_matters(session: Session = Depends(get_session)):
	matters = list(session.exec(select(Matter)))
	items: list[MatterListItem] = []
	for m in matters:
		tasks = list(session.exec(select(Task).where(Task.matter_id == m.id)))
		pending = sum(1 for t in tasks if t.state == TaskState.pending)
		complete = sum(1 for t in tasks if t.state == TaskState.complete)
		failed = sum(1 for t in tasks if t.state == TaskState.failed)
		items.append(
			MatterListItem(
				id=m.id,
				name=m.name,
				created_at=m.created_at,
				pending=pending,
				complete=complete,
				failed=failed,
			)
		)
	return items

# Compatibility: support no-trailing-slash variants to avoid redirects breaking preflight/proxies
# I'll mirror the list route without trailing slash so that
# API clients don't hit unnecessary redirects during preflight.
@router.get("", response_model=list[MatterListItem])
def list_matters_no_slash(session: Session = Depends(get_session)):
	return list_matters(session)


# I'll mirror create without trailing slash so that
# the Next.js proxy handles requests cleanly without redirects.
@router.post("", response_model=MatterRead)
def create_matter_no_slash(payload: MatterCreate, session: Session = Depends(get_session)):
	return create_matter(payload, session)


# I'll fetch a matter and expand all tasks with dependencies and blockers so that
# the detail page can render the complete workflow state in one API call.
@router.get("/{matter_id}", response_model=MatterRead)
def get_matter(matter_id: uuid.UUID, session: Session = Depends(get_session)):
	m = session.get(Matter, matter_id)
	if not m:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Matter not found"})
	tasks = list(session.exec(select(Task).where(Task.matter_id == m.id)))
	deps = list(session.exec(select(Dependency).where(Dependency.task_id.in_([t.id for t in tasks]))))
	clock = DefaultClock()
	return MatterRead(
		id=m.id,
		name=m.name,
		created_at=m.created_at,
		tasks=[
			{
				"id": t.id,
				"matter_id": t.matter_id,
				"name": t.name,
				"state": t.state,
				"completed_at": t.completed_at,
				"created_at": t.created_at,
				"dependencies": [
					{
						"id": d.id,
						"kind": d.kind,
						"depends_on_task_id": d.depends_on_task_id,
						"base_task_id": d.base_task_id,
						"wait_seconds": d.wait_seconds,
					}
					for d in deps
					if d.task_id == t.id
				],
				"blockers": compute_blockers(session, t, clock) if t.state != TaskState.complete else [],
			}
			for t in tasks
		],
	)


