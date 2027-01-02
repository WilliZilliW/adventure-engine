# Changelog

What each version means for a game that uses the engine. Newest first.

## v0.20.0 (2 January 2027)

No game has to change anything.

- New: `outOfWords` in the plan of the sounds, for what a model has made out of words. It lies beside the recordings, the words it was given stand in the list of sources, and `soundCredits` tells the player that it was made. Its third argument is how that line begins.
- Mended: the browser check of a wide place looked at the camera before it had come to rest, where the graphics card was busy with something else.
- The documents tell what the maker chose when recordings and made sounds lay side by side, and where the model that listens had been wrong: [docs/sound.md](docs/sound.md).

## v0.19.1 (2 January 2027)

No game has to change anything.

- Mended: a saved game that was opened on the opening screen while the pictures were still on their way did not open, and nothing told why. The button can not be pressed before the game can begin, like the one that starts it, and a list that had been opened stays open.

## v0.19.0 (2 January 2027)

A game without `saves` in the presentation is as it was. In one that has places to save in, look at the menu once more.

- Changed: the places to save in have a page of their own, which opens with S or from the first button in the menu behind Esc. They stood above the settings before, and with eight of them nobody found the settings. The button in the corner says “Save, open, settings”.
- New: a word when a game has been saved, and the keyboard stays at the place in which it was.
- New: whoever begins again and has saved games by hand is told that those stay. Before it only said that the saved game will be lost.
- Mended: a button that asks whether one is sure could move to another row, away from the pointer.
- New words: `menuButton`, `savesButton`, `savesHelp`, `savedHere`, `sureToStartKept` and `key_saves`, and the key `saves`. A game with a language of its own needs them in its table.
- The documents tell what came of sounds and tunes made by a model on one's own computer, beside recordings: [docs/sound.md](docs/sound.md).

## v0.18.3 (2 January 2027)

No game has to change anything.

- Mended: a place whose pictures came late was painted before they were here, and stayed black or half empty until something changed in it. `paint` is asked for only when `load` has finished for the place. A game that got round this by itself can take that away.
- Mended: a text that the presentation gives with `get`, such as `hintsIntro`, was read once when the game began and never changed after that.
- Mended: while the tools removed the profile of a browser that was slow to go, everything that was played beside it stood still, sometimes for minutes, and then failed for having waited too long.

## v0.18.2 (2 January 2027)

No game has to change anything. A game with an address of its own needs the file `public/CNAME`: [docs/from-a-book.md](docs/from-a-book.md).

- Mended: `publish` names the address in `public/CNAME` when it is ready, and not the one of GitHub.
- The documents say how a game gets an address of its own, and what happens when a painter is told that a blank sheet is a newspaper.

## v0.18.1 (2 January 2027)

Nothing to change in the code of a game. A last sheet on which somebody stood alone beside the finished figure is another picture now: draw it with `sources` and paint it again. All the other sheets are as they were.

- Mended: the last sheet of positions could hold a single one beside the finished figure. A painter filled the gap with somebody else, or painted the same one twice as a ghost. Those of the first sheet stand there again now, and `cut` takes each position from the first sheet on which it is.

## v0.18.0 (2 January 2027)

No game has to change anything.

- New: `changes` in the presentation: what is heard when one state follows another, such as the door between two rooms, or a paper that goes into the pocket. The story does not have to ask for it. Nothing is heard when a saved game is opened.
- New: `SOUNDS=1` with `tools/try.mjs` writes down every sound that is asked for, what is heard all the time, and which tune is played. Steps are only counted.
- Changed: `missingOnStage` also names the sounds that `steps` and `changes` ask for and that are not there. For the changes it needs `ways`, so give it the whole of what `explore` has found.

## v0.17.1 (2 January 2027)

No game has to change anything.

- Mended: `playthrough` waited for ever after a puzzle of the game's own (`own`) whose solution says something: it waited for its own order, and the text for a click.

## v0.17.0 (2 January 2027)

No game has to change anything.

- New: `like` of a thing in the plan for the painter: the finished painting of the same thing from near by. It lies beside the sheet as a second picture, and what is small in its place is painted like what is large in the pocket (V2). Things that have one get a sheet of their own.
- New: `still` of a floor. The hero sits, hangs or is tied, and does not get up to ring a bell that is within reach. Shadows and sizes stay as they are on that floor.

## v0.16.0 (1 January 2027)

No game has to change anything. A saved game gets `chapter`, which is empty in a game without chapters.

- New: `chapters` of a game, and `turn.begin`. A long game begins anew in the middle: the place, the facts and the pocket are as a named situation tells, and what the player has found out stays. What was done before can then make no difference any more, so the tools try one chapter after another instead of everything with everything. `review`, `texts` and `playthrough` do so by themselves, and tests with `chaptersOf`, `exploreChapter` and `seamsOf` (`core/explore.ts`), each chapter in a file of its own, so that they run at the same time.
- New: `CHAPTER=tower npm run playtest` plays one chapter alone. Several can be played side by side.
- New: `missingOnStage` takes `whole`, which is false for one chapter alone, and a `Review` has `tried`: everything that was tried, for tests that look for replies that nobody can ever hear.
- New: a plan for the painter can have another manner for people than for places (`people`), and its own words for what makes them alive (`alive`).
- Changed: the words with which positions are asked for. Whoever was told that the other figures on the sheet are drawings left the last one as a drawing, in black lines without colour. Now they are flat shapes that wait for their paint. A game with a list of its own, `jobs.json`, gets them with the next `sources`.
- New: `letters: 'drawn'` in the plan. Painters can not spell, and wrote `NOT MOW` on a door. Signs, labels and newspapers are blank on the sheets then, and `cut` lays what is written in the drawing over the finished painting, with the strokes of the painter in it.
- New: `stays` of a carried thing or a picture of a puzzle. It is never painted, and `cut` puts it into the game as it is drawn. For whatever has to lie on something else line upon line, such as prints of hands, or a map on which one counts.
- New: `joinAnything` of a game, the reply when one carried thing is drawn on to another and they have nothing to do with each other. Without it the thing goes back and nothing is said, as before. `review` tries every pair once, and tells of one that gets no answer.
- New: a place for pieces can have `aside: 0`, so that what is laid on it lies exactly on top of each other, and `only`, so that it is right only when nothing lies there that does not belong there. For plates of glass, cards with holes and maps on thin paper.
- New: `points` of `cutHands`: one finger is out and the others are shut.
- Changed: `npm run art -- sources` no longer draws a sheet of every figure that has a doll. Nothing used it, and it took minutes.
- New: pictures of puzzles and papers that nobody has painted yet are drawn from the plan while the game runs, like carried things. Before, they were empty frames.
- New: `tools/try.mjs` can be played by somebody who does not know the game, another Claude for example. With `-` as the last step it stays open and takes one step after another, by the names that are on the screen. `see` tells what anybody can see, `hints` and `hint:2` give help, an open paper or puzzle is read out, and `button:Close` and `turn:the third card` press what is in it. `go:cellar` and `give:key+lamp` go straight to what one wants to look at.
- New: `tools/playthrough.mjs` finds pictures that are not there.
- Mended: whoever leaves in the last line of a talk was gone before that line could be read. The talk stays in the picture until its last word has been said, and that line waits for a click if somebody goes or a board comes after it. A test that reads the events of a talk sees `show` once more at its end.
- Mended: a board that came after something was told at the top of the picture came down under the text. It comes when the text has been read, and a click that was meant for the text no longer shuts it.
- Mended: on the first sheet of somebody stout there was empty paper below the feet, and the painter put bare legs under a skirt that reaches the floor. The sheet is as high as the figure now. What has been painted already keeps its sheet.
- Mended: the sheets with things began with "Finish this a …" if the style has an article.
- Mended: in a game with `verbs`, a right click on somebody or something without any did nothing. It does what the left one does now.
- Mended: a notice lay over what is told at the top of the picture. It stands below it now.
- New: `pairs` in the plan for the painter, and `npm run art -- see pairs`. What is seen small in its place and large in the pocket or in a picture of its own is laid side by side, as it is drawn and as it is painted.
- Docs: a new rule, V2: what is seen from afar looks as it does from near by (`docs/game-design.md`), and how one keeps to it (`docs/art.md`).
- Docs: what is empty has to be seen to be empty in the drawing, or the painter puts hands into the sleeves of a suit without anybody in it (`docs/art.md`).
- Mended: the tools solve dials that lie on a table and have no arrows, and pieces that have to be turned. Those that the answer does not need stay as they lie.

