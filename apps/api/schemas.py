from __future__ import annotations

import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field
from typing import Literal

# Support both relative and absolute imports
try:
    from .models import TaskState, DependencyKind
except ImportError:
    from models import TaskState, DependencyKind  # type: ignore


class ErrorResponse(BaseModel):
	model_config = ConfigDict(extra="ignore")
	error: str
	message: str
	details: Optional[dict] = None


class MatterCreate(BaseModel):
	name: str


class TaskCreate(BaseModel):
	name: str


class TaskRead(BaseModel):
	id: uuid.UUID
	matter_id: uuid.UUID
	name: str
	state: TaskState
	completed_at: Optional[datetime]
	created_at: datetime


class DependencyRead(BaseModel):
	id: uuid.UUID
	kind: DependencyKind
	depends_on_task_id: Optional[uuid.UUID] = None
	base_task_id: Optional[uuid.UUID] = None
	wait_seconds: Optional[int] = None


class TaskWithDeps(TaskRead):
	dependencies: List[DependencyRead]
	blockers: List[str] = Field(default_factory=list)


class MatterRead(BaseModel):
	id: uuid.UUID
	name: str
	created_at: datetime
	tasks: List[TaskWithDeps]


class MatterListItem(BaseModel):
	id: uuid.UUID
	name: str
	pending: int
	complete: int
	failed: int
	created_at: datetime


class TaskDependencyCreate(BaseModel):
	kind: Literal["task"]
	depends_on_task_id: uuid.UUID


class TimeDependencyCreate(BaseModel):
	kind: Literal["time"]
	base_task_id: uuid.UUID
	wait_seconds: int


DependencyCreate = TaskDependencyCreate | TimeDependencyCreate


class TriggerSuccess(BaseModel):
	message: str
	task: TaskRead


class TriggerFailure(BaseModel):
	message: str
	reasons: List[str]


class GraphNode(BaseModel):
	id: uuid.UUID
	name: str
	state: TaskState


class GraphEdge(BaseModel):
	from_: uuid.UUID = Field(alias="from")
	to: uuid.UUID


class GraphResponse(BaseModel):
	nodes: List[GraphNode]
	edges: List[GraphEdge]
	topoOrder: List[uuid.UUID]


class EventRead(BaseModel):
	id: uuid.UUID
	matter_id: uuid.UUID
	task_id: uuid.UUID | None
	kind: str
	message: str
	ts: datetime


