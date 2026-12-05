"""Wiring for the mock CIH implementation.

`inprocess` mode runs the standalone mock app (services/mock-cih) behind an in-memory HTTP transport:
the real HTTP adapter, the real wire format, no network and no second process. That keeps the demo
working on one laptop with Wi-Fi off.
"""
from __future__ import annotations

import httpx
from fastapi.testclient import TestClient

from .cih_http import HttpCIHClient


def inprocess_http() -> httpx.Client:
    from mock_cih.app import app as mock_app

    return TestClient(mock_app, base_url="http://mock-cih.local")


def reset_inprocess_mock(http: httpx.Client) -> None:
    http.post("/_admin/reset", headers={"X-Api-Key": "admin"})


def build_client(mode: str, base_url: str, api_key: str) -> tuple[HttpCIHClient, httpx.Client]:
    if mode == "inprocess":
        http = inprocess_http()
    elif mode == "http":
        http = httpx.Client(base_url=base_url, timeout=10.0)
    else:
        raise ValueError(f"CIH_MODE must be inprocess or http, got {mode!r}")
    return HttpCIHClient(http, api_key=api_key), http
