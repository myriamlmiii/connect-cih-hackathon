#!/usr/bin/env node
// Run the API's virtualenv Python with any arguments, from services/api. Works on Windows, macOS and Linux.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const API_DIR = join(ROOT, "services", "api");
export const venvPython = () => {
  const win = join(API_DIR, ".venv", "Scripts", "python.exe");
  const nix = join(API_DIR, ".venv", "bin", "python");
  return process.platform === "win32" ? win : nix;
};

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("py.mjs")) {
  const py = venvPython();
  if (!existsSync(py)) {
    console.error("Python virtualenv not found. Run: npm run setup");
    process.exit(1);
  }
  const r = spawnSync(py, process.argv.slice(2), { cwd: API_DIR, stdio: "inherit" });
  process.exit(r.status ?? 1);
}