## v0.15.0 (1 January 2027)

No game has to change anything. All of it is for games that are played as they are drawn, without a painter, and for drawings in the manner of a picture that is cut out of paper.

- New: `drawn` in the plan, and `npm run art -- draw`. Figures go into the game as they are drawn: every position, face and side is drawn once into files, as with a painted figure, and the game loads them in a moment. A doll that is drawn while the game runs takes seconds for each position. Several runs can draw at the same time.
- New: `view/stage.ts` and `view/pen.ts` make a stage of a place that is drawn in code. `staged` turns and leans the whole place, lays light and dark over it with hard edges, and puts something dark at the front. `bendOf` tells where a point of the straight drawing is then, for areas and standing places.
- New: people who are cut with a knife, out of the same dolls as the painted ones. `core/doll-cut.ts` has any proportions (`shapedBuild`), a face with flat sides, hands, locks and a moustache. `core/doll-suit.ts` has a coat with lapels, a waistcoat, tie, trousers and low shoes, and `core/doll-character.ts` hair, glasses, hats and caps. `gown` takes `sides`, `bodice`, `belt` and a collar that `stands`.
- New: `drawn` of a doll. `shade` lays a shade with a firm edge on what looks away from the light, `ink: 'own'` draws the lines in a dark shade of what they lie on, and `outline: 'inside'` leaves out the line round the whole figure. `gem`, `prism`, `sided` and `cutRound` in `core/solid.ts` are the solids for it.
- New: faces that can be read from afar. `shade` takes `turns`, so that the light always comes from the side to which somebody looks, and `spots`, which takes small islands of shade away. A part can have its own colour in the shade (`shaded`), a cut nose has a light and a dark side, and both pupils look where the head looks. `turned` of a `Feeling` tells a doll which way it is seen.
- New: a stage has `shines` and `dims` for what is light inside its own outline, a window or a lamp, and `lifts` for a soft place in the dark without an edge.
- New: `npm run art -- see ann,ben,cat rest` shows several figures beside each other in their true sizes, and `AS=<file>` writes the picture somewhere else.
- Mended: of a doll whose head is bowed or leans, a small part far from the neck was cut off. An eye or a brow was gone in some positions. Look again at the heads of sleeping, nodding and bending figures. Paintings that are finished do not change.
- Changed: whatever is farther before or behind a doll than `deep` is not seen. Without it that was 75 cm for everybody, and now it is as much as `reach` is large. Nobody loses anything by that.
- Docs: what to do when the maker names a model for the style: open real pictures of it and measure, before anything is drawn (`docs/from-a-book.md`, stage 9). Figures cut with a knife, and places on a stage: how light is told, how things are measured against people, and what came of it when such drawings were painted over (`docs/art.md`, "Drawn by code").

## v0.14.1 (1 January 2027)

No game has to change anything. All three were found by somebody who played a game for the first time.

- Mended: a ring with words of different lengths changed its width with every turn, and the arrow ran away from the mouse. It is as wide as its longest word now.
- Mended: what is new in the notebook was told over the first line of an open board. It waits until the board is put away, and has its whole time then. That something can not be saved is told at once, as before.
- Mended: a note with several lines, such as a rhyme, lost them in the notebook.
- Mended: `tools/try.mjs` clicked on a board that was still coming down, and sometimes missed.

## v0.14.0 (1 January 2027)

No game has to change anything. One with texts in another language may add `toAnswers`, which is there in English and Finnish.

- New: of more than six subjects in a talk the player takes out a list, and as long as it is open the answers make room for it. A word in it leads back to them (`toAnswers`), and to the next question they are there again by themselves. Before, a detective who knew twenty things had a list over the faces of those who talked.
- New: what has not been asked yet stands first in the next talk with the same person, if the game marks what was tried. Nothing changes its place while one talks.
- Mended: a story with gaps and many words went out of a small window, and its buttons with it. Now only the words are scrolled, those that fit into the chosen gap stand first, and a list that goes on fades away at its lower edge.
- Mended: `tools/playthrough.mjs` took a subject that was scrolled out of sight for one outside the window or over a face.
- Mended: `tools/playthrough.mjs` looked at a board while it was still coming down, and a high one was then "outside the window".
- Mended: `tools/try.mjs` stopped at a paper about which something is said when it has been put away. It can be photographed now, and `press:Escape` goes on.
- Docs: three decisions of the maker. A game is not a pipe: something is open beside the longest chain, also before the first door of a chapter (S2). The same kind of puzzle may come again when it asks for a new thought, and every chapter has things that are picked up, put together and used (P9).

## v0.13.0 (1 January 2027)

No game has to change anything.

- New: `tools/plan-chart.mjs` reads the steps of a plan before there is a game. It tells what is needed before it can be had, what is for nothing, what reaches back past a door that has shut and what can be missed, and draws one picture for each part, with the lines going round the boxes. Two games had written it for themselves. `docs/from-a-book.md` tells when to use it.
- Mended: `tools/new-game.mjs` takes a title with any sign in it. "Trent's Last Case" ended a text of the code too early, and the new game did not start.

## v0.12.8 (1 January 2027)

No game has to change anything, and nothing in the code is different.

- Docs: how a whole game was painted on a computer with a graphics card, eight versions of every page (`docs/art.md`, "Draw, paint, cut"). Until now only the slow way without a card was written down.

## v0.12.7 (1 January 2027)

No game has to change anything, and nothing in the code is different.

- Docs: what was learned from painting a crowd, carried things and a table by night (`docs/art.md`): the same words for whoever is on two pages, one thing for each person that nobody else has, what peeps out behind somebody, words that bring a pattern with them, and how to tell the dark.

## v0.12.6 (1 January 2027)

No game has to change anything. Run `art.mjs cut` again for whoever holds something long before the hair, and for whoever stands on green with a pencil shadow under them.

- New: `headOf` of a film, for somebody who is seen in another way too: `headOf: 'george'` gives a rider the painted head and the faces of the one who walks about. No faces are asked for then, and `art.mjs sources` takes away those that were.
- Mended: a spear before the hair stays whole and in the hand. Wood is as brown as hair, so pieces of it went with the head and nodded with it. How it was painted is measured where only paper is round it.
- Mended: the head of somebody on a horse is looked for in the measure of the head, and not of horse and rider together. The collar was taken to be as large as the whole head.
- Mended: the words for a sheet of carried things tell them row by row, and ask for the green of the drawing. As one long list they were painted as one long row, with some of them twice. Run `art.mjs sources items` again for a sheet that has not been painted yet.
- Mended: a shadow in grey pencil on green ground is cut away as a painted one is. Scraps of it stood between the hooves.

## v0.12.5 (31 December 2026)

No game has to change anything. Do not cut with v0.12.4: run `art.mjs cut` again for whoever was cut with it.

