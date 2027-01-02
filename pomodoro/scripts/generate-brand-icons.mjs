#!/usr/bin/env node
/**
 * Generate SOS brand SVG + raster icons from a single-color master PNG.
 *
 * Usage:
 *   node pomodoro/scripts/generate-brand-icons.mjs [master.png]
 *
 * Default master: sos-brand/sos-raven-real.png
 * Requires: potrace, playwright, Chrome/Chromium, Python Pillow.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");
const ICONS = path.join(ROOT, "pomodoro", "icons");
const WORK = fs.mkdtempSync(path.join("/tmp", "sos-brand-"));

const INDIGO = "#1F1D4F";
const CREAM = "#F5F3EE";

const MASTER = path.resolve(
  process.argv[2] || path.join(ROOT, "sos-brand", "sos-raven-real.png")
);

function run(cmd, args, opts = {}) {
  const result = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  if (result.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} failed\n${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

function which(bin) {
  const r = spawnSync("which", [bin], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "";
}

if (!fs.existsSync(MASTER)) throw new Error(`Master PNG not found: ${MASTER}`);
if (!which("potrace")) throw new Error("potrace is required");

const TRACE_PY = path.join(WORK, "trace.py");
fs.writeFileSync(
  TRACE_PY,
  `from PIL import Image, ImageDraw, ImageFilter
from collections import deque
import re, subprocess, sys

master, work = sys.argv[1], sys.argv[2]
im = Image.open(master).convert("RGB")
w, h = im.size
pix = im.load()

def is_light(r, g, b):
    # Raven figure (+ outer white frame). Eye/brow holes stay indigo.
    return (r + g + b) >= 540 and min(r, g, b) >= 160

light = Image.new("L", (w, h), 0)
lp = light.load()
for y in range(h):
    for x in range(w):
        if is_light(*pix[x, y]):
            lp[x, y] = 255

# Drop the outer white margin: flood from image borders through light pixels.
border = Image.new("L", (w, h), 0)
bp = border.load()
q = deque()
for x in range(w):
    q.append((x, 0)); q.append((x, h - 1))
for y in range(h):
    q.append((0, y)); q.append((w - 1, y))
seen = set()
dirs = [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]
while q:
    x, y = q.popleft()
    if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
        continue
    seen.add((x, y))
    if lp[x, y] < 128:
        continue
    bp[x, y] = 255
    for dx, dy in dirs:
        q.append((x + dx, y + dy))

clean = Image.new("L", (w, h), 0)
cp = clean.load()
fig = 0
for y in range(h):
    for x in range(w):
        if lp[x, y] >= 128 and bp[x, y] < 128:
            cp[x, y] = 255
            fig += 1
clean = clean.filter(ImageFilter.MedianFilter(3))
print(f"figure_px={fig} bbox={clean.getbbox()}")
if fig < 5000:
    raise RuntimeError("figure mask too small — check master contrast")

def write_svg(mask_img, out_svg, turd=40, opt=0.35):
    pbm = out_svg.replace(".svg", ".pbm")
    figure_px = sum(1 for p in mask_img.getdata() if p > 128)
    print(f"{out_svg}: figure_px={figure_px} bbox={mask_img.getbbox()}")
    if figure_px < 200:
        raise RuntimeError(f"mask too empty for {out_svg}")
    mask_img.point(lambda p: 0 if p > 128 else 255, mode="1").save(pbm)
    subprocess.check_call([
        "potrace", pbm, "-s", "-o", out_svg + ".raw",
        "--flat", "--opttolerance", str(opt), "--alphamax", "1.0",
        "--turdsize", str(turd), "--unit", "10",
    ])
    raw = open(out_svg + ".raw").read()
    matches = re.findall(r'\\sd="([^"]+)"', raw)
    if not matches:
        raise RuntimeError(f"potrace produced no path for {out_svg}: {raw[:200]}")
    d = matches[0]
    print(f"{out_svg}: moves={len(re.findall(r'M', d))} d={len(d)}")
    open(out_svg, "w").write(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="StudyOnSteroids">\\n'
        f'  <path fill="currentColor" fill-rule="evenodd" transform="translate(0 1024) scale(0.1 -0.1)" d="{d}"/>\\n'
        "</svg>\\n"
    )

write_svg(clean, f"{work}/logo.svg", turd=35, opt=0.35)

# Thickened mark for mid sizes; re-punch indigo eye/brow holes.
simple = clean.copy()
for _ in range(3):
    simple = simple.filter(ImageFilter.MaxFilter(3))
sp = simple.load()
for y in range(h):
    for x in range(w):
        if sp[x, y] < 128:
            continue
        r, g, b = pix[x, y]
        if r <= 80 and g <= 80 and b <= 140:
            sp[x, y] = 0
write_svg(simple, f"{work}/logo-simple.svg", turd=70, opt=0.45)

# Crow-only for 16/32: drop hanging keys under the ring.
crow = clean.copy()
bbox = clean.getbbox()
cut = int(bbox[1] + (bbox[3] - bbox[1]) * 0.78)
ImageDraw.Draw(crow).rectangle((0, cut, w, h), fill=0)
for _ in range(2):
    crow = crow.filter(ImageFilter.MaxFilter(3))
cp2 = crow.load()
for y in range(h):
    for x in range(w):
        if cp2[x, y] < 128:
            continue
        r, g, b = pix[x, y]
        if r <= 80 and g <= 80 and b <= 140:
            cp2[x, y] = 0
write_svg(crow, f"{work}/logo-crow.svg", turd=60, opt=0.45)
`
);

console.log("Tracing", MASTER);
run("python3", [TRACE_PY, MASTER, WORK]);

const logoSvg = fs.readFileSync(path.join(WORK, "logo.svg"), "utf8");
const simpleSvg = fs.readFileSync(path.join(WORK, "logo-simple.svg"), "utf8");
const crowSvg = fs.readFileSync(path.join(WORK, "logo-crow.svg"), "utf8");

fs.mkdirSync(ICONS, { recursive: true });
fs.writeFileSync(path.join(ICONS, "logo.svg"), logoSvg);
fs.writeFileSync(path.join(ICONS, "favicon.svg"), logoSvg);
fs.writeFileSync(path.join(ICONS, "logo-simple.svg"), simpleSvg);
fs.writeFileSync(path.join(ICONS, "icon.svg"), logoSvg);

function frame(svg, size, pad = 0.12, radiusRatio = 0.22) {
  const r = Math.round(size * radiusRatio);
  const inner = Math.max(1, Math.round(size * (1 - 2 * pad)));
  return `<div style="width:${size}px;height:${size}px;background:${INDIGO};border-radius:${r}px;display:flex;align-items:center;justify-content:center;color:${CREAM};overflow:hidden">${svg.replace(
    "<svg ",
    `<svg width="${inner}" height="${inner}" style="display:block" `
  )}</div>`;
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

async function rasterMaster(svg, outPng, cssSize = 1024, opts = {}) {
  const page = await browser.newPage({
    viewport: { width: cssSize, height: cssSize },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;width:${cssSize}px;height:${cssSize}px;overflow:hidden;background:${INDIGO}}</style></head>
    <body>${frame(svg, cssSize, opts.pad ?? 0.1, opts.radiusRatio ?? 0.22)}</body></html>`
  );
  await page.waitForTimeout(80);
  await page.screenshot({ path: outPng, timeout: 10000 });
  await page.close();
}

function downscale(src, dest, size) {
  run("python3", [
    "-c",
    `from PIL import Image
im=Image.open(${JSON.stringify(src)}).convert("RGBA").resize((${size},${size}), Image.Resampling.LANCZOS)
im.save(${JSON.stringify(dest)})
print(${JSON.stringify(dest)}, im.size)`,
  ]);
}

{
  const page = await browser.newPage({ viewport: { width: 520, height: 130 }, deviceScaleFactor: 3 });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#333;display:flex;gap:14px;padding:14px;align-items:flex-end;color:#fff;font:11px sans-serif">
    <div>${frame(logoSvg, 16)}<div style="text-align:center">full16</div></div>
    <div>${frame(simpleSvg, 16)}<div style="text-align:center">simple16</div></div>
    <div>${frame(crowSvg, 16)}<div style="text-align:center">crow16</div></div>
    <div>${frame(logoSvg, 32)}<div style="text-align:center">full32</div></div>
    <div>${frame(simpleSvg, 32)}<div style="text-align:center">simple32</div></div>
    <div>${frame(crowSvg, 32)}<div style="text-align:center">crow32</div></div>
  </body></html>`);
  await page.screenshot({ path: path.join(WORK, "compare-small.png") });
  fs.copyFileSync(path.join(WORK, "compare-small.png"), "/tmp/sos-logo-compare-small.png");
  await page.close();
}

const fullMaster = path.join(WORK, "full-1024.png");
const simpleMaster = path.join(WORK, "simple-1024.png");
const maskMaster = path.join(WORK, "maskable-1024.png");
const crowMaster = path.join(WORK, "crow-1024.png");
await rasterMaster(logoSvg, fullMaster, 1024, { pad: 0.1, radiusRatio: 0.22 });
await rasterMaster(simpleSvg, simpleMaster, 1024, { pad: 0.1, radiusRatio: 0.22 });
await rasterMaster(crowSvg, crowMaster, 1024, { pad: 0.08, radiusRatio: 0.22 });
await rasterMaster(logoSvg, maskMaster, 1024, { pad: 0.18, radiusRatio: 0 });

// Tiny favicons: crow silhouette (keys often mush at 16/32).
downscale(crowMaster, path.join(ICONS, "favicon-16.png"), 16);
downscale(crowMaster, path.join(ICONS, "favicon-32.png"), 32);
downscale(simpleMaster, path.join(ICONS, "favicon-48.png"), 48);
downscale(fullMaster, path.join(ICONS, "apple-touch-icon.png"), 180);
downscale(fullMaster, path.join(ICONS, "icon-192.png"), 192);
downscale(fullMaster, path.join(ICONS, "icon-512.png"), 512);
downscale(maskMaster, path.join(ICONS, "icon-512-maskable.png"), 512);
downscale(fullMaster, path.join(ICONS, "brand-crow.png"), 128);
downscale(fullMaster, path.join(ICONS, "brand-crow-512.png"), 512);

{
  const page = await browser.newPage({ viewport: { width: 720, height: 360 }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#111;display:flex;gap:20px;padding:20px">
    <div style="width:320px;height:320px;border-radius:40px;background:${INDIGO};color:${CREAM};display:grid;place-items:center">${logoSvg.replace("<svg ", '<svg width="280" height="280" ')}</div>
    <div style="width:320px;height:320px;border-radius:40px;background:#eef1f6;color:${INDIGO};display:grid;place-items:center">${logoSvg.replace("<svg ", '<svg width="280" height="280" ')}</div>
  </body></html>`);
  await page.screenshot({ path: "/tmp/sos-logo-preview-themes.png" });
  await page.close();
}

await browser.close();

const icoPy = path.join(WORK, "ico.py");
fs.writeFileSync(
  icoPy,
  `from PIL import Image
import io, struct
from pathlib import Path
icons = Path(${JSON.stringify(ICONS)})
paths = [icons/"favicon-16.png", icons/"favicon-32.png", icons/"favicon-48.png"]
images = [Image.open(p).convert("RGBA") for p in paths]
parts = []
for im in images:
    buf = io.BytesIO(); im.save(buf, format="PNG"); parts.append(buf.getvalue())
count = len(parts); offset = 6 + 16 * count
header = struct.pack("<HHH", 0, 1, count)
entries = b""; data = b""
for im, blob in zip(images, parts):
    w = 0 if im.width >= 256 else im.width
    h = 0 if im.height >= 256 else im.height
    entries += struct.pack("<BBBBHHII", w, h, 0, 0, 1, 32, len(blob), offset)
    offset += len(blob); data += blob
(icons/"favicon.ico").write_bytes(header + entries + data)
print("ico ok", [im.size for im in images])
`
);
run("python3", [icoPy]);

console.log("Brand icons written to", ICONS);
console.log("Compare strip: /tmp/sos-logo-compare-small.png");
console.log("Theme preview: /tmp/sos-logo-preview-themes.png");
