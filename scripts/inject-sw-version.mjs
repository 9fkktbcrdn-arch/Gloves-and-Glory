import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const buildIdPath = path.join(root, ".next", "BUILD_ID");
const templatePath = path.join(__dirname, "sw.template.js");
const outPath = path.join(root, "public", "sw.js");

let buildId = "dev";
try {
  if (fs.existsSync(buildIdPath)) {
    const raw = fs.readFileSync(buildIdPath, "utf8").trim();
    if (raw) buildId = raw;
  }
} catch {
  /* keep dev */
}

const tpl = fs.readFileSync(templatePath, "utf8");
const out = tpl.replaceAll("__BUILD_ID__", buildId);
fs.writeFileSync(outPath, out);
console.log("[sw] wrote", outPath, "cache", `gg-assets-${buildId}`);