- Mended: with v0.12.4 a high collar was frayed beside the neck. Its line is as brown as the lines in the hair, and so it was taken for hair and went behind the head. Only broad surfaces tell what is hair.

## v0.12.4 (31 December 2026)

No game has to change anything. Run `art.mjs cut` again for whoever has long hair that hangs down before the shoulders.

- Mended: a head whose plaits hang before the shoulders stood too low, and a plait lay over the mouth. The neck was looked for under the ear, where the plait shuts off more of the head than the collar does. It is looked for at its joint now.
- Mended: hair on the body goes behind the face. The body is laid before the head, for the sake of the collar, and the plait at the farther cheek hung over the chin.
- Learned: `flock` is for every animal of which three stand on a page, also for a horse. In `docs/art.md`.

## v0.12.3 (31 December 2026)

No game has to change anything.

- Mended: whoever is painted large and seen small, as a hen beside people, no longer glitters. The graphics card left lines out of what is about three times too large, and the feathers became black dots. Such a drawing is halved first now. Everybody else is drawn as before.
- Mended: an open mouth that is as red as the dress was cut out of the head, and one looked through it. What a head shuts in on all sides is the head now. Run `art.mjs cut` again for whoever has such a hole, even a small one in the corner of a shut mouth.

## v0.12.2 (31 December 2026)

No game has to change anything.

- New: `flock` of a film, for an animal of which three or more stand on a page: `flock: 'a flock of equal hens'`. With the words for one finished figure and its drawings the painter took such a page for a lesson in painting, from the bare lines to the finished hen, in 24 paintings out of 24. Run `art.mjs sources` again for whoever gets it.

## v0.12.1 (31 December 2026)

No game has to change anything. The sheets of a figure change only if less than three fifths of their height was used: run `art.mjs sources` again for a small or a long low animal that has not been painted yet.

- Mended: a small animal is drawn as large as its first sheet allows, and a long low one gets a sheet that is only as high as it takes. Until now both stood at the top of a page that was mostly empty, and the painter filled it: a badger on four feet came back on two in eight paintings out of eight.

## v0.12.0 (31 December 2026)

Two things are the other way round if a game says nothing. A game whose look moves with `uPan` writes its own `lean`, or what stands in front of the picture and the figures no longer go with it: `lean: [12, 5]` is what it was.

- Changed: a text with more after it waits for a click, and the mark at its end says so. Until now it went on by itself after time enough to read it. Whoever wants that turns it on in the settings. It is off as well for those whose settings were kept while it was on for everybody, because all settings were kept as soon as one was changed, and nobody had chosen it. Whoever had turned it off sees no difference.
- Changed: the picture stands still when the mouse moves. Until now what is near went with it by twelve units if a look had no `lean`, and that was tiring.
- A tool of a game that waits for a text without a click has to click now. `settle` of `tools/browser.mjs` does it already. `await running.act(…)` comes to its end only when somebody clicks: write `void running.act(…)` and then `settle`. The play-through of The Wrong Tree has one such place, and the check "what happens does not look like a reply" of A Hundred Years of Night needs a click after the first line.

## v0.11.2 (31 December 2026)

No game has to change anything. Look whether the floor of every place is as large as it looks: players expect to walk wherever they see ground, also where nothing is to be done.

- Changed: a click where no feet can be, on a wall, in the sky or below the path, leads the hero as near to it as they can come. Until now only the ring was seen, and in a place with a narrow floor it looked as if one could not walk about at all. Who is there already turns that way.

## v0.11.1 (31 December 2026)

No game has to change anything.

- New: `pale: true` of a film, for whoever is as white as paper: a white horse, somebody under a lace curtain. The painter leaves the green of the drawing round them, and `cut` knows that green by its hue. On pale paper a white forehead and a farther leg were cut out like the gap between two legs.

## v0.11.0 (31 December 2026)

A game with `apart: true` in the plan of its pictures writes `wide: true` instead, and runs `art.mjs sources` again. No other game has to change anything.

- Changed: `apart` of a film is gone, and `wide` is there for it. The finished figure as a picture of its own beside the drawing did not work: the painter laid the one over the other. Now both stand on one sheet that is as wide as it takes.
- New: `dressed` of a film, for a position that is another one with something more on: a cloak, a scarf, a saddle. What is new is drawn over the finished painting, and only that is taken out of what comes back, so everything else stays as it was.
- New: `art.mjs faces <figure> <folder>` lays every version of every face on the calm head, says which one fits best, and puts them side by side to choose from.
- Mended: a face that was painted larger than the calm head is made as large as that one before its mouth or its eyes are taken. Until now it was only moved, and the nose was seen twice. Run `art.mjs cut` again for whoever has faces.
- Mended: grey hair and the light on a nose, as pale as the paper and with a line round them, were cut out of a painted head like the gap between two legs. In a head there is no gap where something was drawn.
- Changed: whoever paints the faces of somebody who looks to the side is told to leave the head turned as it is. All four versions of a man who opens his mouth had turned towards us, and no such mouth fits the calm head. With the new words it stayed turned in all four. Run `art.mjs sources` again for whoever is still to be painted.
- Mended: the whole head of a doll changes with its face, and not only the part with the name `head`. An animal has its jaw and its eyes as parts of their own, and they stayed as they were: it neither blinked nor opened its mouth, and of what was painted only the calm eyes came into the game.
- Mended: the head of an animal is before its neck and not on top of it. It is cut from its body where the drawing says and lies in front of it, and an animal that nods shows the neck behind its jaw. `before` in `holds` of a drawing tells that.
- New: words that are added to a part of a figure reach everything that hangs on it, if it has a drawing of them.
- Mended: a browser that gets stuck while it starts, as happens where the memory has run out, is started again after half a minute. A check waited for it for ever.
- Mended: a painter lays a breath of warm colour on the paper round a figure, and pieces of it stood between the spikes on a back. It is paper now. A white claw that was painted longer than it was drawn is no longer cut off with its shadow. Run `art.mjs cut` again for whoever has either.
- Mended: skin in the shade is redder than skin in the light, and a chin over a brown shirt was taken for the shirt. The mouth had a hole when it opened.
- Mended: what is worn in some positions only, such as a scarf, has the same colour in all of them. It is that of the first position that shows it.
- Mended: an animal that opens its mouth is no longer told to have turned its head. The whole snout moves with the jaw.
- Faster: for another face only the head of a doll is drawn. Cutting a dragon with 20 faces took seven minutes and takes three.
- New: `set:round=2` of `tools/try.mjs` goes on from the same place with another fact, so that one can see every position of somebody without playing up to it.
- New: `art.mjs sources` tells when a mood of the plan has neither words of its own in `feelings` nor any in the engine. Its bare name is all that the painter gets.

## v0.10.0 (31 December 2026)

No game has to change anything.

Everybody else gets a body: grown-ups and animals. The guide for them is `docs/art.md`.

