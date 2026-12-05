"""Engine and session. Tests swap the engine for an in-memory one."""
from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from settings import settings

from . import models  # noqa: F401  (register tables)

_engine = None


def make_engine(url: str):
    if url == "sqlite://":
        return create_engine(url, connect_args={"check_same_thread": False}, poolclass=StaticPool)
    return create_engine(url, connect_args={"check_same_thread": False} if url.startswith("sqlite") else {})


def get_engine():
    global _engine
    if _engine is None:
        _engine = make_engine(settings.database_url)
    return _engine


def set_engine(engine) -> None:
    global _engine
    _engine = engine


def create_all() -> None:
    SQLModel.metadata.create_all(get_engine())


def drop_all() -> None:
    SQLModel.metadata.drop_all(get_engine())


def get_session() -> Iterator[Session]:
    with Session(get_engine()) as session:
        yield session
