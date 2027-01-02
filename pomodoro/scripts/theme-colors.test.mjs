import assert from "node:assert/strict";
import {
  THEME_PRESETS,
  contrastRatio,
  ensureAaBackground,
  meetsAa,
  normalizeThemeColors,
} from "../theme-colors.js";

assert.ok(THEME_PRESETS.length >= 5);
const indigo = normalizeThemeColors({ preset: "indigo" });
assert.equal(indigo.primary, "#4c6ef5");
const custom = normalizeThemeColors({ primary: "#112233", secondary: "#aabbcc" });
assert.equal(custom.primary, "#112233");
assert.ok(contrastRatio("#000000", "#ffffff") > 20);
const aa = ensureAaBackground("#4c6ef5");
assert.ok(meetsAa(aa.fg, aa.bg));
console.log("theme-colors ok");