- New: grown-ups as dolls. `core/doll-grown.ts` has their build, their head, five kinds of hair, a beard, plaits and a linen cap, and `core/doll-clothes.ts` a dress with an apron, a shirt with what is worn over it, breeches in boots, rolled sleeves and shoes. `core/doll-armour.ts` has plain steel, a closed hand and a spear.
- New: animals as dolls. `beastFigure` in `view/doll.ts` makes a figure for the plan out of positions that are each told as a whole, and `core/doll-beast.ts` has a horse with or without a saddle, its walk and its run, and a hen. A game adds its own with `beastly`.
- New: `one` of a part of a doll. No line is drawn where parts of one skin or of one cloth meet.
- New: `arms` and `steps` of a doll, for whoever wears a wide skirt or is broad, and `deep` for what is longer than a person is wide.
- New: a face can be larger, rounder, with larger eyes, with a shade under the chin and with a stroke under the nose. Without a word it is as it was.
- New: `apart` of a film. The finished figure is a picture of its own beside the sheet and does not stand on it, so a horse with a rider or a dragon has the whole sheet for itself.
- Changed: whoever paints an animal, `bare` in the plan, is told where it looks and no longer that both eyes are seen. Run `art.mjs sources` again for an animal that is still to be painted.
- New: `boots` of plain steel, and `seam` of what is worn over it.
- New: people and animals who only sit or stand in the picture of a place. `standIn` in `view/doll-place.ts` draws a doll into it, `core/doll-stances.ts` has people who look on, sitting or cheering, and `core/doll-hats.ts` a hat and a cap. `only` draws the hat without the head, so that two people can change their hats.
- Mended: whoever sits on the ground in a long dress has a skirt that lies round them, and no apron that stands in the air.
- Mended: the line round a part of a doll no longer runs on along the part beside it. It was only seen where one part was drawn without the others.
- New: a figure that takes long to draw is shown with few pixels in the game until it is painted (`rough` of a puppet), and a drawing is made only when somebody sees it. With ten dolls that nobody had painted a game stood still for minutes before its first page.
- New: `art.mjs sources` tells when one more thing in a place has given a painting that is there another number, and which.
- Mended: `art.mjs` with names stops when another run has written the list of pictures meanwhile, instead of writing over it.
- Mended: whoever only stands gets no second page of standing. It is painted again only for those who have other positions, because it is compared with those, and comes out of the first painting.
- Mended: a corner of a white cap that is as pale as the paper is no longer cut away. The cap goes on without a line there.
- Mended: `art.mjs sources` drew every feeling of a figure for a page that nobody painted. It took longer than all the pages that are painted.

## v0.9.0 (31 December 2026)

No game has to change anything.

What the first painted places have shown.

- New: `shadow` of a `Floor`. Everybody who stands on it has a soft shadow on the ground: a spot under each foot, fainter when the foot is lifted, and a wide one for the body that `falls` away from a low sun. `shadow: false` in the `cast` is for whoever hangs or sits on something. Without the setting there is none, as before.
- New: `after` of a place in the plan for the pictures. The place at another hour is painted over the finished painting of the first one, in its own light, and only what is different is drawn into it. So the evening, the night and the morning are the same place as the day. `stays` and `anew` say what keeps its painting and what does not, and `only` that nothing else has changed.
- New: `bleed` of the plan for the pictures. The sheet of a place is wider than the picture on every side, and what is painted there is not used. So the white ragged edges that a watercolour gets do not reach the game. A place that was painted without it is used as it is.
- New: a painting of a place is laid back on its drawing. Painters of whole pictures move everything by some pixels, and a candle that was drawn into the evening stood beside its table. The engine measures how far, for places and for the things in them.
- New: `waits: true` of a thing in a place. It is not painted yet and the game shows it as it is drawn, until somebody has agreed to its drawing.
- New: `enlarged: 6` of a thing in a place. It is painted so many times as large on a sheet of its own, and is as small as it was drawn in the game. Eight sheep far away, 30 units long, were painted as large as the cottage beside them in all eight versions of a sheet that showed the whole hill.
- New: `alone: true` of a thing in a place. It is painted on a sheet of its own, also when it is too wide to be enlarged. Thin veils of haze over a valley came back as columns of smoke in all eight versions, because a fire smoked on the same sheet.
- New: `keep: 0.9` of a thing in a place brings its broad colours back to those of its drawing, as it does for a place. White linen came out as white by night as by day, whatever was drawn.
- Mended: a thing no longer takes the ground round it along, only its shadow. The painting of its place is known, so whatever is the same in both goes, and thin smoke with a `foot` keeps only its own colour. Smoke before a dragon had a piece of the cave behind him round it and hid his belly, and forty pies had a pale rim on their wall. Cut the paintings again for it.
- Mended: painted things are laid in the order of the plan, as the drawn ones are, and not in that of the sheets they were painted on. A garland hung behind the curtain of the window that it hangs before.
- What is round a thing that is cut out of its sheet gets the colours of the place spot by spot, and no longer only on the average. A lance on sunny grass had a pale rim. The thing itself keeps its white and its black.
- New: `art.mjs see yard` shows a place with everything that comes and goes in it, and with sticks of a metre near and far, if its plan says how large a `metre` is. The guide has a chapter on the drawing of a place, because what is wrong in it is painted too: sizes, perspective, every thing alone and enlarged, and somebody else who looks.
- Mended: a finger that rested on a thing for longer than two seconds told about it and then did it as well, as soon as it went up. Now it only tells, however long it rests.
- Mended: on a computer with much to do, a click of the checks and of the play-through could take so long that the game took it for a held button, and a touch for a finger that rests. Then a check failed that was right.
- The guide says what the words of a place are for, which is now the opposite of what it said: they tell what it is made of and what stays empty, and do not list what stands in it.
- New: `art.mjs sources yard hero` draws only what is needed to paint these, and leaves what was asked for the others in `jobs.json` as it was. In a game with many figures that is seconds instead of minutes.

## v0.8.0 (30 December 2026)

No game has to change anything. A game whose figures are still to be painted makes its list of pictures again with `art.mjs sources`, because the words for the painter are others.

What the first figure has shown that was painted in 26 positions, to both sides. The guide for it is `docs/art.md`.

- New: a doll with a body for the drawings of a painted figure. `core/doll.ts`, `core/doll-wear.ts` and `core/doll-look.ts` are its bones, its clothes and the way it is looked at, and `dollFigure` in `view/doll.ts` makes a figure for the plan out of it: standing, eight steps of a walk, sitting on the ground, and what the game adds, from all four sides, with every feeling, three mouths and shut eyes. Only a child in a smock with breeches and boots so far.
- New: `each` of a film puts so many positions on a sheet, all seen from the same side, beside the finished figure as it is seen from there. The painter is told to paint over the drawings, and is told of no walk.
- New: with `each` the standing is painted once more beside the finished figure, like the steps, and takes the place of the first painting in the game. A collar that was painted in two ways jumped with every first step.
- New: a position can come from a painting of its own of the same sheet, `paintings/film-hero-3~walk-4.webp`. So nobody has to paint a sheet again on which one leg is wrong.
- New: whoever has faces has the same head in every position from the front and from behind too. From the side it was so before.
- Mended: a painted head that is larger than the drawn one, or stands a little beside it, is no longer cut off straight at its forehead. Its place on the sheet is as large as the painting is. Cut the paintings again for it.
- Mended: the shadow under somebody who sits is taken away as it is under somebody who stands, also where it was painted so densely that no paper is seen between its lines. Cut the paintings again for it.
- Mended: a head takes nothing of its first collar along to the other bodies. It goes on under the clothes only downwards and with the colour of the neck, and a light on a white collar is no longer taken for skin. Cut the paintings again for it.
- Mended: the shade inside a pale collar is told from skin by its hue, and under the collar the neck does not go on in the colour of the chin. Paper between hair and a white collar, and in the small loop of a lock, is taken away. Cut the paintings again for it.
- Mended: each colour of a painted figure is taken from the side that shows it best. A green book that a sleeve half hides from the right was made dull in every step. Cut the paintings again for it.
- Mended: a game that began within a second of its page being opened did not answer the first key of a player who plays with the keyboard, because it was taken for the end of a hurry.
- Mended: a painted figure has no thread of light round it on a dark ground. Its rim is a mixture of its own colour and that of the paper, and only its own is taken along now. Cut the paintings again for it, and for the four that follow.
- Mended: one sees through the loop of a bow, a narrow slit between two trouser legs and the one between an arm and a coat. A light on the cloth and the pale edge of a leg stay.
- Mended: paper goes where thinner legs were painted than drawn, also when it is shut in on all sides, and so do a wash of thin colour under the feet and the last bright points in a bow. The white pages of a book and a light on a boot stay. Cut the paintings again for it.
- Mended: a white collar behind a thin outline is no longer taken for paper.
- Mended: a dense shadow of a pencil goes, also where it is not quite the colour of the paper, and a grey shoe that is painted wider than it was drawn stays.
- Mended: from behind the nape belongs to the head and not to the coat, and under the collar it goes on in the colour of skin and not of hair. A head that is put on another body sits in the middle of the collar there, to the side as well as in height.
- Mended: from behind, the bright half of a nape that is as white as the collar goes with the head, if a line of the pen parts it from the clothes, also a pale one, and no thin thread stays beside the neck. Where half of it stayed on the coat the head sat too high and hopped with every second step.
- Mended: whoever came towards us, and whose mouth is only drawn from the side, turns to the side before speaking. Until now they spoke with a mouth that did not move. Whom the game has turned to us stays so.
- New: `art.mjs cut` tells when the painter has turned the head of a face that speaks or shuts its eyes. Its nose would be seen twice on the calm one, so another version has to be taken.
- New: `art.mjs cut` writes `look/beside-hero.png`, every painting with its drawing under it.
- Changed: what is told of the face is not told for a sheet that is seen from behind, and the words for the first sheet are shorter.
- New: `FEELS` in `core/person.ts`, the feelings of the ready people as a table.
- Mended: a check or a play-through that ends with an error nobody has caught closes its browsers. Until now they went on without an owner and could make a computer stand still.
- New in the guide for painted figures: a table of what the game uses of each painting, because only that is judged, and that a mark which a hand, the lap or a fold hides naturally need not be seen.
- Changed: a check or a play-through that finds no game at its address says so at once. Until now it told of a forbidden `localStorage`.
- Changed: `checks.mjs` opens as many browsers at once as the computer has processors, and no longer all of them.

