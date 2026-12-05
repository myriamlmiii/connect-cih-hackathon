"""Request-scoped dependencies: DB session + CIH client + rules -> Ctx."""
from __future__ import annotations

from collections.abc import Iterator

from fastapi import Header, Request
from sqlmodel import Session

from store.db import get_engine
from usecases.common import Ctx
from usecases.demo import check_session


def get_ctx(request: Request) -> Iterator[Ctx]:
    with Session(get_engine()) as session:
        yield Ctx(session=session, cih=request.app.state.cih, rules=request.app.state.rules)


def unlocked(courier_id: str, request: Request, x_khlass_session: str | None = Header(default=None)) -> None:
    with Session(get_engine()) as session:
        check_session(Ctx(session=session, cih=request.app.state.cih, rules=request.app.state.rules), courier_id, x_khlass_session)
