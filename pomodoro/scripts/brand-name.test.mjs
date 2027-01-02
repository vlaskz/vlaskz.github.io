/**
 * User-visible product name is StudyOnSteroids.
 * Internal identifiers, comments, paths, and storage keys may still say SOS.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setLocale, t } from "../i18n.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BRAND = "StudyOnSteroids";

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/<!--[\s\S]*?-->/g, "");
}

const USER_FACING = [
  "index.html",
  "i18n.js",
  "manifest.webmanifest",
  "ui-dialog.js",
  "export-formats.js",
  "notes-export.js",
  "icons/icon.svg",
  "icons/logo.svg",
  "icons/logo-simple.svg",
  "icons/favicon.svg",
];

const leftovers = [];
for (const rel of USER_FACING) {
  const src = stripComments(fs.readFileSync(path.join(root, rel), "utf8"));
  src.split(/\r?\n/).forEach((line, idx) => {
    if (/\bSOS\b/.test(line)) leftovers.push(`${rel}:${idx + 1}: ${line.trim()}`);
  });
}
assert.equal(leftovers.length, 0, `user-visible SOS brand remains:\n${leftovers.join("\n")}`);

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
assert.match(html, /<title>StudyOnSteroids<\/title>/);
assert.match(html, /property="og:title" content="StudyOnSteroids"/);
assert.match(html, /name="twitter:title" content="StudyOnSteroids"/);
assert.match(html, /data-i18n="app.brand">StudyOnSteroids</);
assert.match(html, /Precisa de ajuda para estudar\?\? Study on Steroids!/);
assert.equal(
  [...html.matchAll(/data-i18n="app.brand"/g)].length,
  2,
  "brand name should appear in the landing header and the app header"
);
assert.equal(html.includes("landing-eyebrow"), false, "landing must not repeat the product name");
assert.equal(html.includes('data-i18n="app.tagline"'), false, "landing header must not repeat the tagline");

const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
assert.equal(manifest.name, BRAND);
assert.equal(manifest.short_name, "Study");
assert.match(manifest.description, /^StudyOnSteroids:/);

for (const locale of ["pt-BR", "en", "es"]) {
  setLocale(locale);
  assert.equal(t("app.brand"), BRAND, `${locale} app.brand`);
  assert.equal(t("app.title"), BRAND, `${locale} app.title`);
  assert.equal(t("app.title.running", { clock: "24:13", label: "Foco" }).includes(BRAND), true);
  assert.equal(t("app.title.paused", { clock: "24:13" }).includes("24:13"), true);
  assert.equal(/\bSOS\b/.test(t("auth.welcome")), false, `${locale} auth.welcome`);
  assert.equal(t("auth.welcome").includes(BRAND), true, `${locale} auth.welcome brand`);
  assert.equal(/\bSOS\b/.test(t("notes.exportTitle")), false);
  assert.equal(/\bSOS\b/.test(t("docs.exportTitle")), false);
  assert.equal(t("landing.headline").includes("Study on Steroids"), true);
}

setLocale("pt-BR");
assert.equal(t("app.title.running", { clock: "24:13", label: "Foco" }), "24:13 · Foco — StudyOnSteroids");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert.match(sw, /CACHE_NAME = "pomodoro-[0-9a-f]+"/);

console.log("brand-name ok", { brand: BRAND, short_name: manifest.short_name });