## v0.7.0 (29 December 2026)

No game has to change anything. Nobody has another side before the game gives them one.

- New: a figure can have pictures of its own for looking the other way, `other` in `sides` of a puppet. Until now its picture was turned over, and then the pocket on the right hip was on the left one and everybody who took something with the right hand took it with the left one. Whoever has no such side is turned over as before.
- New: `bothWays(body)` gives a ready body that side. What the nearer hand does on the one side the farther one does on the other, so it is the same hand. It comes last, after `eachBone` and `riding`: `dressed(bothWays(body), draw)`. The function that draws the parts gets `other` as a fifth word, for what is on one side of the body only.
- New: such a figure is painted to both sides by `art.mjs`: the first sheet shows it four times, and every position from the side and every face has a picture that looks the other way (`film-hero-other-1`, `film-hero-other-face-a`). `cut` cuts both and compares them, and tells when a position is missing: until all are there the figure is turned over, so that it does not change in the middle of a walk.
- New: `other` among the sides that a detail is `seen` from, and the painter is told for each figure where it looks.
- New: `art.mjs see hero sits/other`.
- Mended: `new-game.mjs` copied what the checks of the engine had left in the starter, which could be very large.
- Mended: a painted figure that was seen from the front, and did something that had been painted from the side only, was not seen at all while it did it. It stands still now, and walks as it is seen from the side if it has no steps from the front.

## v0.6.1 (29 December 2026)

No game has to change anything. A game whose figures are still to be painted makes its list of pictures again with `art.mjs sources`.

- Mended: whoever paints is asked to turn the whole figure towards us in the view from the side, and no longer only the face. A face that turns alone has a nose from the side and eyes from the front. Another position on the same sheet keeps the angle, so that a face does not change in the middle of a step. The plain drawings of the engine are as they were, with two eyes on a body that is seen from the side: a game that is painted draws its figures itself.
- Two of the engine's own checks in the browser clicked faster than anybody can, and failed now and then. They wait for a moment now. The engine itself was right.

## v0.6.0 (29 December 2026)

What the first game that was made with the guide has shown, most of all about painted figures and about sounds. Nothing has to be changed in a game, but one that names its sounds with `soundCredits` and has other languages translates these lines again.

- New: `drawings` of `painted` shows a place, its things and the carried things as they were drawn for the painter until they are painted, and not as the areas of what can be clicked. `cut` writes down what is still open, and the plan is not fetched any more when nothing is. `Art` has `icon` for the same in a look of its own, and `unpainted` of a `Picture` tells the play-through about it.
- New: `details` of a film can tell from which sides they are seen, `{ words, seen: ['side', 'front'] }`. What is told to the painter no longer asks for the same pockets on every side.
- New: `face` of a film names what the face has. It is told with every single expression, so that freckles stay and nobody grows old by being angry.
- Mended: whoever nods has no gap in the collar any more. A painted collar can stand higher than the drawn one, so the head is told from the clothes by its colours, and it goes on a little under them. Cut the paintings again for it.
- New: what was drawn in one colour has the same one in every position. Each sheet is painted by itself, and a coat came out grey-blue on one and bright blue on the next. `cut` gives every position the colours of the first painting, and leaves light, folds and brushwork as they are. It tells when something was very different, and when something else was painted there.
- Mended: whoever is cut out of a painting takes no paper and no shadow along between the legs, and no pale light on somebody and no white stocking is taken for paper or shadow. The drawing now also tells what colour something should have. Cut the paintings again for it.
- New: `art.mjs cut hero yard items` cuts only these, and leaves everything else as it was.
- Changed: `art.mjs cut` takes about a third of the time.
- New: `sound` of a line names what is heard with it, and `turn.cue` takes the name of a sound for which nobody has made a show. `missingOnStage` tells when there is no such sound.
- New: `cast` of `cover`, for somebody who stands elsewhere on the opening screen than in the game. `playthrough.mjs` tells when a game has no `cover`.
- New: `rate` and `above` in the plan of the sounds make one slower and lower, and take the wind and the hum out of it. Several `cuts` of a tune give several pieces of music. `sound.mjs` tells when a sound begins with quiet, and `--moments` where a tune rests.
- Changed: `soundCredits` gives the addresses of the works and of the licences, as CC BY asks, and one line for all who ask for nothing. A game with other languages has to translate its lines again.
- Changed: `find-sound.mjs` no longer asks Wikimedia Commons, whose robots.txt closes the address for it.
- Mended: `sound.mjs --hear` says what is missing when nothing in the plan tells what one should hear.
- New: `art.mjs sources` tells when a picture asks for more words than the painter reads. `paint.py` does not begin with such a one, takes more names out of `queue.txt` while it works, and stops after a picture when there is a file `stop`.
- New: `texts.mjs fi --read` prints only the translation, and `--fill` takes a file of the same kind in. In the table stands which thing was used, or what was asked about, beside who says it.
- Changed: `playthrough.mjs` builds the game and plays that, so that one can go on working at it. With an address it is as before. It tells in which talk a text lay over a face.
- Mended: scenes, fades and walks last as long as they should on a computer that draws slowly. With less than five pictures in a second they took up to twenty times as long. Time for an answer still gets longer there.
- Mended: the name beside the pointer is whole at the upper edge of the window too.
- Mended: `Open a file` asks each time whether one is sure, and not only the first time.
- Mended: the choices of a setting stand together beside its name when they take two rows, and the languages stand as far from the next row as the others.

## v0.5.0 (28 December 2026)

Nearly all of [docs/roadmap.md](docs/roadmap.md): what players know from other adventures, and the way from a book to a game with its tools. A game that uses none of it has to change nothing but the calls of `canCombine`, and its own tests: the texts of answers can now be functions, and `paint` of a look is called with three arguments.

