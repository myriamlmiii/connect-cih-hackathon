// After `next build` (static export): make font URLs inside CSS relative to the CSS file, so the page works under any prefix.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "out", "_next", "static", "css");
for (const f of readdirSync(dir).filter((n) => n.endsWith(".css"))) {
  const p = join(dir, f);
  const css = readFileSync(p, "utf8").replace(/url\((["']?)(?:\.\/)?_next\/static\/media\//g, "url($1../media/");
  writeFileSync(p, css);
}
console.log("postbuild: CSS asset URLs made relative");
