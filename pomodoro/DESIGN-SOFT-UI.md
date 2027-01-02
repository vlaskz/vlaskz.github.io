# Soft UI (Neumorphism) — design note

## References (what we take)
1. **Alexander Plyuto Soft UI banking (Dribbble, 2019)** — shared surface + extruded CTAs; we keep one-family backgrounds.
2. **neumorphism.io** — dual-shadow recipe; we bias Soft UI to *soft dark* outset only (no bright white top-left triangles).
3. **CSS-Tricks Soft UI primer** — inset for pressed; used on chips/presets/`aria-pressed`.
4. **Malewicz / Axess Lab Soft UI critiques** — shadows ≠ contrast; we gate accents with WCAG AA text-on-button checks.
5. **Music player Soft UI shots (Behance/Dribbble)** — large hero media + tiny transport; mirrors study-first stage (note big, timer foot).
6. **Smart-home Soft UI dashboards** — sparse icon rails; informed SVG tabbar icons (stroke 1.75, optical 22px).
7. **Timer Soft UI concepts** — ambient progress washes; phase glow stays low-sat radial, respects `prefers-reduced-motion`.
8. **Apple HIG color & typography** — letter-spacing on display subjects; secondary meta quieter.
9. **Material 3 tonal surfaces (inverse lesson)** — avoid stacked bordered cards; Soft UI uses depth not chrome boxes.
10. **IBM Carbon contrast guidance** — interactive focus ring ≥ 3:1; `--focus-ring` tracks user accent.

## Principles we ship
1. **Monochrome surface** — page background and raised cards share one hue/lightness family (classic Soft UI gray-lavender for light; deep slate for dark).
2. **Extruded / inset** — idle controls use dual outset shadows; pressed/active use inset shadows.
3. **Soft radii** — large corner radii (16–28px); no hairline Material cards.
4. **Low-contrast separation** — depth from shadows, not borders; borders only where needed for AA affordance.
5. **Accessibility overrides Soft UI purity** — body text ≥ 4.5:1; interactive boundaries get a compliant focus ring (≥ 3:1) and labeled text; accent color is reserved for state (running, primary CTA, today), never decoration-only.
6. **Glass is optional garnish** — Soft UI leads; translucent layers are avoided on primary surfaces.

## Themes
- **Light (primary):** `#e6e9ef` base, dual soft shadows, indigo accent for CTAs only.
- **Dark (variant):** `#2b2f3a` base, softened dual shadows, same accent role.
- Page chrome stays monochrome Soft UI (no decorative purple glass washes).

## Study-first IA (not clock-first)
The hero is **what the student is studying** (subject, goal, note, materials). Time is peripheral: a Soft UI drain bar + compact ring, digits tiny until hover/tap. Agenda plans study blocks (click/drag → schedule modal); Matérias holds presets; Notes live in context and in a dedicated view.

## Overflow / fit
Shell locked to `100dvh`. Panels use internal `fit-fallback` / form scroll containment so the page itself does not scroll at the inventory viewports.
