"""Write the mock's OpenAPI spec to openapi.yaml. Run: python export_openapi.py"""
from pathlib import Path

import yaml

from mock_cih.app import app

out = Path(__file__).with_name("openapi.yaml")
out.write_text(yaml.safe_dump(app.openapi(), sort_keys=False, allow_unicode=True), encoding="utf-8")
print(f"wrote {out}")