What a player of an older game can notice: a click on nothing is answered with a small ring, a hero who is told to go somewhere else on the way does not stop first, and the name beside the cursor tells about the right button in a game that has `look`. The settings have more rows and stand in groups, the keys can be changed, a scene of more than three lines has a button that skips all of it, and Escape pressed twice does the same.

### Things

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
- New: whatever a game does not use is nowhere to be seen in it, and does not have to be written. In `Presentation` only `title` is needed. Without `settings` the game offers those that it has use for: no volumes without sounds. The settings of a game with sounds are as before.
- New: a game without a `journal` still has the hints and the goals behind the same button.
- New: a save from an earlier version gets the flags and everything else that it lacks, with the values that a new game begins with. `migrate` is needed only for more than that.

### Places and people

- New: `places`. `before`, `first`, `enter` and `leave` tell what happens when somebody comes to a view or leaves it. Opening a save is neither. `turn.visited` tells whether the player has been in a view.
- New: `regions` of the ground, where something happens when the hero steps on them or off them. A hurried click does not jump over them. With `passes` the hero goes on afterwards to where they were going.
- New: `clocks` for what happens by itself after a while. They stand still while something is shown, a page is open, or the player reads.
- New: `heroes`. The player can be several people, each with a place and pockets of their own, or with `sharedPockets`. `turn.become`, `turn.hand` and `turn.where` go with them. Buttons at the edge and the number keys change the hero, and `portraits` in `Presentation` gives the pictures.
- New: a picture has a `size`, and can be wider or higher than the screen. The camera follows the hero, or the pointer when there is nobody. What the keyboard goes to comes into sight. `speed` of a layer makes it go by faster or slower.
- New: `camera` in `Presentation` tells from where and how near a place is seen. In a cue, `camera.look` and `camera.shake` do it for a while.
- New: `passing` in `Presentation`: a cut, one picture through another, sliding in from a side, or a circle that shuts and opens. The short darkness is still what a game gets if it says nothing.
- New: figures can be drawn from the front and from behind with `sides`. Those who turn round do it by way of the front.
- New: figures that live. `idles` are small movements by chance, `does` is what somebody does over and over by themselves, also words to nobody over the head, and `follows` makes somebody come after another. They stand still when the player points at them, so that nobody has to chase them.
- New: `solid` figures are walked around, and those who `yields` step aside.
- New: `move` of a `stand` is what the hero does there with the hands. The thing happens at the moment `at` of the move.
- New: `lights` and `tint` of a floor colour whoever stands there.
- New: `groundedLook` in `view/look.ts`, for finished pictures: when the picture leans after the pointer, the ground goes with the feet on it. `painted` uses it. With `plainLook` the ground stands still, as before.
- New: the hero walks after the pointer while the button is held down on the ground.
- New: `way` of a hotspot turns the arrow of an exit.
- New: `pixels` of a look keeps drawings of large square pixels sharp.
- New: when another place takes long to load, the cursor tells how far it is.
- New: a look gets `uSeen`, the part of the picture that is seen, and `uStage`. `STAGE` is the size of the picture, which is the same as before in one of the ordinary size.
- New: `hardToHit` takes the `sizes` of the views that are larger than the screen, and the `cast` and `floor` of the presentation, to look also at what follows somebody.
- Changed: a figure that has far to go in a wide place takes longer than a second and a half. Across one screen nothing has changed.

### Talk and scenes

- Changed: `lines` and `options` of a question, and the `text` of an answer, can be functions of the state. Tests that read them directly have to ask for that.
- New: `once` of an answer, for this talk or for good. `id` keeps it apart from another with the same words.
- New: `stay` of an answer goes back to the same question, and `into` goes into another conversation and comes back from it. `lines` of an answer are said after it.
- New: `silence` of a question tells what happens when nobody answers for a while. How much is left is seen, and the player can ask for no hurry.
- New: a question of a conversation needs no lines. `turn.talk` then gives the player a choice in the middle of anything.
- New: `saysAnswers` lets the hero say aloud what was chosen, and `givesOnlyAnswer` gives the only answer that is left by itself.
- New: a whole scene can be skipped. Everything in it still happens, and it can be read afterwards.
- New: `answersBeside` in `Presentation` puts three answers and more into two columns, so that they cover no faces.
- New: `textAt` in `Presentation` puts the lines into a box, over the head of whoever speaks, at the bottom, or shows only pictures. `speakers` gives colours and portraits, also for every mood.

### Things to read and to earn

- New: `papers`. `turn.read` opens something with pages, and the story goes on when it has been put away.
- New: `rewards` for what the player finds or does. They are the same in every game that is begun.
- New: `recap` in `Presentation` tells what has happened to somebody who comes back after half a day.

### Sounds

- New: `music` in `Presentation` tells what is played in each state. It is streamed, changes softly, goes on where it was or begins anew, and has a volume of its own.
- New: `bar` of a sound with music tells where it may go over into another: it waits for the end of the bar. `along` goes on from the same place in the tune, for the same music on other instruments.
- Fixed: `loops` that give another sound in every place, as in the example of `docs/sound.md`, did not get past TypeScript.
- Fixed: the sounds of a scene that is skipped were all heard at once. Now none of them is, and when a click cuts a cue short, only the first one after it.
- Fixed: on a slow computer the same tune on other instruments came in half a second late. It catches up while it can hardly be heard.
- Fixed: on a busy computer music could change beside the bar. It looks again where the tune is when the time is up.
- New: `voices` for lines. The mouth follows the voice, the text stays as long as it lasts, and everything else is quieter meanwhile. Whoever wants to can put away the text of what is heard.
- New: `steps` tells what the feet sound like on each ground. `lands` of a puppet tells when a foot comes down.
- New: `words` of a sound are shown whenever it is played, for those who do not hear it.

### Words

- New: `languages`. A text of the game is its own key in the table of a language. A name can have forms, and `phrase` puts names and numbers into a sentence so that every language bends them in its own way. The language changes in the middle of the game, and what is written from right to left stands that way.
- New: `like` of a language, for a dialect, plain words, or the same language in two countries. Such a variant needs only what is different in it, in its words and in its table.
- New: `view/words-fi.ts` has every word of the engine in Finnish, for `words` of a language.
- New: `tools/texts.mjs` collects every text of a game into the table of a language, in the order in which it belongs together and with who says it and where. What is translated stays when it is run again, a text that has changed shows how it was, and `--check` tells what is missing. `LANGUAGE=fi` in front of the play-through or `try` plays the game in that language. What is empty in a table is shown in the language of the game.
- New: a gap in a story can ask for a form of the word that is put there, `{lies:in}` in the line of the table.
- New: `paint` of a look gets the language of the player, for words that are drawn into a picture, and is asked again when the language changes. A test that calls `paint` itself has to give it all three: the state, the changes and `{ language, say }`. `inPictures` in `Presentation` has those words, for the tool. The places that the engine draws itself have their names in the language of the player.
- New: `explore` and `review` also hear what `turn.vary` says another time, and the reply to each single wrong word in a story with gaps. `each` gets the former as `others`. So `review` can find texts that are too long or said twice where it was silent before.
- New: whoever writes what to do can use any form of a name that the table has.
- New: `textsOf` and `untranslated` tell what is missing from a table. A `*`, a new line or a sign that is lost in a translation is told as well.
- New: `running.pretend` shows every text in strange letters and longer than it is, to find what does not fit.
- New: words of the engine that name a key follow the keys of the player.

### Fingers, keys and gamepads

