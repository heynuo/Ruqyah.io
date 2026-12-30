# Constraints

Ruqyah — Qur'anic study archive and systems laboratory. These constraints define what "good enough to ship" means for this site and outlive any single session. Read before writing code. Do not weaken to make a change pass.

Last reviewed: 2026-12-08

## Floor (always enforced, no setup required)

- No new suppression comments: `@ts-ignore`, `eslint-disable`, `# noqa`, `# type: ignore`
- No unimplemented stubs: `throw new Error("Not implemented")`, empty `catch {}`
- No skipped or deleted tests without a reason in the commit message
- No secrets in source
- Every production HTML page keeps its skip-to-content link, visible focus indicators, and `lang`/`dir` on Arabic passages

## Enforced with numbers

| Dimension | Rule | Checked by | Runs at |
|-----------|------|-----------|---------|
| Tests | Full suite green | `node --test tests/` | every edit |
| Broken local refs | No dead internal links | `node tools/check-local-refs.mjs` | every edit |
| Accessibility | Zero critical or serious axe violations | `axe` against a running preview | preview deploy |
| Performance | LCP ≤ 2500 ms, CLS ≤ 0.1 | `lighthouse $PREVIEW_URL` | preview deploy |

## Measured, not yet enforced

| Metric | Today | Direction |
|--------|-------|-----------|
| Test suite | 54 passing, 0 failing | must not fall |
| Production HTML pages | 15 cached offline by service worker | must not fall |
| Focused Tailwind bundles | home/quran/verses smaller than site-wide bundle | must not grow relative |

## Exceptions

| ID | Rule | Path | Reason | Owner | Expires |
|----|------|------|--------|-------|---------|
| — | — | — | — | — | — |

Add one line to `AGENTS.md`/`CLAUDE.md`: `Read CONSTRAINTS.md before writing code. Do not weaken it to make a change pass.`
