import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const outDir = path.join(root, "public", "icons");

async function main() {
  const sharp = (await import("sharp")).default;
  fs.mkdirSync(outDir, { recursive: true });

  const bg = "#0f1113";
  const green = "#1db954";

  async function roundedIcon(size) {
    const r = Math.round(size * 0.22);
    const ballR = Math.round(size * 0.11);
    const svg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <rect width="${size}" height="${size}" rx="${r}" fill="${bg}"/>
      <circle cx="${Math.round(size * 0.7)}" cy="${Math.round(size * 0.35)}" r="${ballR}" fill="${green}"/>
      <path fill="${green}" d="M${Math.round(size * 0.19)} ${Math.round(size * 0.58)}
        c0 ${Math.round(-size * 0.18)} ${Math.round(size * 0.14)} ${Math.round(-size * 0.32)} ${Math.round(size * 0.31)} ${Math.round(-size * 0.32)}
        c${Math.round(size * 0.05)} 0 ${Math.round(size * 0.1)} ${Math.round(size * 0.012)} ${Math.round(size * 0.14)} ${Math.round(size * 0.033)}
        c${Math.round(-size * 0.035)} ${Math.round(size * 0.043)} ${Math.round(-size * 0.054)} ${Math.round(size * 0.098)} ${Math.round(-size * 0.054)} ${Math.round(size * 0.16)}
        c0 ${Math.round(size * 0.14)} ${Math.round(size * 0.11)} ${Math.round(size * 0.25)} ${Math.round(size * 0.25)} ${Math.round(size * 0.25)}
        c${Math.round(size * 0.05)} 0 ${Math.round(size * 0.1)}-${Math.round(size * 0.002)} ${Math.round(size * 0.15)}-${Math.round(size * 0.006)}
        c${Math.round(-size * 0.043)} ${Math.round(size * 0.145)}-${Math.round(size * 0.18)} ${Math.round(size * 0.25)}-${Math.round(size * 0.34)} ${Math.round(size * 0.25)}
        c${Math.round(-size * 0.2)} 0-${Math.round(size * 0.37)}-${Math.round(size * 0.16)}-${Math.round(size * 0.37)}-${Math.round(size * 0.36)}z"/>
    </svg>`,
    );
    return sharp(svg).png({ compressionLevel: 9 }).toBuffer();
  }

  for (const s of [192, 512, 180]) {
    const buf = await roundedIcon(s);
    const name = s === 180 ? "apple-touch-icon.png" : `icon-${s}.png`;
    const dest = s === 180 ? path.join(root, "public", name) : path.join(outDir, name);
    fs.writeFileSync(dest, buf);
    console.log("[icons] wrote", path.relative(root, dest));
  }
}

main().catch((e) => {
  console.warn("[icons] skipped:", e instanceof Error ? e.message : e);
  process.exit(0);
});
