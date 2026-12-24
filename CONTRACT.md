# Integration contract — Romantic Christmas Wonderland card

Single-file output `index.html` is produced by `python3 build.py`, which merges:

- `parts/core.html` (owned by lead — DO NOT EDIT). Read it first: tokens, layers, `App` bus, music.
- `parts/scene.html | scene.css | scene.js`   → injected inside `<div id="scene">` (z-index 1)
- `parts/letter.html | letter.css | letter.js` → injected inside `<main id="stages">` (z-index 10)
- `parts/gift.html | gift.css | gift.js`       → injected inside `<main id="stages">` after letter
- Each `*.js` is wrapped in its own IIFE `;(() => { ... })();` and runs BEFORE `App._boot()`.
  Register with `App.register('name', { init(){...} })` and do DOM work inside `init`.
- CSS from all parts is concatenated into one `<style>`. **Prefix every selector** with your
  namespace (`.sc-` / `#sc-` for scene, `.lt-` for letter, `.gf-` for gift) — no bare element
  selectors, no global resets. Keyframe names also prefixed.

## Design tokens (CSS vars on :root, in core)
`--night #0c1a1f, --night-2, --wine #7a1f2e, --wine-deep, --wine-light, --pine #1e4034,
--pine-deep, --pine-light, --champagne #e6cc94, --gold #d4a95a, --gold-deep, --snow #f8f4ee,
--cream #f5ead3, --cream-2, --ink #3b1f22, --font-hand (Dancing Script), --font-body (Lora),
--ease-out, --ease-soft, --vh (100dvh fallback 100vh), --safe-top, --safe-bottom`.
Fonts support Vietnamese. Use `var(--vh)` instead of `100vh`. No new web fonts, no external libs.

Art direction: Romantic Christmas Wonderland — deep night teal sky, wine red, pine green,
champagne gold, snow white. Warm golden glow, soft realistic shadows. Restraint: no neon, no
rainbow gradients, minimal emoji (only those in the given copy). Must look hand-crafted/premium
(Awwwards-quality), not like a basic HTML card template. Inline SVG + CSS for illustration.

## Stage machine
`document.body.dataset.stage` and `App.stage` ∈
`intro → opening → letter → gift → finale`, set via `App.go(name)`; listen via `App.on('stage', s => …)`.
`body:not([data-stage="intro"]) #veil` fades in a blur/darken veil over the scene (core handles it).

| Stage   | Owner  | What happens |
|---------|--------|--------------|
| intro   | letter (envelope) + scene | Scene fully visible; envelope floats in center with invitation text |
| opening | letter | Seal splits, 3D flap opens, gold particles, card slides out (≈2.5–3.5s total) |
| letter  | letter | Letter card shown, typewriter text; when finished emits `letter:done` |
| gift    | gift   | (gift agent calls App.go('gift') when teaser tapped) letter hides, gift opens, hearts form big heart, messages |
| finale  | gift   | Replay button visible |

## Events (App.emit / App.on)
- `envelope:open` — emitted by letter.js synchronously inside the envelope tap handler (core uses it to start music).
- `letter:done` — emitted by letter.js once the whole letter + signature is visible (also after "skip").
- `reset` — emitted by gift.js when replay tapped, immediately followed by `App.go('intro')`.
  EVERY module must restore its initial state on `reset` (clear timers, classes, text).
- `stage` — core emits on every `App.go`.

## Shared FX API — implemented by scene.js on the `#fx` canvas (z-index 20, above stages)
```js
App.fx = {
  burst(x, y, opts) // x,y viewport px. opts: { kinds:['heart','spark','star','snow'], count=18,
                    //   power=1 (speed multiplier), spread=Math.PI*2, angle=-Math.PI/2 (direction), life=1 (multiplier),
                    //   size=1 (multiplier), gravity=0.4 (px/frame^2-ish; negative floats up) }
  clear()           // remove all particles
}
```
Particles: hearts (wine/rose/champagne tones), sparks (gold glowing dots w/ additive blend), stars
(4-point champagne twinkles), snowflakes (white). Pool-based, capped (~350), DPR-capped at 2,
rAF loop sleeps when no particles. Letter/gift call it defensively: `App.fx && App.fx.burst(...)`.

## Global tap
scene.js listens `pointerdown` on `window`: if `e.target.closest('button, a, [data-interactive]')`
→ ignore; else spawn a small burst (hearts + sparks) at the pointer. So **mark every tappable
element in your part with `data-interactive`** (or use `<button>`).

## Pointer events
`#stages` has `pointer-events:none`. Your stage elements that need input set `pointer-events:auto`
— but only while visible (use stage-scoped selectors, e.g. `body[data-stage="letter"] .lt-card{pointer-events:auto}`).
The scene (tree tap) receives taps wherever no stage element is on top.

## Layout zones (portrait phone first, e.g. 390×844, 375×667, 430×932; also desktop 1440×900)
- Top-right corner 70×70 (+safe-top) reserved for the music button (z 30).
- Intro: envelope centered horizontally, vertical center ≈ 40% of viewport; invitation text below it.
- Letter stage: letter card centered, occupying top portion; **bottom band of 150px (+safe-bottom)
  is reserved** for the gift teaser that appears after `letter:done`. Card max-height:
  `calc(var(--vh) - 150px - var(--safe-bottom) - 40px - var(--safe-top))`, scrolls internally if needed.
- Gift teaser: centered in that bottom band.
- No horizontal overflow anywhere; everything must fit 320px wide.

## Quality rules
- Animate only transform/opacity (and filter sparingly). Use `will-change` only on actively animating items.
- Respect `App.reduced` (prefers-reduced-motion): shorten/skip choreography but keep the story.
- All text visible must be Vietnamese exactly as specified; don't rewrite copy.
- Run `node --check parts/<name>.js` and `python3 build.py` before finishing. Don't use the
  Playwright browser (lead does integration testing) and don't edit other agents' files.
