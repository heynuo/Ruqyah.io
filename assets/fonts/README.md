# Self-hosted fonts

## `material-symbols-outlined.woff2`

Icon font used by `css/shared-layout.css` for the header, footer, and page icons.

- **Family:** Material Symbols Outlined
- **Source:** Google Fonts (`fonts.gstatic.com`), v385
- **Axes:** `opsz 20`, `wght 300`, `FILL 0..1`, `GRAD 0`
- **License:** Apache License 2.0 — see `LICENSE-MaterialSymbols.txt`

To refresh it, request the CSS from Google Fonts with a modern browser User-Agent:

```text
https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20,300,0..1,0&display=block
```

Download the `.woff2` URL from that response over this file. The font is
pre-cached by `sw.js`, so the interface keeps its icons offline and never
falls back to rendering ligature names such as `history_edu` as text.

## `material-symbols-outlined-subset.woff2`

The page loads this subset instead of the full font. It keeps only the icons
referenced by the HTML, JS, and CSS sources, which cuts the download from
~516 KiB to ~15 KiB. Regenerate it after adding a new icon:

```bash
python -m pip install fonttools brotli
python tools/subset-icons.py
```

The subset keeps the font's required `rlig`/`rclt` ligature lookups, so the
existing `<span class="material-symbols-outlined">name</span>` markup keeps
working unchanged. `css/shared-layout.css` and the page preload hints point at
the subset file.

## Text families (Inter, JetBrains Mono, Amiri)

These files back the `@font-face` rules at the end of `css/shared-layout.css`.
They were requested from the Google Fonts CSS API with a modern browser
User-Agent and reduced to the subsets the site actually uses, so the pages no
longer make a third-party font request.

| Files | Family | Style / weights | Subsets | License |
| --- | --- | --- | --- | --- |
| `inter-normal-400-800-*.woff2` | Inter | normal, variable 400–800 | `latin`, `latin-ext` | SIL OFL 1.1 — `LICENSE-Inter.txt` |
| `jetbrains-mono-normal-400-800-*.woff2` | JetBrains Mono | normal, variable 400–800 | `latin`, `latin-ext` | SIL OFL 1.1 — `LICENSE-JetBrainsMono.txt` |
| `amiri-normal-400-*.woff2` | Amiri | normal, 400 | `arabic`, `latin`, `latin-ext` | SIL OFL 1.1 — `LICENSE-Amiri.txt` |
| `amiri-normal-700-*.woff2` | Amiri | normal, 700 | `arabic`, `latin`, `latin-ext` | SIL OFL 1.1 — `LICENSE-Amiri.txt` |
| `amiri-italic-400-*.woff2` | Amiri | italic, 400 | `arabic`, `latin`, `latin-ext` | SIL OFL 1.1 — `LICENSE-Amiri.txt` |

To add a weight or subset, request the family from
`https://fonts.googleapis.com/css2?family=...&display=swap`, download the
`woff2` URL for the matching `unicode-range`, name it with the same
`family-style-weight-subset.woff2` pattern, and add both the `@font-face` block
and the `unicode-range` value. Then rerun `npm run build:assets` and
`tools/stamp-build.ps1`.

Only `inter-normal-400-800-latin.woff2` is pre-cached by `sw.js`; the other
faces load on demand so a first visit does not download every weight just to
fill the cache.

