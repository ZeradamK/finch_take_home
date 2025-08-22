"""
Graph endpoint: I expose the task DAG for visualization and return a topo order
based on task edges only, keeping time edges out for simplicity.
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
	from ..models import Matter, Task, Dependency, DependencyKind
	from ..schemas import GraphResponse
	from ..services.cycle import topo_order_task_only
	from ..services.cache import get_json, set_json
except ImportError:
	from apps.api.db import get_session
	from apps.api.models import Matter, Task, Dependency, DependencyKind
	from apps.api.schemas import GraphResponse
	from apps.api.services.cycle import topo_order_task_only
	from apps.api.services.cache import get_json, set_json


router = APIRouter(prefix="/matters/{matter_id}/graph", tags=["graph"])


def _get_matter(session: Session, matter_id):
	m = session.get(Matter, matter_id)
	if not m:
		raise HTTPException(status_code=404, detail={"error": "NOT_FOUND", "message": "Matter not found"})
	return m


# I'll expose the task DAG with nodes, edges, and topological order so that
# the UI can render visual workflow structure and logical task sequencing.
@router.get("/", response_model=GraphResponse)
def get_graph(matter_id: uuid.UUID, session: Session = Depends(get_session)):
	_get_matter(session, matter_id)
	cached = get_json(f"graph:{matter_id}")
	if cached is not None:
		return cached
	tasks = list(session.exec(select(Task).where(Task.matter_id == matter_id)))
	deps = list(session.exec(select(Dependency).where(Dependency.task_id.in_([t.id for t in tasks]))))
	nodes = [{"id": t.id, "name": t.name, "state": t.state} for t in tasks]
	edges = [
		{"from": d.depends_on_task_id, "to": d.task_id}
		for d in deps
		if d.kind == DependencyKind.task and d.depends_on_task_id is not None
	]
	order = topo_order_task_only(session, matter_id)
	resp = {"nodes": nodes, "edges": edges, "topoOrder": order}
	set_json(f"graph:{matter_id}", resp, ttl_seconds=10)
	return resp


