# Changelog

What each version means for a game that uses the engine. Newest first.

## Not yet a version

The first step of [docs/roadmap.md](docs/roadmap.md): things, and what one does with them. A game that uses none of it has to change nothing but the calls of `canCombine`.

- Changed: `canCombine` takes the state as its second argument, because recipes depend on it.
- New: `recipes` in the rules. Any number of things become something else together, whichever is used on which. A recipe tells what is used up, what is kept, how many are needed and what is said when it is too early.
- New: `turn.swap` turns a thing into another one in the same place.
- New: things with `many` are carried in numbers. `give` and `drop` take a number, `turn.count` tells how many there are, and the number stands in the corner of the picture.
- New: `verbs`. Besides the sensible thing, places and carried things can have others: look, push, smell. The right button looks, or opens a small menu if more can be done. With `verbs: 'menu'` in `Presentation` the left button opens it as well, and with `verbs: 'bar'` all verbs are in sight. Shift and Enter are the right button of a keyboard.
- New: the right button puts back what is in the hand, and looks at a carried thing. The menu of the browser no longer opens over the picture.
- New: a carried thing can be dragged where it is to be used. Click and click works as before.
- New: things are given to a hotspot with `person`, and used on others.
- New: `useAny` of a hotspot and of an item, for the reply to anything that has none of its own. They come before `useAnything`.
- New: `turn.vary` can begin again after the last reply, or take them by lot without ever saying the same one twice in a row.
- New: `containers`. `turn.open` shows what is in a chest, and the player takes things out and puts others in.
- New: `carries` limits how much can be carried at once, and `turn.hasRoom` tells whether there is room.
- New: `turn.had` tells whether something has ever been carried.
- New: only eight things are in sight at a time, and the rest behind arrows. `pocket` in `Presentation` changes the number.
- New: `words` in `Presentation` changes any word that the engine itself puts on the screen. `view/words.ts` has all of them.
- New: whatever a game does not use is nowhere to be seen in it, and does not have to be written. In `Presentation` only `title` and `arts` are needed. Without `settings` the game offers those that it has use for: no volumes without sounds. The settings of a game with sounds are as before.
- New: a game without a `journal` still has the hints and the goals behind the same button.
- New: a save from an earlier version gets the flags and everything else that it lacks, with the values that a new game begins with. `migrate` is needed only for more than that.
- Fixed: a reply no longer covers the things of a player who carries more than three.
- Fixed: a keyboard player who has done something with a carried thing goes on from the same thing.
- Fixed: somebody who moves the text on with many clicks or keys no longer starts something new with the one that comes just after the last text.
- Fixed: on a slow computer a line is seen for a third of a second before a click can move it on. Before, the time was counted from when it was written and not from when it was seen.

## v0.4.0 (28 December 2026)

What happens to carried things is seen in the inventory, and only things that are meant for each other can be used on each other.

- Changed: a carried item can be used on another only when one of them names the other in `use`. A click on any other item takes that one in the hand, and the label beside the cursor offers nothing. `combineAnything` is gone. A game that has it has to take it away, and nothing else.
- New: a picture in `icons` can be a function of the state, like the name of an item. A bitten apple looks bitten, and the change draws the eye to it.
- Fixed: something new in the inventory comes in to the end. Before, the movement broke off when the text was over.

## v0.3.1 (28 December 2026)

- Fixed: answers that have just come do not listen for a third of a second. Before, somebody who hurried the text on with many clicks, or by pressing Enter again and again, could give the first answer without having seen it. A game has to change nothing. Tests that click by themselves have to wait for a moment before they give an answer, and `say` in `tools/browser.mjs` does.

## v0.3.0 (28 December 2026)

- New: a part of a figure can belong to another part with `of`. Its drawings come in sets, one for every drawing of that part, so lids and lips can fit every face without a mood or a blink knowing which face is seen. A game that does not use it has to change nothing.
- Fixed: after a hint has been asked for, the keyboard goes on from the next line of the same hint, and Escape closes the journal. Before, the focus was lost with the button that was pressed, and Escape did nothing.

## v0.2.0 (28 December 2026)

Figures that walk, talk and show what they feel. A game that does not use them has to change nothing, and looks and works as before.

- New: figures. A `Puppet` (`core/puppet.ts`) is made of parts with joints, of whole drawings, or of both. It has moves, moods, a mouth that moves with the text and eyes that blink. `Art.puppets` gives the drawings of a look, and `cast` in `Presentation` says who is where.
- New: a hero who walks. `hero` in `Presentation` names the figure, `floor` gives the ground, and `stand` of a hotspot the place where something is done. A click walks there first, a second one is there at once, and a click on the ground walks to it. "Still picture" fades instead of walking.
- New: a hotspot can belong to a figure with `on`, and then it follows the figure. It lies under all other hotspots.
- New: a line can change the face and the pose of its speaker with `mood` and `move`, and the faces of others with `others`.
- New: `layers` of a picture stand in front of it. Figures go behind and in front of them by where their feet are. `lean` of a look tells how far they move when the player looks around.
- New: cues have `figures`, `move`, `walk` and `glide`. Every one of them is over at once when the player clicks.
- New: carried items can be used on each other. A game that wants it gives `combineAnything`, and an item its replies in `use`. Without `combineAnything` a click on another item takes it in the hand, as before.
- New: `goals` in `Presentation` shows what the player is trying to do in the corner of the picture, and the whole list in the journal.
- New: `marksTried` in the rules marks answers that have been given before. They are kept in `counts` of the save.
- New: `settings` in `Presentation` chooses which settings the game offers. Without it there are all of them.
- New: a word between _stars_ in a line, an answer, a hint or the journal is said with more weight and is shown in italics. A star without a partner stays as it is.
- New: `missingIn` in `core/puppet.ts` finds moves and moods that use a part or a drawing that does not exist, for the tests of a game.
- New: the test yard, `/tests/room/yard.html`, shows all of this.
- Fixed: `tools/browser.mjs` works on Linux too, also without a graphics card. It closes the browser with all its helpers, and a folder that can not be removed no longer hides the results. `SLOW=5` makes it wait five times as long, for a slow computer, and `AT_ONCE=4` lets `tools/checks.mjs` do only so many checks at a time.
- A save of v0.1.0 works as it is.

## v0.1.0 (28 December 2026)

The first version of its own. Until now the engine was a folder in the game `a-hundred-years-of-night`. Its earlier history is there, up to the commit `b9af878`.

- New: `journalTitle` in `Presentation` gives the journal its name, on the button and on the panel. Without it the name is "Journal".
- New: `hardToHit` in `view/targets.ts` finds hotspots that are too small, outside the picture or behind something.
- New: `tools/checks.mjs` checks the engine in the test room, without any game.
- Changed: `openGame` in `tools/browser.mjs` takes `stored`, what the page has in its storage when the game starts. It no longer knows the flags of any game.