- New: with a finger the first touch of a thing tells its name and the second does it. The player can turn that off. A finger that slides tells the names of what it comes to, one that rests on a thing is the right button, and one that rests on the ground makes the hero follow. A touch that misses a little still hits. A game has to change nothing.
- New: somebody who holds a phone upright is asked to turn it.
- New: the arrows go to the nearest thing in their direction, and two keys go through everything from left to right.
- New: a gamepad does everything that a keyboard does, and its stick walks.
- New in `tools/browser.mjs`: `touch`, `slide` and `rest`, with `touch: true` for `openGame`.

### Puzzles

- New: `puzzles` in the rules, and `turn.puzzle` opens one. There are eight kinds. `dials` are turned: numbers of a lock, levers, switches, also such that turn others with them. A `word` is written. `pieces` are carried or dragged to their `places`, and turned. `timing` stops something at the right moment. `gaps`, `keys` and `finds` are told of below. An `own` puzzle has the rules and the drawing of the game, in `puzzles` of the `Presentation`.
- New: a puzzle that is left stands as it was when the player comes back, also after a save. `turn.solved` tells whether it has been solved. One that has been solved can still be opened to look at it, and `turn.puzzle(id, true)` opens it as new, like a lock that somebody has shut again.
- New: after three tries in vain or two minutes a button goes past a puzzle. `patience` changes the numbers, `pass` the words and `passed` what happens then.
- New: everything in a puzzle can be done with clicks, a finger, the keyboard and a gamepad. A word can be put together from letters on the screen. Without a hurry, a thing that has to be stopped waits where it has to be stopped.
- New: `puzzleFaults` in `core/puzzle.ts` finds puzzles that can not be solved or are solved from the start, and `puzzlesTooSmall` in `view/targets.ts` finds parts that are too small. `explore` solves and passes them.
- New: `keys` for bells, pianos and rows of buttons. What has been played stands above them, the last tune can be heard again, and the number keys press them.
- New: `finds` for registers and telephones: any number of words that lead somewhere, and none that solves it. `others` does the same for the other kinds.
- New: every puzzle can open a conversation, and goes on when it is over.
- Fixed: a word is understood in the language of the player and in that of the game.

### What one knows

- New: `notes`, for what the player finds out and does not carry. `turn.note`, `turn.knows` and `turn.forget`. With the first of them a notebook appears beside the other buttons, and N opens it. `notebook` in `Presentation` gives its title and headings.
- New: people can be asked about notes with `ask` of a question, and shown carried things with `show`. `askAny` and `showAny` are the replies for the rest. Without them only what leads somewhere is offered.
- New: `conclusions`. Something follows from two notes that are put on each other in the notebook, by clicks or by dragging.
- New: puzzles with `gaps`: a story, or people without names, filled with words that have been found. `few` tells when no more than so many are wrong, `locks` confirms so many at a time.
- New: `signs` of an unknown writing stand in any text as `<name>`. The player writes a guess below each of them, and a puzzle with gaps tells when they are right.
- New: `duel` and `testimony` in `core/bouts.ts` write whole conversations: a quarrel that is won with what was learned from others, and a witness who lies.
- New: `turn.mark` and `turn.rewind` go back to before a mistake. What was found out stays.
- New: `levels` for how hard the game is, chosen before it begins.
- New: `when` of a verb, for what only somebody who is along can do.
- New: `textAt: 'column'` keeps the earlier lines of a conversation in sight, at the edge of the picture.
- New: `noteFaults` in `core/notes.ts` finds what does not exist or leads nowhere, and `aside` of `explore` names facts that nothing depends on, so that it has less to go through.
- Changed: an answer of a conversation is at least 44 pixels high also with a mouse. Before, that was so only with a finger.

### Writing what to do

- New: with `typing` in `Presentation` the player can write what to do: "use the key on the door", "look at the lamp". It is another way beside the clicks and does the same things. `also` gives other names to a place, a thing or a verb. A word that nobody knows gets an answer that says which word it was.

### For whoever makes the game

