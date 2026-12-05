"""Khlass API entry point.  Run: uvicorn main:app --port 8000  (from services/api)"""
from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import date

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlmodel import Session

from api.routes import router
from domain.rules import load_rules
from integration.mock_cih import build_client, reset_inprocess_mock
from settings import Settings, settings
from store.db import create_all, get_engine
from usecases import demo
from usecases.common import Ctx, KhlassError


def create_app(cfg: Settings = settings) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        cih, http = build_client(cfg.cih_mode, cfg.cih_base_url, cfg.cih_api_key)
        app.state.cih = cih
        app.state.settings = cfg
        app.state.rules = load_rules()

        def reset_bank() -> None:
            # The mock keeps its state in memory: reset it together with the Khlass database.
            try:
                reset_inprocess_mock(http)
            except Exception:  # real CIH sandbox has no reset endpoint
                pass

        app.state.reset_bank = reset_bank
        create_all()
        # Deterministic demo: every start is the scripted Monday morning (the in-memory mock bank restarts empty).
        with Session(get_engine()) as session:
            demo.reset(Ctx(session=session, cih=cih, rules=app.state.rules), date.fromisoformat(cfg.demo_start_date), reset_bank)
        yield
        http.close()

    app = FastAPI(title="Khlass API", version="0.1.0", lifespan=lifespan,
                  description="Khlass backend: platform webhook, Khlass Daba payouts, Smart Split, declaration, 80k Guard.")
    app.add_middleware(CORSMiddleware, allow_origins=cfg.cors_list, allow_credentials=False,
                       allow_methods=["*"], allow_headers=["*"])

    @app.exception_handler(KhlassError)
    async def khlass_error(_: Request, exc: KhlassError):
        return JSONResponse(status_code=exc.status, content={"code": exc.code, "message": exc.message})

    app.include_router(router)
    return app


app = create_app()
