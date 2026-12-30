# Implementation Plan: Hadith Qudsi performance

Source spec: `docs/superpowers/specs/2026-11-30-hadith-qudsi-performance-design.md`

## Overview

Reduce unnecessary rendering and media work in the existing Hadith Qudsi page without changing its cinematic presentation, timeline content, or playback controls.

## Architecture decisions

- Keep the implementation in the standalone HTML page and reuse its existing browser APIs; add no dependencies.
- Establish current browser behavior before editing, then optimize only work shown to be unnecessary or costly.
- Preserve the media clock and playback controls; validate that performance changes do not break synchronization or replay.

## Task list

### Phase 1: Baseline
- [x] Task 1: Record browser errors, media requests, animation behavior, and a short performance trace on the current page.

### Checkpoint: Baseline
- [x] Identify reproducible errors and the work most responsible for ongoing frame cost.

### Phase 2: Optimization
- [x] Task 2: Reduce redundant animation/rendering work in `HadithQudsi.html`, using the baseline to target the confirmed bottlenecks while preserving playback behavior.

### Checkpoint: Optimization
- [x] Verify playback and replay still follow the existing timeline and no new console errors appear.

### Phase 3: Verification
- [x] Task 3: Recheck console, network, and rendering behavior; smoke-test audio, replay, resizing, and reduced motion.

### Checkpoint: Complete
- [x] All spec goals and acceptance criteria are met; report any remaining device-specific limitations.

## Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Pausing or reducing animation work causes timeline drift | High | Keep timeline time derived from the same clock and verify resume/replay behavior. |
| Lower canvas resolution degrades visual quality | Medium | Cap effect rendering cost conservatively and compare appearance at desktop and mobile sizes. |
| Browser tooling cannot load the local page or media | Medium | Use an existing local serving path if available and report unverified checks explicitly. |

## Open questions

- None. The user approved preserving the cinematic look while optimizing its runtime cost.

## Results

- Baseline: Chrome reported 897 ms of forced reflow in a 5-second trace; camera text geometry was read 88 times in 3 seconds, Arabic ornament geometry 63 times in 4.4 seconds, and 44 animation frames were scheduled while hidden in 300 ms.
- After optimization: text geometry reads fell to 12 in 3 seconds, ornament geometry reads to 1 in 4.4 seconds, and hidden frame scheduling to zero; loops resumed when visible. A final 5-second trace reported no forced-reflow insight.
- The effect canvases now use at most 1.5 device-pixel ratio. Browser checks at a 390×844 mobile viewport with 4× CPU slowdown, with and without reduced motion, showed the timeline advancing and no console errors.
