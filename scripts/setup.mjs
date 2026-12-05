#!/usr/bin/env node
// One-time setup: Python virtualenv + API dependencies, then npm workspaces.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

import { API_DIR, ROOT, venvPython } from "./py.mjs";

const run = (cmd, args, cwd, shell = false) => {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  const r = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: shell && process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

const systemPython = process.platform === "win32" ? "python" : "python3";
if (!existsSync(venvPython())) run(systemPython, ["-m", "venv", ".venv"], API_DIR);
run(venvPython(), ["-m", "pip", "install", "--upgrade", "pip"], API_DIR);
run(venvPython(), ["-m", "pip", "install", "-r", "requirements-dev.txt"], API_DIR);
run("npm", ["install"], ROOT, true);
console.log("\nSetup complete. Start everything with: npm run dev");
