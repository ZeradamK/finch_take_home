"""
Status endpoint: quick snapshot of each task’s state and blockers. Handy for the
dashboard’s badges and guardrails.
"""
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
	from ..models import Matter, Task, TaskState
	from ..schemas import TaskWithDeps
	from ..services.dependencies import compute_blockers
	from ..services.clock import DefaultClock
	from ..services.cache import get_json, set_json
except ImportError:
	from apps.api.db import get_session
	from apps.api.models import Matter, Task, TaskState
	from apps.api.schemas import TaskWithDeps
	from apps.api.services.dependencies import compute_blockers
	from apps.api.services.clock import DefaultClock
	from apps.api.services.cache import get_json, set_json


router = APIRouter(prefix="/matters/{matter_id}/status", tags=["status"])


def _get_matter(session: Session, matter_id):
	m = session.get(Matter, matter_id)
	if not m:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Matter not found"})
	return m


# I'll compute a lightweight per-task snapshot with states and blockers so that
# the dashboard can display KPIs quickly, and cache results for performance.
@router.get("/")
def get_status(matter_id: uuid.UUID, session: Session = Depends(get_session)):
	_get_matter(session, matter_id)
	clock = DefaultClock()
	cache_key = f"status:{matter_id}"
	cached = get_json(cache_key)
	if cached is not None:
		return cached
	tasks = list(session.exec(select(Task).where(Task.matter_id == matter_id)))
	result = []
	for t in tasks:
		blockers = compute_blockers(session, t, clock) if t.state != TaskState.complete else []
		result.append(
			{
				"id": t.id,
				"name": t.name,
				"state": t.state,
				"blockers": blockers,
			}
		)
	set_json(cache_key, result, ttl_seconds=5)
	return result


