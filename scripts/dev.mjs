#!/usr/bin/env node
// Start the Khlass API (:8000) and the courier app (:3000). Ctrl+C stops both.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { API_DIR, ROOT, venvPython } from "./py.mjs";

if (!existsSync(venvPython())) {
  console.error("Run `npm run setup` first.");
  process.exit(1);
}
const procs = [];
const start = (name, cmd, args, cwd, color, shell = false) => {
  const p = spawn(cmd, args, { cwd, shell: shell && process.platform === "win32", env: process.env });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  p.stdout.on("data", (d) => process.stdout.write(d.toString().split("\n").filter(Boolean).map((l) => tag + l).join("\n") + "\n"));
  p.stderr.on("data", (d) => process.stderr.write(d.toString().split("\n").filter(Boolean).map((l) => tag + l).join("\n") + "\n"));
  p.on("exit", (code) => { console.log(`${tag}exited (${code})`); shutdown(); });
  procs.push(p);
};
let stopping = false;
const shutdown = () => {
  if (stopping) return;
  stopping = true;
  for (const p of procs) p.kill();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start("api", venvPython(), ["-m", "uvicorn", "main:app", "--port", "8000"], API_DIR, "36");
start("courier", "npm", ["run", "dev"], join(ROOT, "apps", "courier"), "33", true);
if (existsSync(join(ROOT, "apps", "console", "package.json"))) {
  start("console", "npm", ["run", "dev"], join(ROOT, "apps", "console"), "35", true);
}
console.log("\nCourier app:  http://localhost:3000/?presenter=1\nAPI docs:     http://localhost:8000/docs\n");
