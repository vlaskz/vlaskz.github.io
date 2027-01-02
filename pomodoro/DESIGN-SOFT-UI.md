# Soft UI (Neumorphism) — design note

## References
- Alexander Plyuto’s Soft UI banking shots (Dribbble, 2019): extruded controls on a shared surface
- neumorphism.io / CSS-Tricks Soft UI: dual-shadow recipe (light top-left, dark bottom-right)
- Accessibility critiques (Malewicz, Axess Lab, WCAG 1.4.11): shadows alone fail non-text contrast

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