- The engine has a new folder, `starter/`, that a game does not use. It is left out of a build by itself.
- New: whatever has no picture is drawn by the engine, from the areas, the names and the bodies in the game: places, figures, carried things. `arts` can be left out altogether, `paint` of an art can return nothing for a place that is not painted yet, and `bodies` tells how those are built who have no drawings. `running.drafts`, the panel behind F2 and the play-through tell what is still drawn so.
- New: `tools/new-game.mjs` begins a game from `starter/`: a small story in two places that can be played at once, with tests, a plan to fill in and a CLAUDE.md.
- New: `tools/publish.mjs` puts any game on GitHub Pages, and refuses what has not been pushed, words that must not be there, and paths of a computer.
- New: `missingInBody` in `core/body.ts` tells which moves and drawings a body lacks.
- Changed: a figure that is put on the screen in a move that stays, such as sitting, is already sitting. Before it sat down first.
- New: F2 opens a panel while the game is being made. It goes anywhere, gives and takes things, changes facts, opens talks and puzzles, plays sounds and shows, draws everything that can be clicked and walked on, and pretends another language. A finished game has none of it: the build leaves it out.
- New: `node src/engine/tools/art.mjs sources` and `cut` make the pictures of a game in any style, from `art/plan.ts`. The engine draws the places, the people in all their positions and the things in simple shapes, somebody paints over them, and the tool cuts them out and compares them with the plan. `tools/art/paint.py` paints them with a free model on an ordinary computer. `painted` in `view/painted.ts` makes a look out of what was cut, and `iconsOf` the pictures of carried things. [docs/art.md](docs/art.md) tells how.
- New: figures drawn frame by frame with all moods and mouths. `shotsOf`, `facesOf` and `filmed` in `core/film.ts` make them from the positions of a figure with joints. The head is drawn apart and goes on the body in every position: a drawing can tell with `holds` where a part that hangs on it is. In a pose, `adds` chooses a more exact drawing: `rest` with `cross` and `a` is `rest~cross~a`, and what nobody has drawn is seen without the last word.
- New: somebody who is painted frame by frame stays the same down to the last button. Every position is painted whole, beside a finished one, from a drawing that shows every detail, and `details` of a film names them. Every face is painted from the same head. `cut` turns each part of all positions upright, lays them side by side and tells where one has lost something or has something of its own. This is rule V1 in [docs/game-design.md](docs/game-design.md). `bare` is for animals. `art.mjs see` shows a figure in any position while it is being drawn, and `art.mjs again` puts a painting aside to have another one. `sources` tells when the words name something that is not to be there, because painters paint it. With `made` the painter is told what somebody is made of who is not of flesh and blood.
- New: `cover` in the presentation puts a picture, or a place of the game with whoever is in it, behind the opening screen. What one came for stands first, and the settings are one click away. `words` tells on which side the text is. Without it the opening screen is as before.
- New: `ending` in the presentation is the last page. It comes when the story is `over` and the last line has been read. `credits` tells who has made the game, under the ending and on the opening screen. A game without them is as before.
- New: `node src/engine/tools/sound.mjs` makes the sounds and the music of a game out of a plan, `art/sounds.ts`, as loud as they should be, in the two formats that browsers need, with a page on which one can listen to all of them. Needs `ffmpeg`. [docs/sound.md](docs/sound.md) tells how. For a draft it calculates them: about fifty ready sounds are in `core/sounds.ts`, the pieces for others in `core/synth.ts`, and tunes are written as text for the instruments in `core/tune.ts`.
- New: the sounds of a game are recordings. In `art/sounds.ts` a sound `is` a recording with its page, maker and licence, `cuts` take single steps out of a walk, and `overlap` makes a background that goes round. `tools/sound.mjs` loads them, refuses licences with which a game can not be sold or changed, and writes `SOURCES.md`. What is calculated is a `draft` until the recording is there. `tools/find-sound.mjs` looks through Freesound (as FSD50K), Wikimedia Commons and Incompetech, and `soundCredits` gives the lines for the last page. With `--hear` both tools listen, by a free model: the one puts the best recording first, and the other names the sounds of the game that do not sound like their words or are badly recorded. `--moments` finds the single steps of a walk.
- New: people kneel, lie down and sleep, and animals sleep. Animals speak with their jaws: `talk` of a puppet can have `turns`. `beast(BEASTS.dragon)`, or any other animal with `wings`, flies.
- New: `missingOnStage` in `view/staged.ts` compares the rules with the presentation: who is to be clicked and is not there, cues and sounds that nobody has made, moves that a body does not have, places where the hero can not stand. `new-game` puts it into the tests of a new game.
- New: `colours` in `Presentation` for the figures that the engine still draws itself.
- New: `npm run playtest` names the faces that a text or the answers of a talk lie over.
- Fixed: somebody who joins the others while the player is in the place is seen at once also when the engine draws them. Of two figures the one in front is clicked. `npm run review` knows what is said as a talk ends, and `npm run playtest` no longer takes a shadow for text that does not fit, or the last page for something in the way.
- New: `riding(person(), beast(...))` in `core/ride.ts` is somebody on a horse or on any other animal: it goes as the animal goes, and points, waves, feels and speaks as the rider does. Animals can rear up: `rears`.
- New: a skill for Claude, `.claude/skills/book-to-adventure`, that begins the way from a book to a game.
- New: `record` in `Presentation`, for a version that others try out. What a player does is written down on their own computer and sent nowhere. The opening screen says so, and in the settings the player can write a remark and save it all as a file. `node src/engine/tools/record.mjs src/game/game.ts played.json ...` plays the files once more by the rules and tells where people got stuck, what they tried there, how long each problem took, and where they clicked on nothing.
- New in the panel behind F2: `in grey` and `out of focus` show whether what matters stands out by light and shape, or only by its colour.
- New: `situations` in the rules are places in the story by name. `?begin=` and the name in the address begin from there, `situation` does the same in a test, and the panel copies the one that is on the screen as code.
- New in `tools/browser.mjs`: `type`.
- Fixed: when a run of `tools/browser.mjs` is stopped or reaches a time limit, its browsers do not go on without it.
- New: `over` in the rules tells where the story ends. `explore` uses it as the goal when it gets none.
- New: `node src/engine/tools/review.mjs src/game/game.ts chart.md` reads a whole game by playing it in every order. It draws the puzzle chart, and tells what is never used, where nobody comes to the end, which texts are too long, said twice or missing, where there is no hint, and how many tries end in the same reply. `core/review.ts` and `core/chart.ts` do the same in a test.
- New: `node src/engine/tools/playthrough.mjs src/game/game.ts screenshots` plays any game to its end on the screen, with a mouse. After everything it does it compares the screen with the rules, looks whether everything can be hit and read, and takes a picture of every place. A game no longer has to write its own.
- New: bodies that can already move. `person`, `beast` and `bird` in `core/person.ts` and `core/animals.ts` give the joints and the moves of somebody of any size and shape: people from three sides, also in a gown, animals on four legs, and birds. The feet stay where they stand, however long the legs are. `dressed` in `view/plain.ts` gives them their drawings, and `plain` draws them in flat colours until a game has its own.
- New: `acts` of `person()` for what only this one does: a yawn, a salute, a deeper bow than everybody's. And `feels` for the moods that only this one has. `feelings` in the plan of a painted look tells the painter how such a mood looks.
- New: `room` of a bone lets a drawing stick out of its box: a nose, a hat, a bag. `eachBone` in `core/body.ts` changes the bones of a body from every side.
- New: a part of a puppet has `turn`, how it is turned when nothing bends it, and a move has `flows`, for one that does not stop at each of its positions.
- New: `stamp` in `view/plain.ts` draws a figure in one position onto any canvas, for a portrait or a sheet.
- New: `tools/try.mjs`, `npm run try` in a new game. It does single things with the mouse, told on the command line, and writes down everything that is said.
- New: `review` tells how long the text takes, on the shortest way and with a look at everything beside it, and where the replies are that many things share. `core/length.ts` does the first in a test.
- New: `leave` of `explore` for what is not to be tried. If there are too many states, the error names what makes the most of them.
- Changed: `playthrough.mjs` solves the puzzles of a game where a way through them is known, instead of passing them by, and names those that it has not solved.
- New: what somebody wears has a dashed frame as long as the place is drawn by the engine, and lines without a box get one.
- Fixed: a hotspot on somebody who stands half outside the picture is measured by what is left of it. The second button of the last page is large enough. `heard` in `tools/browser.mjs` misses no line that is clicked away at once.

### Saves and settings

- New: `saves` in `Presentation` gives places to save in, with a picture and a title. A save can be written into a file and opened from one, also in a game without places.
- New: the way back to the opening screen, and the whole screen.
- New: a word when the browser does not let the game save.
- New: settings for how long a text stays, a dark background behind every text, letters twice as large, no hurry, and the keys.

### Mended

- Fixed: a reply no longer covers the things of a player who carries more than three.
- Fixed: a keyboard player who has done something with a carried thing goes on from the same thing.
- Fixed: somebody who moves the text on with many clicks or keys no longer starts something new with the one that comes just after the last text.
- Fixed: on a slow computer a line is seen for a third of a second before a click can move it on. Before, the time was counted from when it was written and not from when it was seen.
- Fixed: a browser that lets a page keep nothing, for example with all cookies forbidden, no longer stops the game before it begins. It can be played, and is forgotten when the page is closed.
- Fixed: a cue that breaks off with an error no longer takes the rest of the scene with it. The error is in the console.
- Fixed: two clicks on Start while the sounds were loading began the game twice. If the pictures can not be loaded the opening screen says so, and Start can be tried again. A game waits at most fifteen seconds for its sounds.
- Fixed: a click cuts short all that is going on in a cue, and not only what began last. The camera, `repaint` and `darken` of the picture belong to it as well.
- Fixed: when a picture changed while the one before was still coming, the old one could stay on top.
- Fixed: whoever takes something in the hand on the way, and clicks the same place again, uses it there. Before, the click only made the hero faster.
- Fixed: what happens by itself while the button is down no longer takes the click away, nor the place of somebody who plays with the keyboard.
- Fixed: the button that skips a scene and the messages stand below the button of the looks, not on it, so that looks can be compared in the middle of a scene.
- Fixed: when a cue shakes the picture with `picture.shake`, people and layers go up and down with it, and not against it.
- Fixed: music that was still loading when the page was hidden stayed silent afterwards.
- Changed: `silent` of `explore` tells also of what says nothing and changes nothing although the screen is drawn again for it. A test of a game that found nothing before can now find something.

## v0.4.0 (28 December 2026)

What happens to carried things is seen in the inventory, and only things that are meant for each other can be used on each other.

- Changed: a carried item can be used on another only when one of them names the other in `use`. A click on any other item takes that one in the hand, and the label beside the cursor offers nothing. `combineAnything` is gone. A game that has it has to take it away, and nothing else.
- New: a picture in `icons` can be a function of the state, like the name of an item. A bitten apple looks bitten, and the change draws the eye to it.
- Fixed: something new in the inventory comes in to the end. Before, the movement broke off when the text was over.

## v0.3.1 (28 December 2026)

- Fixed: when some parts of a figure showed nothing, those that had come later in its list could stay in the wrong order, and a leg that is in front was drawn behind.
- Fixed: `painted` loaded Phaser, so a test of a game that looked at its presentation failed without a browser. `plainLook` and the types of a look are in `view/look.ts`, and can still be had from `view/picture.ts`.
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
