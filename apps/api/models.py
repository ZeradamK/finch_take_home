from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlmodel import SQLModel, Field, UniqueConstraint


class TaskState(str, enum.Enum):
	pending = "pending"
	complete = "complete"
	failed = "failed"


class Matter(SQLModel, table=True):
	id: Optional[uuid.UUID] = Field(default=None, primary_key=True)
	name: str
	created_at: Optional[datetime] = Field(default=None)

	def model_post_init(self, __context) -> None:  # type: ignore[override]
		if self.id is None:
			self.id = uuid.uuid4()
		if self.created_at is None:
			self.created_at = datetime.now(timezone.utc)


class Task(SQLModel, table=True):
	id: Optional[uuid.UUID] = Field(default=None, primary_key=True)
	matter_id: uuid.UUID = Field(foreign_key="matter.id")
	name: str
	state: TaskState = Field(default=TaskState.pending)
	completed_at: datetime | None = None
	created_at: Optional[datetime] = Field(default=None)

	def model_post_init(self, __context) -> None:  # type: ignore[override]
		if self.id is None:
			self.id = uuid.uuid4()
		if self.created_at is None:
			self.created_at = datetime.now(timezone.utc)

	__table_args__ = (
		UniqueConstraint("matter_id", "name", name="uq_task_matter_name"),
	)


class DependencyKind(str, enum.Enum):
	task = "task"
	time = "time"


class Dependency(SQLModel, table=True):
	id: Optional[uuid.UUID] = Field(default=None, primary_key=True)
	task_id: uuid.UUID = Field(foreign_key="task.id")  # The dependent task
	kind: DependencyKind
	depends_on_task_id: uuid.UUID | None = Field(default=None, foreign_key="task.id")
	base_task_id: uuid.UUID | None = Field(default=None, foreign_key="task.id")
	wait_seconds: int | None = None

	def model_post_init(self, __context) -> None:  # type: ignore[override]
		if self.id is None:
			self.id = uuid.uuid4()


class EventKind(str, enum.Enum):
	matter_created = "matter_created"
	task_created = "task_created"
	dependency_added = "dependency_added"
	task_completed = "task_completed"
	trigger_blocked = "trigger_blocked"


class Event(SQLModel, table=True):
	id: Optional[uuid.UUID] = Field(default=None, primary_key=True)
	matter_id: uuid.UUID = Field(foreign_key="matter.id")
	task_id: Optional[uuid.UUID] = Field(default=None, foreign_key="task.id")
	kind: EventKind
	message: str
	ts: Optional[datetime] = Field(default=None)

	def model_post_init(self, __context) -> None:  # type: ignore[override]
		if self.id is None:
			self.id = uuid.uuid4()
		if self.ts is None:
			self.ts = datetime.now(timezone.utc)


class ErrorLog(SQLModel, table=True):
	id: Optional[uuid.UUID] = Field(default=None, primary_key=True)
	ts: Optional[datetime] = Field(default=None)
	level: str
	message: str
	path: Optional[str] = None
	method: Optional[str] = None
	stack: Optional[str] = None
	context: Optional[str] = None

	def model_post_init(self, __context) -> None:  # type: ignore[override]
		if self.id is None:
			self.id = uuid.uuid4()
		if self.ts is None:
			self.ts = datetime.now(timezone.utc)


