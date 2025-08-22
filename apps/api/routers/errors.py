"""
Errors endpoint: I surface persisted error logs so we can triage issues quickly
without digging into server stdout.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlmodel import Session, select

import sys
from pathlib import Path

project_root = Path(__file__).parent.parent.parent.parent
if str(project_root) not in sys.path:
	sys.path.insert(0, str(project_root))

try:
	from ..db import get_session
	from ..models import ErrorLog
except ImportError:
	from apps.api.db import get_session
	from apps.api.models import ErrorLog


router = APIRouter(prefix="/errors", tags=["errors"])


@router.get("/")
def list_errors(limit: int = 100, session: Session = Depends(get_session)):
	items = list(session.exec(select(ErrorLog).order_by(ErrorLog.ts.desc()).limit(limit)))
	return [
		{
			"id": e.id,
			"ts": e.ts,
			"level": e.level,
			"message": e.message,
			"path": e.path,
			"method": e.method,
			"stack": e.stack,
			"context": e.context,
		}
		for e in items
	]


