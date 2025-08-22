import os
from contextlib import contextmanager
from typing import Iterator

from sqlmodel import SQLModel, Session, create_engine


def _make_engine():
	DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./finch.db")
	connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
	return create_engine(DATABASE_URL, echo=False, connect_args=connect_args)


engine = _make_engine()


def init_db() -> None:
	SQLModel.metadata.create_all(engine)


def get_session() -> Iterator[Session]:
	with Session(engine) as session:
		yield session


