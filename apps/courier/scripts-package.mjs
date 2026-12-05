// Package out/ for hosts that reserve "_"-prefixed paths: rename every "_" path segment ("_next" -> "x_next")
// and rewrite the references in HTML/JS/CSS. Output: out-hosted/
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const SRC = join(process.cwd(), "out");
const DST = join(process.cwd(), "out-hosted");
rmSync(DST, { recursive: true, force: true });

const files = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
walk(SRC);

const renameSeg = (rel) => rel.split("/").map((s) => (s.startsWith("_") ? `x${s}` : s)).join("/");
const segs = new Set();
for (const f of files) for (const s of relative(SRC, f).split(sep)) if (s.startsWith("_")) segs.add(s.replace(/\.[^.]+$/, "").replace(/-[0-9a-f]{8,}$/, ""));

const rewrite = (text) => {
  let t = text;
  for (const s of [...segs].sort((a, b) => b.length - a.length)) {
    // only rewrite path-like occurrences: preceded by "/", "./", quote or start, and followed by "/", "-" or "."
    t = t.replace(new RegExp(`(^|[/"'\\s(])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[/.\\-])`, "g"), `$1x${s}`);
  }
  return t;
};

const out = [];
for (const f of files) {
  const rel = relative(SRC, f).split(sep).join("/");
  if (rel.endsWith(".txt")) continue; // RSC payloads are not used by the single-page demo
  const target = join(DST, renameSeg(rel));
  mkdirSync(dirname(target), { recursive: true });
  if (/\.(html|js|css)$/.test(rel)) writeFileSync(target, rewrite(readFileSync(f, "utf8")));
  else cpSync(f, target);
  out.push(renameSeg(rel));
}
writeFileSync(join(process.cwd(), "out-hosted.json"), JSON.stringify(out, null, 2));
console.log(`packaged ${out.length} files; renamed segments: ${[...segs].join(", ")}`);
