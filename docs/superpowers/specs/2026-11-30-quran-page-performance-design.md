# Qur'an Page Performance and Polish

## Intent and goals

Improve the load experience and visual clarity of `quran.html` and
`quran-verses.html`, the pages reported as slow, while checking
`end.html` and `contact.html` for concrete errors and modest visual
improvements. Preserve the existing content, reading and playback features,
and the site's light Ruqyah design system.

Reduce work and network requests that are not needed for the initial view,
especially the hidden PDF viewer and large verse rendering/data path. Refine
page hierarchy, spacing, and card/control presentation without replacing the
site's established visual style or deleting scholarly content.

## Constraints and non-goals

- Keep the static HTML/CSS/JavaScript architecture; do not add dependencies.
- Preserve search, filters, audio, bookmarks, reader modes, and PDF access.
- Fix only confirmed errors in `end.html` and `contact.html`; avoid unrelated
  redesign or content changes.
- Treat local-browser timings as comparative diagnostics, not production
  network measurements.

## Approaches considered

- **Focused optimization (chosen):** Defer nonessential resources and work,
  reduce initial rendering cost where it is safe, and polish the current
  layouts. This directly targets the observed loading path while minimizing
  regressions.
- **Deeper restructure/redesign:** Reorganize more of the Qur'an-page data
  and rendering and replace larger parts of the interface. This offers more
  room for change but increases scope and regression risk before the main
  bottlenecks are confirmed.

## Builder calls

Use the existing design tokens and components; retain all current content and
interactions. Validate the four pages in a browser for console/network errors,
responsive appearance, and meaningful load improvements. The initial local
browser pass showed no console errors and LCP near 545 ms / 346 ms for the
two Qur'an pages, so prioritize reducing unnecessary bytes and eager work
rather than claiming a severe measured LCP problem.
