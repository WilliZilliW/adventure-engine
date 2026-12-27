# Changelog

What each version means for a game that uses the engine. Newest first.

## v0.1.0 (28 December 2026)

The first version of its own. Until now the engine was a folder in the game `a-hundred-years-of-night`. Its earlier history is there, up to the commit `b9af878`.

- New: `journalTitle` in `Presentation` gives the journal its name, on the button and on the panel. Without it the name is "Journal".
- New: `hardToHit` in `view/targets.ts` finds hotspots that are too small, outside the picture or behind something.
- New: `tools/checks.mjs` checks the engine in the test room, without any game.
- Changed: `openGame` in `tools/browser.mjs` takes `stored`, what the page has in its storage when the game starts. It no longer knows the flags of any game.
