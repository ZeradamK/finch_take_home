"""
Events endpoint: I list recent events so the UI can show a lightweight activity
feed—task completed, dependency added, and so on.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

import sys
from pathlib import Path

project_root = Path(__file__).parent.parent.parent.parent
if str(project_root) not in sys.path:
	sys.path.insert(0, str(project_root))

try:
	from ..db import get_session
	from ..models import Matter, Event
	from ..schemas import EventRead
except ImportError:
	from apps.api.db import get_session
	from apps.api.models import Matter, Event
	from apps.api.schemas import EventRead


router = APIRouter(prefix="/matters/{matter_id}/events", tags=["events"])
global_router = APIRouter(prefix="/events", tags=["events"])


def _get_matter(session: Session, matter_id):
	m = session.get(Matter, matter_id)
	if not m:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Matter not found"})
	return m


# I'll list recent events for a matter so that
# the UI can display an activity feed showing workflow progress.
@router.get("/", response_model=list[EventRead])
def list_events(matter_id, session: Session = Depends(get_session)):
	_get_matter(session, matter_id)
	items = list(session.exec(select(Event).where(Event.matter_id == matter_id).order_by(Event.ts.desc())))
	return items


# I'll list all recent events across all matters so that
# the dashboard can show comprehensive activity feed with matter context.
@global_router.get("/", response_model=list[EventRead])
def list_all_events(session: Session = Depends(get_session), limit: int = 20):
	items = list(session.exec(select(Event).order_by(Event.ts.desc()).limit(limit)))
	return items


