# Hadith Qudsi performance design

## Intent and goals

Make `HadithQudsi.html` run more smoothly, especially on lower-powered devices, while retaining its cinematic visual style, timed Arabic/translation sequence, replay, and audio controls. Find and fix concrete runtime errors rather than masking them.

## Approaches

- **Keep the look and optimize rendering (recommended):** reduce redundant frame work, bound canvas/rendering costs, and suspend work while the page is not visible. This preserves the experience and targets the observed sources of ongoing work.
- **Simplify the effects:** remove or substantially reduce visual layers and particles. This could reduce rendering cost further, but would change the page's visual character more than requested.

The selected direction is to keep the look and optimize how it runs.

## Constraints and scope

- Work in the existing standalone HTML page and its directly related media-loading behavior; do not add dependencies or change the hadith/timeline content.
- Preserve playback, replay, seeking, audio selection, responsive sizing, and reduced-motion behavior.
- Keep media loading and playback synchronization correct while avoiding unnecessary loading or rendering where practical.
- No redesign or unrelated cleanup.

## Validation

Check for browser console errors, verify the timeline and audio/replay controls, and compare rendering work before and after where browser tooling is available. Report any remaining device-specific limitations; absolute zero lag cannot be guaranteed across hardware.
