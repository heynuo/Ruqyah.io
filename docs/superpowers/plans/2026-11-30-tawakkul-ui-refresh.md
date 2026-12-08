# Tawakkul UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve Tawakkul's playback chrome and responsive presentation without changing its cinematic scenes or narration timeline.

**Architecture:** Keep the existing inline scene markup and `js/tawakkul-upgrade.js` effect layer intact. Consolidate player usability changes in `Tawakkul.html` CSS/HTML and in the existing inline playback script, with no new framework or build step.

**Tech Stack:** Static HTML, CSS, vanilla JavaScript, Web Audio API, existing r2-media loader.

**Spec:** Approved short design in this session: retain the existing scenes and narration; add compact playback chrome, better mobile stage sizing, responsive subtitles, visible loading/end states, and keyboard-safe controls.

## Global Constraints

- Preserve every existing scene and the `BASE_DURATION`/`CUTS` timeline.
- The page must remain usable with JavaScript disabled and with reduced-motion enabled.
- Touch controls must maintain at least 44px minimum targets.
- Interactive controls need visible keyboard focus and appropriate `aria-*` state.
- Do not add a framework, external UI library, or build dependency.

## Review Focus

- Small-phone viewport: controls must not cover the stage or overflow horizontally.
- Narrow portrait stage: subtitles must remain readable without hiding the scene.
- Audio loading failure: the status must explain what action is available.
- End of playback: controls must offer a clear replay state.
- Keyboard users: Play, mute, captions, seek, aspect, fullscreen, and archive controls must be operable.

---

### Task 1: Improve the responsive player shell

**Files:**
- Modify: `Tawakkul.html:2489-2538`
- Modify: `Tawakkul.html:260-360`

**Interfaces:**
- Consumes: existing `#controls`, `#stage-wrapper`, `#subtitle-bar`, `#audio-status`, and `.back-to-archive` elements.
- Produces: no new global JavaScript API; CSS-only responsive layout changes where possible.

- [x] **Step 1: Add a reusable mobile control layout**

In `Tawakkul.html`, replace the crowded fixed control bar behavior with a compact two-row layout below 768px:
- row one contains Play, seek back, seek forward, mute, captions, and ratio/fullscreen controls;
- row two contains timeline and time;
- hide only secondary labels, never the control buttons.
- position the archive link independently above the stage so it does not overlap controls.

- [x] **Step 2: Correct stage sizing**

Update `#stage-wrapper` mobile media rules so the stage uses the remaining viewport height after controls and safe-area insets, while preserving the selected 16:9, 9:16, or square ratio.

- [x] **Step 3: Improve subtitle bounds**

Update `#subtitle-bar`, `#sub-urdu`, and `#sub-eng` responsive rules so text stays within the stage at 320px width and 16:9/9:16 ratios.

- [x] **Step 4: Verify the page shell**

Open `Tawakkul.html` through a local HTTP server and inspect 1280px, 768px, 390px, and 320px widths.
Expected: no horizontal overflow, no control/stage overlap, and both subtitle lines remain visible.

### Task 2: Improve playback states and accessibility

**Files:**
- Modify: `Tawakkul.html:2515-2538`
- Modify: `Tawakkul.html:3050-3949`
- Modify: `js/tawakkul-upgrade.js`

**Interfaces:**
- Consumes: existing `audio`, `playBtn`, `audioStatus`, `scrubber`, `captionsBtn`, `ratioBtn`, and `fullscreenBtn`.
- Produces: clear loading, playing, paused, ended, and failed states on the controls/status region.

- [x] **Step 1: Add a failing browser behavior check**

Add or extend a static browser smoke test for Tawakkul if the repository's test setup exposes one. At minimum verify:
- the Play button changes to Pause during playback;
- caption toggle sets `aria-pressed`;
- the replay/end state sets `aria-label="Replay reflection"` and an explicit visible label;
- audio error text contains "Add audio".

- [x] **Step 2: Implement stable play state copy**

Update `setPlaybackState` and completion handling so Play text transitions consistently:
- idle/paused: `▶ Play`;
- playing: `Ⅱ Pause`;
- ended: `↻ Replay`.
Keep `aria-pressed` synchronized and preserve the existing `role=status` audio status behavior.

- [x] **Step 3: Improve loading and failure status**

Use existing `loadedmetadata`, `error`, and upload handlers to show concise states:
- loading: `Loading narration`;
- ready: `<name> ready`;
- blocked: `Tap Play to start narration`;
- failed: `Narration unavailable. Use Add audio.`

- [x] **Step 4: Add keyboard and focus safety**

Preserve native button behavior and add an explicit visible `:focus-visible` style for all player controls and the archive link. Ensure the H key hides only the control bar and never moves keyboard focus unexpectedly.

- [x] **Step 5: Verify playback behavior**

Run the repository's available browser smoke test or a local Playwright check.
Expected: desktop and mobile layouts load without console errors; play, captions, seek, mute, aspect, and fullscreen controls reach their existing functionality; replay works after completion.
