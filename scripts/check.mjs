#!/usr/bin/env node
// Done-gate: backend tests + front-end typecheck. Exit 2 on failure (blocks the Claude Code Stop hook).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { API_DIR, ROOT, venvPython } from "./py.mjs";

const steps = [];
if (existsSync(venvPython())) steps.push(["pytest", venvPython(), ["-m", "pytest", "-q"], API_DIR]);
else steps.push(["pytest (skipped: run npm run setup)", null, [], API_DIR]);
for (const app of ["courier", "console"]) {
  const dir = join(ROOT, "apps", app);
  if (existsSync(join(dir, "package.json"))) steps.push([`typecheck ${app}`, "npx", ["tsc", "--noEmit"], dir]);
}
let failed = false;
for (const [name, cmd, args, cwd] of steps) {
  if (!cmd) { console.error(`! ${name}`); failed = true; continue; }
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", shell: cmd === "npx" && process.platform === "win32" });
  const ok = r.status === 0;
  console.log(`${ok ? "✓" : "✗"} ${name}`);
  if (!ok) { failed = true; process.stderr.write((r.stdout || "") + (r.stderr || "")); }
}
process.exit(failed ? 2 : 0);
