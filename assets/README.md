# Terminal card

The SVG files are self-contained light/dark and desktop/mobile variants.
The four animated cards contain a 32-frame ASCII manta loop. Four matching
static cards are selected by the README's `prefers-reduced-motion` sources.
This also handles browsers that do not update motion media queries inside
cached SVG images. The animated SVGs retain their own reduced-motion rule.

Regenerate with Node.js:

```sh
node scripts/generate-card.mjs
```

No packages, external image services, API keys, or scheduled workflows are needed.
The parametric manta is original code adapted from Hongjie Yao's portfolio.
