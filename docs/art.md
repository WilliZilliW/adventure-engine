# Pictures in any style

How the places, people and things of a game are drawn, and how they get into it. The guide [from-a-book.md](from-a-book.md) says when. The rules for what a picture must do for the player are in [game-design.md](game-design.md) and [interface.md](interface.md).

A game needs no picture to begin with. The engine draws whatever is missing, from the areas and names in the rules, and the game can be played. Pictures come in one at a time.

## Which way suits which style

| Way | Good for | Costs |
|---|---|---|
| **Painted over**: you draw the place or the person in simple shapes with code, a free model paints over it, a tool cuts it out | Gouache, watercolour, oil, coloured pencil, ink, classic animation | A few minutes for each picture on an ordinary computer. The painter does not always obey |
| **Drawn by code** | Flat shapes, silhouettes, shadow play, paper cuts, thick outlines, pixels | Every line is work. Looks poor when it tries to be a painting |
| **Cut out of old prints and paintings** | Engraving, collage, old photographs | Searching. The licence of each one has to be found and written down |
| **Drawn by a person** | Everything | Their time. Give them the same drawings that the painter gets, and the same tool cuts them out |

They can be mixed, but not in one picture without a reason: people and places have to look as if the same hand had made them.

Figures move in one of two ways:

- **From parts with joints**, like a puppet of paper. One set of parts does every movement softly. It is the right way for collage, cut paper, silhouettes and anything that may look like a puppet. A painted figure made so looks like a wooden doll.
- **Frame by frame**, a whole drawing for every position, as in classic animation. This is the way for painted people. It takes one or two sheets for each person, and only what was drawn can be done.

Both need the same body in `bodies`: with joints it moves by itself, and frame by frame it shows the painter the positions. So a game changes from one to the other without touching its rules.

## Painted over, step by step

### 1. The plan

`art/plan.ts` in the game says what is painted. `view/art-plan.ts` describes every field.

```ts
export const plan: ArtPlan = {
  folder: 'art/gouache',          // the work: sources, paintings and pages to look at
  out: 'public/art/gouache',      // the finished pictures
  cut: 'src/show/gouache.json',   // where everything lies in them
  bleed: [48, 32],                // so much more is painted round a place, for the edges of the paper
  style: 'a hand-painted gouache picture with ...',
  figures,                        // the same bodies as in the game, dressed in simple colours
  places: { mill: { words: '...', draw: [...], layers: [...], things: { horseshoe: { ... } } } },
  films: { hero: { words: '...', moves: { walk: 8, points: 2 }, moods: ['glad', 'cross'], mouths: ['a', 'o'] } },
  items: { needle: { words: '...', paint: [...] } },
};
```

- **`style`** is the same for every picture: with what it is painted, how the lines and the edges are, how much detail there is. The light goes into `light`. Name materials and qualities, never a living artist or a studio.
- **`draw`** is the place in simple shapes, 1920 x 1080 or larger. It decides everything that matters for the game: where things are, how large they are, what is light and what is dark. Draw every thing that can be clicked, and nothing that looks as if it could be and can not. Where faces have to be, so that no text lies over them, is told in stage 7 of the guide. The painter adds leaves, stones and light by itself.
- **`words`** tell what kind of place it is, what it is made of, and what must stay empty. They do not list what stands in it: what is drawn and told as well is painted twice. See [the words that work](#the-words-that-work).
- **`bleed`**, such as `[48, 32]`, makes the sheet of every place wider than the picture, as a printer does. A painter in watercolour leaves the edges of the sheet white and ragged, whatever one asks for (three wordings, six paintings), and with this they stay outside. The drawing goes on there as in a mirror, and nothing of it is used. A painter of whole pictures also moves everything by a few pixels, always about the same way. The engine measures that and lays the painting back on its drawing, and with `bleed` there is something to fill the edge with.
- **`layers`** stand in front of people. They are cut out of the same painting, with the outline that you draw.
- **`things`** come and go: what can be taken, a door that opens. The place is painted without them. Name them like their hotspots, and they are seen as long as the hotspot can be clicked. With `waits: true` one is on no sheet yet, and the game shows it as it is drawn: for people and animals in a place whose drawing somebody has to agree to first. With `enlarged: 6` one is painted six times as large, on a sheet that shows only what is round it, and `cut` makes it small again: for what is far away or tiny, such as sheep in a valley. With `alone: true` one has a sheet to itself. With `like: 'paintings/place-suit.webp'` the painter gets the finished painting of the same thing from near by as a second picture, and paints the small one like the large one. Give one a `foot` if somebody can stand behind it. `cut` compares each with the painting of its place: what is the same in both is left out, a shadow comes along, and of thin smoke with a `foot` only its own colour. They are laid in the order of the plan: what hangs before a curtain is written after it.
- **`after`** is for a place that is seen at another hour, or after something has happened there. `after: { place: 'mill' }` paints it over the finished painting of the mill, in the light of its own drawing, and draws into it only what is different. So it is seen to be the same place. Under another sky `stays` covers what keeps its painting, the ground and the houses, and everything else comes from the drawing. `anew` covers what has gone, come or changed: most of that is found without it, but not in the dark. A strong light, such as a fire by night, is easily taken for something else, and then smooth patches of the drawing lie in the painting: with `only: true` nothing is drawn but what is under `anew`. Put as little there as can be: for a window in the evening the sky, and not the hill under it. A small brown hill drawn before a brown evening sky lost its cave in five versions of eight, while the hill of the day in the light of the evening was the same hill. Paint the hour first that shows the most, and that is broad daylight.
- **`light`** of the plan falls on the places. People and loose things are painted in even light, because they go from one place to the next.
- **`paper`** is what people and loose things lie on. Whatever has the same colour is cut away with it, so white clothes ask for a darker paper. `sources` warns about it.
- **`films`** are people frame by frame. A walk has eight drawings, a gesture two or three, whatever is held one. The head is painted apart, once for every mood with a shut mouth, with every one of the `mouths` and with shut eyes, and goes on the body in every position. So somebody can be cross and speak in the middle of a step. Every face is a small picture of its own, a minute or two each: a painter who gets several at once mixes them up. From the front and from behind there is one face.

### The drawing of a figure

What is wrong in the drawing is wrong in every painting. More is won here than with better words or another seed. Learned with the first figure that was painted with care, on 29 December 2026.

**The first drawing**, seen to work in finished paintings:

- **A list of marks comes first**, in three levels. *Must*: what the story, a text or a puzzle speaks of. *Mark*: what somebody is known by when they are small in the picture. *Free*: everything else, which the painter decides. The words, the drawing and the comparison are all made from this one list. It also says which hand somebody uses: the right one without a reason for the left.
- **The drawing is bare.** For every line ask: does the story need it, is somebody known by it, or does one see by it how the figure is turned? If none of the three, it goes out. Stitches that nobody needed cost seven paintings.
- **The words neither ask for more details nor forbid them**, also not with a hidden "only", "plain" or "smooth". What the painter adds is welcome. In the painting that is chosen it becomes a mark, and from then on it is the same in every position.
- **From the side the whole figure is turned 30 to 45 degrees towards the player**, at the same angle in every position. The chest, both shoulders and both eyes are seen, the farther eye is narrower, nose and mouth lie inside the face, the far cheek is seen beyond them, and only the nearer ear. Eyes from the front with a nose from the side make a face that nobody has.
- **The drawing alone does not keep the head turned.** "Facing right" brings a pure profile. "A three-quarter view turned towards the right", with what is seen of the face, keeps it. Say it for every head apart, also "a front view, with both ears seen" and "straight from behind", or those turn as well.
- **Somebody who has not made the drawing judges it before it is painted**: another agent that gets the drawing, the list and the rules, and not your opinion. It measures lengths, joints, hands, the turn and the place of every mark. Mend, and let it look again. In a game where the maker wants to approve, they see it after that and before the painting.
- **One fault in a painting that is right otherwise**: paint the whole page once more from itself and tell only that one thing. Everything else stayed in seven of seven. Do it once and not again and again, because the colours drift.
- **A number has to be drawn.** "Two short rows" gave one, three or a long one.
- **An age is painted older than it is told, and gloomy.** "About sixty, lean and quiet, with a lined brown face" was eighty and bitter in all eight. Say ten years less, no word for wrinkles, and what one sees in the face: calm, kind, about to laugh. Lay the people of one family side by side before one of them is chosen.
- **What hangs under a belt is told with what it is and where it ends.** A shirt "down to the thighs" became short trousers over long ones in six of eight, in their colour. The painter knows a shirt that is tucked in. "A tunic that hangs in soft folds over the breeches" says what it is.
- **Natural is better than exact.** From the front a head may be turned a little, and a hand may hang before a part of a pocket. A mark has to be recognised, not to lie free. **What a hand, a lap or a fold hides naturally need not be seen**, in no position, and a judge does not call it a fault. A pocket is only wrong where it is in another place, looks different or is there twice.

**The positions**, seen to work in finished paintings of eight steps to each side, four from the front, four from behind and somebody sitting:

- **All positions come out of one doll with a body**, in three dimensions, with the proportions of the painting that was chosen. Drawings that were put together out of flat pieces were turned down: a pocket jumped from step to step, and somebody who sat did not look like sitting. With a doll a position is told by where the hips, the feet and the hands are, and knees and elbows follow from the length of the limbs. The side, the front, the back and the other side are the same doll seen from another place, so nothing is turned over. The paintings keep to it: 96 to 98 per cent of a figure lies inside the outline of its doll.
- **A mark is fastened to the doll**, the pocket to the cloth over the hip, and it is measured in every position that it stays there. When somebody sits the cloth is pushed together in the lap, and what stands in the pocket looks up before the belly.
- **A position is chosen so that it is read at first sight and looks natural.** Try two or three. Leaning on one hand, with one leg stretched out and one knee up, was read at once from both sides. No position is bent so that a mark is seen: a pocket may be hidden in the lap.
- **A step goes partly towards us in the turned view and looks shorter there.** Make it about a quarter longer than from the side, and let the hips come down as far as both legs reach.
- **Look at it moving**, the drawings as well as the paintings. Lay the steps of a walk one after the other into a small moving picture: whatever jumps is seen at once.
- **The doll is mended by the painting that was chosen**, before the positions are painted. What is wrong in it comes back: a collar in one piece, a tuft that stood up too far, sharp corners of a pocket, and a bit of hair under the ear that became an earring.
- **The hands of the doll have fingers and a thumb, and show their breadth from both sides.** A hand without lines is painted as a mitten, and the farther one, of which only the edge was seen, as one long finger. The thumb looks ahead and a little inwards.
- **What is stiff stays stiff.** A pocket that went along with every fold of the cloth was a narrow strip in one step and twice as broad in the next one, and so it was painted. It lies flat over the thigh now and has one shape in every step. The cloth is held out behind it: where one leg was far back the pocket hung before the smock in the air, and all four paintings showed a bag beside the hip.
- **Where two boots overlap, the lifted one comes out behind.** A painter takes the foot that stands lower on the page for the nearer one, and paints it in front, whatever the drawing says. In one step of the walk no painting out of 17 had the legs right. So a step is drawn so that the lifted boot is clear of the other one: a little further ahead, and the fault has no place to come from. Drawn like that, the legs were right in 57 paintings out of 64.

**The doll of the engine** is that one. `core/doll.ts` has the bones, the eight steps of a walk, standing and sitting on the ground, `core/doll-wear.ts` a face, short hair, hands, sleeves, a smock, a pocket with something in it, breeches with stockings and boots, and a round collar, and `core/doll-look.ts` looks at it from any side. A figure is a list of what it wears, with its own colours and sizes:

```ts
export const ann: DollOf = {
  build: CHILD,                                        // or your own: heights and widths in centimetres
  dressed: (bones, now) => {
    const worn = smock(bones, { colour: '#6d8fa6' });
    return [
      worn.part,
      face(bones, { skin: '#c98f6b', eyes: '#2d2019', brows: '#33261f', lips: '#8f4a40' }, now),
      ...pocket(bones, worn, { holds: { id: 'tile', colour: '#e2b83c' } }),
      // legs, sleeves, hands, hair, collar
    ];
  },
};
figures: { ann: dollFigure({ ...ann, tall: 280, moves: { sits: { ms: 1000, loop: true, stances: [sitsOnTheGround(CHILD)] } } }) },
films: { ann: { words, details, face, moves: { walk: 8, sits: 1 }, mouths: ['a', 'o'], sides: { front: 4, back: 4 }, each: 2 } },
```

`dollFigure` (`view/doll.ts`) makes a figure for the plan out of it, with all four sides, every feeling and the mouths. `each: 2` in the film puts two positions on a page beside the finished figure, all seen from one side. A stance is written by hand: where the hips, the ankles and the wrists are.

**Grown-ups** have a build and a head of their own in `core/doll-grown.ts`, because a child made larger is a giant child: the eyes are in the middle of the head and not below it, chin and nose are longer, and the whole is seven and a half heads high. `sized(GROWN, 170, 0.9)` is somebody of 170 centimetres with narrow shoulders. There are five kinds of hair, a beard, plaits and a linen cap, and `core/doll-hats.ts` has a hat with a brim and a soft cap. `core/doll-clothes.ts` has a long dress with an apron, a shirt with a belt, a waistcoat or an apron, breeches in high boots, rolled sleeves and shoes, and `core/doll-armour.ts` plain steel, what is worn over it, a closed hand and a long spear.

**Animals** are told by `beastFigure` (`view/doll.ts`) with every position as a whole: `positions: { rest: () => …, 'walk-1': () => … }`. `core/doll-beast.ts` has a horse with or without a saddle that stands, walks and runs, and a hen. Any other animal is a list of parts of the game's own, put together by `beastly`. An animal that is long needs `deep`, and one that is only ever seen from one side gets `sides: []` and is painted from there alone. A rider is a person whose hips are on the saddle, in one list with the horse.

What drawing ten of them has taught:

- **Tell all of them in centimetres, and let the game make as many units of one centimetre for everybody.** Then a hen, a horse and a child are as large beside each other as they are.
- **No leg comes through cloth.** A skirt or a shirt that hangs still while the thigh goes ahead shows a leg before it. The cloth is pushed by the thigh, and falls straight from there.
- **Parts of one skin get the same word in `one`**, and no line is drawn between them. With a line where the arm goes over into the hand, it wears a glove.
- **The neck is darker than the face** (`shade`). From the front nothing else tells where the chin ends, and the face looks long and heavy.
- **Of four legs, all four are seen.** The farther ones go a little ahead or behind, also while the animal stands, and in a run the farther side leads.
- **Nothing goes over a face**, in no position and to neither side. A spear that stands upright in the right hand is beside the face when its owner looks to the left, and across it when they look to the right. It leans outwards while they wait, and forward while they ride.
- **The words count no eyes of an animal.** The farther one of a hen or a horse is behind its head. `bare: true` in the film sees to it, and `made` says what is painted instead of muscles: `soft layered feathers`.
- **The thigh and the shoulder of an animal go over into its body.** With a line all round them they were painted as two shiny balls on its side, in all eight versions. They get the word of the body in `one` and small `folds`, so that only the edges are drawn that stand before something: the back of the elbow, the rump, the toes.
- **What stands between two ears is a horn**, also when it was meant as the first plate of a row down the back. Such a row begins at the nape, keeps the same distance along the skin, also inside a bend, and leaves out the hollow where a neck rises.
- **A lid that is higher outside than at the nose is a frown.** For somebody kind it is the other way round.
- **Whoever judges the first eight is asked what is wrong in all of them.** That is in the drawing. Mend it and paint them again before anything else is painted from the best one: the first sheet goes into every other one.
- **Look at each part alone before the whole**, as with the things of a place: a mane that lies on the neck, a beard that is open round the mouth, a tail in one bow.

`tests/room/doll.ts` has a child, three grown-ups, a horse and a hen, and `tests/room/dolls.html?who=weaver,cob` shows them. What they can not do yet: there are no coats or cloaks, no trousers over shoes, and nobody runs or climbs stairs.

**A crowd, and whoever only sits in a place,** belongs to the picture of that place and is a thing of it, not a figure. `standIn` (`view/doll-place.ts`) draws a doll into the drawing of a place, and `core/doll-stances.ts` has people who hug their knees, who sit in wide skirts and who cheer. `tests/room/dolls.html?onlookers` shows them.

- **They are the same dolls as everybody else, and as large as somebody is who stands there.** Tell in one line how many units a centimetre has at each height of the ground, and draw everybody by it. Flat people beside dolls look like cardboard.
- **Put them in rows, and look at every face.** Draw the place with everybody of that scene in it: a raised arm or a hat in the front row hides more than one thinks. The faces are what the picture is about.
- **Not more than four to eight on a sheet, enlarged so that a face is 45 pixels wide or more.** A crowd on its feet is as high as two rows: each row is a thing of its own.
- **What changes on somebody is a thing of its own.** A hat that another one wears later is drawn alone (`only`), and the head under it is painted bare. Painted twice, the whole crowd would be other people the second time.
- **The hen on the table is the hen of the yard.** An animal or a person who is a figure elsewhere is drawn from the same doll.

**The game shows a doll that nobody has painted yet**, with few pixels, so that it can be played meanwhile. Even so a look at one takes a moment, and at whoever is made of many pieces a second or more. When everybody is painted no doll is drawn any more.

**How a position is painted.** One page has the finished figure on the left, cut out of the painting that was chosen and seen from the same side, and on the right the doll in one position or in two. Two on a page are as good as one, and half the time. Somebody narrow, as a woman in a long dress is, gets `each: 3` at the same size. For whoever is so long that two of them on a page are small, a horse with a rider or a dragon, `wide: true` makes the page as wide as it takes.

- **Three or more equal animals on a page are called a flock** (`flock: 'a flock of equal hens'`). With the words for one finished figure and its drawings the painter took the page for a lesson in painting: a hen as bare lines, one half coloured, one finished. It was so with six and with three on a page, on paper and on green, in 24 paintings out of 24. Called a flock, "every one of them complete and in the same full colours", all were finished in eight out of eight. A large animal needs it too: of a horse with two steps beside it all three were finished in two paintings out of eight, and as `a group of equal white horses` eight out of eight, and the horses were more alike. For people it did not work, and brought girls that nobody had drawn: they keep the words for one finished figure. A man on a horse is no such case: as `a group of equal knights on equal white horses` all pages were finished in 24 versions out of 24. The hair turned grey in some of them, which does no harm to somebody who has the head of another painting.
- **Ask for the drawing to be painted over**: "Paint over the drawing, so that it becomes the same living boy, by the same hand", and what is drawn "stays exactly where it is drawn, at the same angle and of the same length". "The position is that of the drawing" gave a third leg, a third arm and a wandering pocket, six times out of six.
- **No sheet has much empty paper below the drawing.** A badger on its four feet, drawn small at the top of an ordinary sheet, stood upright on two in all eight paintings: the painter filled the page. `sources` draws a small animal as large as the sheet allows, and makes the sheet of a long low one only as high as it takes. The same with a stout landlady who did not fill the height: under a skirt that reaches the floor she got bare legs, four times out of four, also when the words said that there were none. So the first sheet of a figure is as high as the figure.
- **What is empty is seen to be empty in the drawing.** A suit without anybody in it, with sleeves that ended in round stumps, was painted with hands each time, and "no hands" in the words only made them surer. Say and draw what is there instead: the dark open ends of the sleeves, and the dark open collar. What is small and matters, such as five labels on that suit, is drawn larger than it would be: of five small ones a painter keeps one or two.
- **The finished figure stands on the same page, never on a picture of its own.** A dragon was given as a drawing and, as a second picture, as its finished painting. Seven paintings out of eight laid the finished one over the drawing: two necks, and no scarf. On one wide page the drawing was kept in both paintings.
- **What is put on is painted over the finished figure** (`dressed` in the plan): only the scarf is drawn on it, and only the scarf is asked for. Whoever paints it changes the colours of everything else a little: the blue dragon came back grey, with a cream belly instead of a green one. So the tool takes the scarf out of the painting and nothing else, and the animal under it is the same to every scale. Beside a finished figure without the scarf the drawn red one was painted yellow, like the spikes. Whoever wears it in other positions is painted beside the one who wears it already.
- **Do not describe a movement that is drawn.** "The right arm swings ahead" is painted as every walk that the painter knows. For somebody who sits a description helped.
- **What is hidden in a position is not named there.** The pocket is hidden when he sits, and whoever heard of it sewed one on the chest.
- **What is seen in a view is named there, every mark of it.** The words for the front had forgotten the brown eyes, and they were grey in five paintings out of five. With the words they were brown in all.
- **What the finished figure shows need not be told if it is no mark.** "A line of stitching along the edge of the collar" sewed stitches on the pocket and the hem too.
- **A hand whose arm is hidden behind the body gets an arm of its own** in about every second painting, whatever the words are. Paint such a position more often, and look at each.
- **The standing is painted once more, like the steps.** The first painting decides who somebody is, but it was made before all others, and its collar was whiter, rounder and shallower than the one that is painted over the doll: it jumped with every first step. With `each` the sheets have the standing as `rest-again`, beside the finished one. In the game it takes the place of the first painting, which is still needed for the head and the colours.
- **No position stands alone beside the finished one.** The painter filled the empty third of the sheet with a second figure, or with a ghost of the first. `sources` fills such a gap with positions that are there already.
- **What is worn on the front is only told for the sides from which it is seen** (`seen: ['side', 'front', 'other']`): a tie, a waistcoat, lapels, a shirt front. A painter who heard of a tie painted it on the back of the jacket, in all eight versions.
- **A blank sheet is not called a newspaper.** “A proof of a front page on a board” came with headlines, columns and portraits of the painter's own in five of five paintings, and the letters of the drawing were laid on top of them. Say what is seen: “a large blank sheet of cream paper with a few short grey strokes along its edges”. So it is with a stamp “with a king on it”, which got a throne: “the plain side view of a king's head in an oval”.
- **The words name only what is to be seen, and where it is not misunderstood.** The painter paints whatever they name, also what they say is not there: “a suit without anybody in it” had a man in it in two paintings of two, and when the suit was left out of the words of the room, in none of three. Nor does a thing stay where it was told: “a palm” in a pot indoors put palms outside the window of an English house in three of three. Call it a house plant, and say what grows outside.
- **Beginning from the drawing under noise (image to image) does not work with few steps**: the doll stays a doll.

**How the best ones are chosen.** Paint eight versions of each page or more, and judge of each only what the game will use of it. Decided by the maker on 30 December 2026. The rest is cut away or taken from another painting, so a fault there is no reason to turn a version down, and praise for it is none to take it:

| Painting | What the game uses | What does not count |
|---|---|---|
| The first sheet of a figure | All of each figure: the heads are used, and everything else is painted beside it | The paper, stains, the shadow on the ground |
| A sheet of positions, of a figure with faces | The body from the collar down, with hands and feet, in the positions that are chosen | The heads, hair and faces: `cut` puts the calm head there. The finished figure at the side. A position that is taken from another version. The paper and the shadow |
| The same, of a figure without faces | The whole figure in the positions that are chosen | The finished figure at the side, the paper and the shadow |
| A face with shut eyes | The brows and the eyes, with the skin round them | The mouth, the nose, hair, ears, the outline, the clothes |
| A face that speaks | The mouth and the skin round it | The eyes, hair, ears, the outline, the clothes |
| A mood | The brows, the eyes and the mouth | Hair, ears, the outline, the clothes |
| A thing that is carried | The thing itself | The paper and the shadow |
| A place | The whole picture | |

So look at the pictures that `cut` has made, beside their neighbours and in the size of the game, and not at the painted page. What does count although it is not used itself: a shadow or a paper that can not be told from the clothes, because the cut goes wrong there, and a face that is turned another way than the calm one, because its mouth does not fit. Then:

- **Measure first, then look.** What lies outside the doll is an arm too many or a figure that has moved, and a colour that is the colour of the paper has not been painted. A program finds both in a second. It does not find what follows.
- **Enlarge every head.** A dot under the ear, eyes of another colour and longer hair at the neck are not seen in the whole figure.
- **Lay every painting beside its own doll**, and not only beside the other paintings. A foot that should be lifted and stands on the ground looks right by itself.
- **Enlarge the legs twice, beside the drawing, in every version**, and look which one is in front where they pass each other. In the whole figure nobody sees it, and in the walk the legs change places. The first choice here was wrong, and it had been called right after a look at the whole figures.
- **Choose each position for itself, and not whole pages.** The legs are right in one version, and the arm in another. A position can come from a painting of its own of the same page: `paintings/film-ann-3~walk-4.webp`, or `film-ann-8~walk-2-back.webp` where a page is seen from behind. The others stay as they are in `film-ann-3.webp`. But look at it once more between its neighbours: a cloth that is glossy and yellow in two steps out of eight flashes once in every round, also when each of them is good by itself.
- **The head is the same in all of them** when the figure has faces: `cut` takes the one from the first painting, for each side. So hair and faces need not be compared from position to position, only the clothes, the hands and the feet.
- **Look at every figure on a dark ground too**, cut out and in the size of the game. Threads of light at the rim, paper in the loop of a bow or under an arm, a shadow that came along and a neck that ends before the collar are not seen on paper, and at night in the game they shine. Six faults were found like that in a figure that had been called ready on a light ground, and two more by somebody else after that: look at the nape in every step from behind, twice as large.
- **From behind, choose the version whose lifted boot shows its sole.** Many painters turn the boots outwards there, because those of the finished figure stand so, and then the boy walks like a duck.
- **Of versions that are equally right, take those that are alike.** A stitched line on the collar in steps 2 and 4, and none in 1 and 3, blinks with every step.
- **Somebody else judges the row before the maker sees it**, with the drawings beside the paintings, and is asked to say for each one whether it is in or out. Give the judge the pictures that have been cut out, and the table above, and tell which sides the game shows: whoever only stands behind a counter is never seen from behind, and the best painting was once turned down for a hand on their back. Here ten out of 26 went out that had seemed right.

### The drawing of a place

What is wrong here is painted too, and more finely: hair in a zigzag became a crown of thorns in eight paintings out of eight, boots like mittens stayed mittens, and sheep that were too large stayed too large. So a drawing is finished first, and only then does the painter get it. Learned with the first places that were painted with care, on 30 December 2026.

**One measure for everything.** Say in the plan how large a metre is: `metre: { eye: 357, at: [750, 231] }` is a room in which the eye of whoever looks is at the height of 357, and something a metre high that stands on the ground at the height of 750 is 231 units high. Everything on the same ground follows from that: it gets smaller evenly towards the height of the eye, and what stands on a line through it is as high as the eye. `npm run art -- see yard` puts sticks of a metre all over the place, with all its things, into `look/see.png`, and `see yard 640,700 key` puts one stick there, with only the key. Take the measure from the people of the game, because they walk in it, and then go through every thing with it:

- **How large is it in metres?** Look up what you do not know. A sheep is 1.1 m long, a seat 0.45 m high, a table 0.75, a door 2, a loaf 0.3, a helmet 0.3, a spear 3 m or more. What is wrong is nearly always too large, because one draws it for itself and wants to show it.
- **Does whoever lives there fit through the door?** The largest one too.
- **Is what is farther away smaller, and by as much as it should be?** Compare it with what stands beside it at the same distance: sheep with the cottage behind them, and not with the people in front.
- **Is it all seen from the same height?** What lies below the eye shows a little of its top, and the more the lower it is: a table under the eye of a man shows a narrow band, a rug much more. One table seen from above in a street seen from the side is the first thing that looks wrong, and a painter does not mend it.

If something has to be clicked and becomes too small, the hotspot may be larger than it, or it comes nearer. It does not grow.

**Look at every thing alone and enlarged,** four times as large, and ask what it is if one has not been told. A nosebag was a barrel, a badger had the eyelashes of a doll, a heap of straw was half a cake. What it is made of has to be seen: straws that slide down, whole leaves on a stalk, a sole and a heel.

**What a thing is has to be seen in its shape.** Six things that were clear to whoever drew them were painted as something else in nearly all of eight versions. After the drawing was mended they were right in all eight, with the same words:

| Drawn                                     | Painted                     | What mended it                                                                             |
| ----------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------ |
| the open half of a door, as a dark square | shut boards, once a window  | the leaf that stands open beside it, the thickness of the wall, something that lies inside |
| a rope as a smooth line with corners      | a pipe with a tap           | it hangs and sags, and its strands are seen                                                |
| the end of the rope in loops over a peg   | a basket                    | a round coil with the wall seen through the middle                                         |
| a cloth on a table as a straight strip    | a thick board               | folds, a hem, and corners that hang lower                                                  |
| smoke as an even pale haze                | a thin veil                 | billows that overlap, pale above and grey below, without an outline                        |
| smoke that hides the hearth               | a bright fire under it      | the opening is black, and what smokes lies in it: then nobody lights a fire                |

**What is tiny in its place is painted too large**, whatever the words say: `small and far off` did not help. Eight sheep of 30 units came back as large as the cottage beside them in all eight versions. With `enlarged: 6` they were right in seven out of eight, each in its place. Give it to everything that has to keep a shape or a number and is smaller than about 40 units.

**A thing is painted once more where the picture has room for it.** A curtain in a window was hung on the bare wall beside it as well, and a heap of straw was painted under everything that stood in the same grass, in nearly every version. On a sheet of its own, `enlarged` so that little is seen but its own spot, there is no room for a second one. What is too wide for that gets `alone: true`: it has the whole sheet for itself, and nothing beside it that the painter could take it for. Veils of haze became columns of smoke in all eight versions beside a heap that smoked.

**A thing is drawn in the light of its hour**, as dark as what is beside it, warm on the side of the lamp and cold on the other. A banner that was drawn in the cream of a day was the brightest spot of the night, brighter than the moon. The drawing alone is not enough: linen that the words call cream was painted cream, and a cloth in the evening as white and blue as at noon, in all eight versions. So the words tell the light as well, and `keep: 0.9` of the thing brings its broad colours back to those of the drawing, as it does for a place.

**A thing has the size of its like.** A bitten pie on a stone was nearly twice as large as the same pies on a table in another place, because each had been drawn for itself. Measure both against somebody who stands beside them.

**What lies on a thing or under it is drawn whole.** A cloth of which only a corner looked out from under a pot was painted under all of it, in all eight versions, and `cut` goes by the drawing: it would have ended in the middle.

When all versions have the same fault, the drawing has it, and more versions do not help. Mend the drawing and paint again.

**Then somebody else looks** who has not drawn it and is not told what has been mended: size, perspective, whether it is built rightly, whether it is recognised, what is ugly, what is not needed. Only then paint.

### Somebody stays the same

Every position is painted as a whole picture of its own. That gives natural shoulders, folds and hands. But whoever paints a figure thirty times paints thirty people: a pocket goes, a button comes, the nose grows (V1). This is what holds them together:

- **The drawing shows every detail that has to stay.** Whatever is not drawn is invented anew each time. So the body in `figures` is not only a coat and a head: it has each button, each pocket with its flap, the collar, the cuffs, the ears, the parting of the hair and the patch on the knee, in clear colours with a dark line round them. Each hangs on its part, so it is in the right place in every position by itself. Give `dressed` a function of your own that draws what `plain` draws and the details over it. Look at the drawing from every side with `npm run art -- see`: a book in a pocket that the sleeve covers from the side is painted away there. With several looks out of one drawing look at every figure in every one of them, because two parts that lie side by side may have become the same colour.
- **`details` of the film names them one by one**, with number, place and colour: `three brass buttons down the front of the jacket`. Only what is there belongs in it. `no pocket on the chest` brought a pocket on the chest, `plain smooth wool on the chest` says the same without naming one. `sources` tells when the words of a plan have such a trap in them. Say also of which garment something is, of which colour and how far it goes: `a cuff with one brass button at the end of each sleeve` was the cuff of the jacket as long as the arm hung down, and the white one of the shirt as soon as it was stretched out.
- **What covers a limb is told with where it begins, where it ends and its colour**, and so is what comes after it. `steel armour on the legs` and `boots up to the ankle` gave tall brown boots, or brown breeches under steel knees, in all of eight versions, although the drawing and the finished figure beside it showed something else. `grey steel armour on the whole legs from the hips down to the ankles` and `low brown leather boots that end at the ankle, under the grey steel of the shins` were right in six of the next eight.
- **What is not seen from every side is told with its sides**: `{ words: 'one square pocket with a button over the right hip', seen: ['side', 'front'] }`. A painter who only hears of the pocket sews one on the back as well.
- **Nobody who is painted is turned over.** Decided by the maker on 29 December 2026. A picture that is turned over has the pocket on the other hip, and whoever took the cup with the right hand takes it with the left one. So the figure of the plan gets a side of its own for looking the other way, `dressed(bothWays(body), draw)`, and everything that is painted from the side is painted once more, looking to the left: every position in sheets of its own such as `film-hero-other-1`, and every face from the head that looks there. The first sheet has four figures then: to the right, from the front, to the left and from behind. It is twice the work from the side, and it can be left out: without `bothWays` the picture is turned over, as in many other games.
- **What is done with one hand is done with that one on both sides.** `bothWays` sees to it: what the nearer hand does on the one side the farther one does on the other. A figure that looks to the right shows us its right side, so for somebody who is right-handed the moves are told with the `near` hand, as those of the ready bodies are, and for somebody who is left-handed with the `far` one.
- **What is on one side of the body has to be drawn twice.** The drawing function gets a fifth word, `other`, and draws as if everybody looked to the right: `if (!other) pocket(ctx)`, or a narrow pocket at the front edge. In `details` that side is called `other` as well: `seen: ['side', 'front']` is a patch on the right sleeve, and `seen: ['side', 'front', 'other']` a pocket that both sides show. On a sheet where all look to the left nobody hears of the patch.
- **`face` of the film names what the face has**, in the same way: `face: ['dark freckles on the cheeks', 'large eyes with a wide white and a big black pupil', 'the smooth plump cheeks of a boy of twelve']`. It is told with the details, and once more with every single expression. Without it a painter who was asked for an angry face, and for everything else as it is, left out the freckles, made the eyes small and green, and the boy looked forty. Give the eyes a line of their own: it is left out where they are shut, because whoever hears of eyes opens them.
- **What one can ask for is limited.** This painter reads 512 pieces of words, about 2150 letters, and what comes after is cut off without a word: the end, where the sentence about the empty background stands. `sources` tells when a picture asks for more, and `paint.py` does not begin with one. Then shorten the details, those of small things first.
- **The first sheet decides how somebody looks**: from the side, from the front, from behind, and as they look the other way. Look at it for a long time, and paint it again until it is right. The figure from it stands on every further sheet, finished, beside the ones that are to be painted.
- **Only a few figures come on a sheet**, as large as they go. What is only a few pixels large is painted as it comes.
- **Choose a face on the head, and not on its page.** Paint four versions of each into any folder, as `film-hero-face-glad-s4.png` and so on, and `npm run art -- faces hero ../versions` lays every one on the calm head as the game will do it. `look/tries-hero.png` has them side by side, those that fit best first, and `look/best.json` the first of each. A head on its page can be a fifth larger than the calm one, which is put right, or turned by a few degrees, which is not: there is a second nose beside the first. On the page nobody sees either of them. The number does not see whether somebody is glad, so look before you take it.
- **Every face is painted from the same finished head**, and the words ask for nothing but another expression. The calm face is that head itself and is not painted again: a painter who was asked for it once more, "with every wrinkle", made an old man of a boy of twelve. What is told about the whole figure is not told here either: a painter who heard of brown shoes painted them, and the head became as small as the picture of a whole boy needs. Of what comes back only the brows, the eyes, the mouth and the skin round them are taken. The hair, the nose, the ears and the outline are those of the calm one in every mood. Lay every version over the calm head: the eyes, the nose and the far cheek have to be where they were. Whoever opens the mouth wide is easily turned a little, and only the mouth is taken from that painting, so the nose is seen twice. `cut` tells of it.
- **`cut` compares.** It turns each part of each position upright and lays the same part of all positions side by side in `look/same-….png`. Where one has lost what the others have there is a red frame, and a yellow one where only that one has something. **A position with a changed detail is painted again**: `npm run art -- again film-hero-2` puts its sheet aside, and the next one gets another seed. Or mend it by hand.
- **`cut` evens the colours.** Each sheet is painted by itself, and one coat comes out grey-blue on one and bright blue on the next. What was drawn in one colour gets the colour that it has in the first painting, in every position, and its light, folds and brushwork stay. Something far from it is left alone and told: there is probably something else in the painting. So take the first painting whose colours are right.
- **`cut` takes the paper and the shadow away.** Painters like to change the colour of the paper, to give it stains and to put a shadow under the feet, whatever they are told. None of that is a reason to have something painted again. What is one: the paper came out in the same colour as a white collar or a pale sack at the edge of somebody. Look at `look/` for bites in it.

**Animals** need `bare: true` in their film: then the words speak of skin and marks instead of clothes, and the head is looked for where it is and not on top of the neck. A tail wants three pieces or more, and somebody who lies may need drawings of their own.

**Whoever is seen in another way too**, a rider who also walks about, has the painted head of the first one: `headOf: 'george'` in the film. On a horse a head is painted with a quarter of the pixels, and it is another man's. Then no faces are asked for, and `cut` takes the calm head and every face from the other figure, for each side. Both dolls are drawn by the same code for the head and turned the same way. When the other one is painted anew, `cut` this one again. A spear or a staff before the hair stays with the hand: `cut` measures how it was painted where only paper is round it, and goes straight on from there, because the wood is as brown as the hair.

**Whoever is as white as paper**, a white horse or a badger under a lace curtain, needs `pale: true` in the film. The painter then leaves the green of the drawing round them instead of pale paper. On pale paper the forehead and a farther leg of a white horse could not be told from the gap between two legs, and holes were cut into it. On green the edge of every hair and of the lace was clear, in every version.

**The words tell how an animal stands**: on how many legs, how high the back is and what is near the ground. A badger in a curtain stood up on its hind legs like a person in two paintings of two, although it was drawn on all four.

**A finished painting is not mended with words.** Asked to change the boots of a rider and to leave the rest, the painter left the boots and gave the horse steel legs, in three versions of four. What is wrong in every version is changed in the words or in the drawing, and painted anew.

**Somebody who is not of flesh and blood** needs `made` in the film: `made: 'rough bark with deep cracks, twigs for fingers and a crown of small leaves'`. A painter who is asked for real anatomy gives a tree muscles, and a tin man skin.

Two other ways were tried and turned down. A figure cut out of its first painting and put together in every other position keeps its details, but looks like a paper doll with broken joints, also when somebody paints over it. And a painting can not be cut into parts afterwards: what an arm hides is not there.

### The same from afar and from near by

V2 of [game-design.md](game-design.md). In the first game with many close-ups nearly every pair was different, because each picture had been drawn on its own day: stairs with five steps in the hall and nine in the close-up, a straight pin on the floor and a bent one in the pocket, a yellow form on the table and a cream one in the hand, a slate without the pen that one is sent to fetch from it. So:

- **Draw it once**, in one function that takes a place, a size and a turn, and let both the place and the pocket call it. What has to differ is a setting of that function: larger labels with a line instead of words, for what would be too small to read.
- **Write its words once** as well, in a constant that both pictures of the plan use. A painter who is told `a grey suit` twice makes one of them blue.
- **Say in the plan what is seen twice**, `pairs`, and lay them side by side: `npm run art -- see pairs`, or `see pairs slate suit` for only these. Each has a line as it is drawn, and a second one as it is painted, as soon as one of them is. Look at it after every change of a thing, and again after every painting: count, compare the colours, and look which way up it is.
- A painted thing that has got another colour than its like gets `keep: 0.9`, and both are then as near to the drawing. If that is not enough, paint it again.
- What is read as a paper has its look in the stylesheet of the game, `.paper.slate` or `.puzzle.telegram`. Give it the colours and the edge of the thing on which it stands.

### 2. Draw, paint, cut

```sh
npm run art -- sources   # draws what is painted over, and writes down what is asked for in jobs.json
python src/engine/tools/art/paint.py <the model> art/gouache
npm run art -- sources   # again, for things in places and for people frame by frame: see below
python src/engine/tools/art/paint.py <the model> art/gouache
npm run art -- cut       # cuts everything out and compares it with the plan
```

There are two rounds because a painter paints best what is beside something finished. The things of a place are drawn into its painting. Somebody who is painted whole is painted first from all sides, and stands finished on every further sheet. A second picture given beside the first one, "it should look like this", does not work: the model puts both into the same picture.

`paint.py` tells at its top which model it needs and how to get it. Any other painter will do, also a person: a painting of the same shape as `sources/<name>.png` goes into `paintings/<name>.webp`.

A mood that only your game has needs words for the painter: `feelings: { frosty: 'cold and offended, with half-shut eyes and the corners of the mouth down' }` in the plan. The moods of the ready bodies have theirs already. Say in them what the text says about the face: somebody who keeps one eye shut until supper was painted with both open, because the painter only heard that he was hungry. The nearer eye is the one that the player sees.

`npm run art -- cut hero yard items` cuts only this figure, this place and the carried things, and leaves everything else as it was cut before. A figure with all positions and faces takes about a minute, so that is worth it in a larger game. Cut everything once more at the end, because only then colours are compared between all sheets.

While you draw somebody, `npm run art -- see hero rest walk-3 rest~cross~a rest/back` shows them in these positions, moods and mouths in `look/see.png`. `sits/other` is somebody who sits and looks the other way.

While it paints, `paint.py` can be told more: names written into `queue.txt` in the folder of the look, one on a line, are painted when the others are done, and an empty file `stop` there ends the work after the picture that is being painted.

**A graphics card changes much.** On four processor cores a picture takes five to thirteen minutes, and there is room for one try or two. With a card it is seconds, and one can choose the best out of ten. If the maker has such a computer, put the drawings, `jobs.json` and what a good picture has into the repository, and let the pictures be painted there. A larger model fits there too: look at its licence first.

**How the first game was painted throughout**, 194 pages, on a laptop with a graphics card that shares 32 GB of memory with the processor. `paint.py` makes one painting of each page and is meant for a computer without a card. With one:

- The program is [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp), which runs on the cards of Apple, Nvidia and AMD. The same model in its format takes 12 GB on the disk: `flux2-klein-4b` in 16 bits, `qwen3-4b` in 8 bits for the words, and the `flux2` VAE. Look at the licence of each file on its own page before it is fetched, and ask the maker before gigabytes are.
- One line paints eight versions of a page, and the model is loaded once:
  ```sh
  sd-cli --diffusion-model flux2-klein-4b-f16.gguf --vae flux2-vae.safetensors --llm qwen3-4b-Q8_0.gguf \
    --cfg-scale 1.0 --sampling-method euler --steps 4 -r sources/<page>.png -p "<the words of jobs.json>" -W <w> -H <h> -s <seed> -b 8 -o '<page>-part%d.png'
  ```
  Every picture in `images` of the job gets an `-r` of its own, as PNG. Words, size and first seed stand in `jobs.json`.
- Eight versions of a page of 1344 x 752 took about a quarter of an hour. So a figure with all positions and faces is a night, and the drawings have to be right in the evening.
- **One painter at a time.** Two at once were slower than one after the other. A list of pages in a file is painted from the top, and pages are added to it while it works.
- **Read the words when it is the turn of a page**, not when the work begins, so that what is mended meanwhile is used. Skip a version whose file is there already, and say so: when a thing is added to a place the numbers of its pages move, and then the old file is another page.
- The eight versions of a page are laid side by side and judged by [how the best ones are chosen](#the-drawing-of-a-figure). The chosen one goes into `paintings/` without its metadata, because the program writes the words and the path of the model into it.
- Two larger models were tried beside it, Qwen-Image-Edit 2511 and LongCat-Image-Edit-Turbo, on four pictures. The maker chose klein for both games.

**Look at the sources before you paint.** Painting takes minutes, and a mistake in the drawing is painted too.

### 3. Look

`cut` writes pages into `look/`, and says what it noticed: a part that was left bare, an outline that has moved, a colour that is not the same on two sheets, somebody who has grown. That is a hint where to look. It does not see whether a picture is good. You do:

- `look/place-….png` has the drawing and the painting side by side, with frames where the painting has something else. Is there something that nobody asked for? A painter likes to add an animal, a door or a second moon, and the player will click on it. Below are the same in grey and out of focus: is it still clear what matters?
- `look/film-….png` has the person in many positions and moods. Is it the same person in all of them? Are there two hands with five fingers? Can the moods be told apart in this size?
- `look/same-….png` has one part in a row, upright, out of every position. Red frames are round what one of them has lost, yellow ones round what only that one has. The tool sees large things better than small ones: go through it yourself from the hair to the shoes, one row at a time, and count the buttons.
- `look/faces-….png` has every face on its body, one mood in a row. Is the feeling the one that was asked for, and does nothing but the face change from one to the next? Is the neck whole?
- The picture stands still when the pointer moves. With `look: { lean: [12, 5] }` it moves a little, what is close more than what is far away, and the ground goes with whoever stands on it. In the first game that was played with it, it was tiring in a small room. If a game has it, move the pointer from side to side and look whether anything slides.
- In the game: press F2. Hotspots shows whether everything is still where the rules think it is. Walk everywhere: the feet must be on the ground, and the hero as large as the doors.

### 4. Mend

In this order, from the cheapest to the dearest:

1. Another `seed`. The same words give another picture. `npm run art -- again place-mill` puts the old one into `turned-down/`, to compare, and `paint.py` takes the next seed by itself.
2. Words. Say what it is, not what it is not: "an empty kennel, dark inside" works, "no dog" often brings a dog. And do not compare: "a head like that of a horse" gave a dragon a mane. Say how many paths there are and where they end, or one more comes.
3. The drawing. What is drawn clearly is painted clearly. More contrast, more detail in one place, a missing shadow. And an edge stays an edge: clover that was drawn as an oval came back as a flower bed with a border. Draw what grows, smokes or melts as many small spots that get fewer to the outside, and let a path fade out instead of ending in a point.
4. The painting itself, with code or by hand: paint over a mistake in `paintings/` with the colours that are round it. For the first sheet of somebody this is worth the most, because every other one is painted beside it. A painter put a pocket on the chest of a jacket whatever the words were: cloth from beside it, laid over the pocket with a soft edge, took it away in all of them.

A painter also puts a grey shadow under feet. `cut` leaves it out, as long as the shoes have a darker outline, and finds somebody who was painted a little beside their place.

What was turned down, and why, goes into `docs/style.md`, so that the next session does not try it again.

### 5. Into the game

```ts
import cut from './gouache.json';
const folder = `${import.meta.env.BASE_URL}art/gouache/`;
const gouache = painted({ id: 'gouache', name: 'Gouache', cut: cut as Cut, folder, figures, game });
// in the presentation
arts: [gouache],
icons: iconsOf(cut as Cut, folder),
```

People are painted in even light and without a shadow, so by themselves they look as if they were glued onto the place. Two settings of the `floor` in the presentation put them into it: `shadow: { falls: 0.5 }` lays a soft shadow under the feet of everybody, and `tint` gives them the colour of the light, a blue grey by night and a warm pale one in the evening. Look at the hero in a photograph of the game at each hour: nobody may be brighter than the brightest wall beside them.

A place, a person or a thing that has no painting yet is still drawn by the engine. With `drawings` they are seen as you drew them for the painter, so the game can be played and judged long before all is painted:

```ts
painted({ ..., drawings: async () => (await import('../../art/plan')).plan });
```

The plan is only ever fetched with `import()` in what the game loads. It draws its figures at once, and the tests and `npm run texts` have nothing to draw on. When `cut` finds everything painted the game does not fetch it any more, and the line can go.

## Drawn by code

`plain` in `view/plain.ts` draws the bodies in flat colours and shows how a part gets its drawing. A game that draws its own people gives a function of the same kind to `dressed`: it gets a canvas, the part and its box, and draws. Look at a figure in every movement on one page before you go on to the next one. What sticks out of a part, such as a long nose, a hat or a bag, needs `room` on its bone, or it is cut off at the edge. `eachBone` in `core/body.ts` gives it from every side.

### Figures cut with a knife

A picture-book look with flat planes, large heads and no outline comes out of the same dolls as the painted figures do, and needs no painter. Nothing of it is asked of a game that looks another way.

- `shapedBuild` in `core/doll-cut.ts` gives a body any proportions: the height, the size of the head, how long the legs are. A large head on a small body needs all the other measures told, because nothing follows from a real person any more.
- `sides` in the clothes and `cut` in hats and hair make flat sides, so that a shade has a straight hard edge. `cutFace`, `cutHands`, `cutMoustache` and `locks` belong to them, and `points` of `cutHands` puts out one finger.
- `drawn: { ink: 'own', outline: 'inside', shade }` draws no line round the figure, and the inner ones in the colour of what they lie on.
- **The face is read before everything else.** With one light for both sides somebody who looks to the other side has their whole face in the dark, and the eyes are gone. `shade: { turns: true }` lets the light always come from where they look, so that the front of the face is light and the cheek is dark, whichever way they stand.
- A shade that is only darker makes skin grey. `cutFace` gives skin a warm shade of its own, and the nose a light and a dark side: it is what shows from afar where somebody looks. Any part can be given its colour in the shade: `shaded`.
- Both pupils look where the head looks, with white behind them. Two dots in the middle of two ovals stare at nobody.
- Small islands of shade on a bowed cheek or in hair look like dirt. `spots` takes away what is smaller than so many square centimetres.
- **One clear shape for each:** a wedge, an egg, a column, a bell. Fill everybody with black beside each other, and nobody may be taken for somebody else.
- `drawn` in the plan and `npm run art -- draw` put all positions, faces and sides into files once. The game loads pictures, as it does with painted ones.

Look at every position before the game does: who sits on a chair that is too high for them, who lies, who stands on one leg, who sleeps. Sleeping needs a mood with shut eyes, and a move alone does not shut them.

**Drawings of this kind can be painted over as well**, and it takes little: tried on 1 January 2027 with eight figures and one place, and the first version of each page was good. The drawing says already what is light and what is dark, and the painter keeps it. What was learned:

- Four people on one page, 1344 x 960, each about 800 high, on a flat pale grey. Everybody kept their face, their clothes and what they held.
- `gouache in flat angular planes like cut paper, visible dry brush texture inside every plane, a light side and a cool dark side on every face with a hard edge between, no black outlines` keeps the look. `grain and scratches in the paint` made an old torn print out of a room, with white cracks and worn corners. Say what the brush does, and nothing of what has happened to the paper.
- A pane of light with a round or a broken edge that has no lamp is painted as faithfully as a chair. Mend it in the drawing.
- Hair that stands out over the forehead became the peak of a yellow cap. It had looked like one in the drawing too.

### Places on a stage

Places that are drawn in code look flat for three reasons: one looks straight at a wall, everything is upright, and everything is as bright as everything else. `view/pen.ts` and `view/stage.ts` mend all three at once, without drawing the place anew:

```ts
staged(hall, {
  yaw: -0.08, lean: 60, seed: 0.9,
  light: { dark: '#4c5590', half: '#a49cb4', lit: [[[36, 284], [212, 300], [212, 690], [36, 760]]] },
  front: (ctx) => before(ctx, [[0, 900], [110, 880], [150, 1080], [0, 1080]], { edge: '#e3b464' }),
});
```

- **The place is drawn straight**, with the shapes of `pen.ts`, and bends when it is shown: with `yaw` one looks from one side, and with `lean` nothing stands quite upright. Shapes that meet still meet, and letters lean with what they stand on.
- **The light is told as shapes with hard edges**, where they would fall: out of a window, along the floor, through a door. What is not lit is left in a deep colour and not in grey. Half of the picture or more is dark.
- **No light goes past the edge of what is light.** A patch that is a little larger than a window, a clock or an open door lies round it like a halo, and looks like a mistake. `shines` takes the outline of the thing itself, and `dims` the same for half light. `lit` is for what falls on a floor or a wall.
- **A patch of light with a hard edge asks where it comes from.** If there is no window or lamp for it, leave it out. Where one only has to see something in the dark, `lifts` makes a round soft place without an edge.
- **What stands nearer is drawn in the sizes of people.** Before a place is finished, put somebody into it: a door is higher than a hat, a bed is longer than a person, a table is as high as the hands of whoever sits at it, and a shoe on the floor is no longer than the shoes of whoever stands beside it. What is seen in a room and again from near by has to be the same piece, with the same things in the same places.
- **Nobody stands before something of their own colour.** A brown coat before a brown shelf is gone, however well both are drawn. Move one of them, or make what is behind blue and dark.
- **Somebody else looks at it, who has not drawn it**, and says of everything what they take it for. A chair was read as a gravestone, a telephone as a lamp and a globe as a head. That is not seen by whoever knows what it is.
- **Something almost black stands at the edges before everything**, with a thin line of light on one side. It never covers what can be clicked, a face, or the floor where one walks.
- What can be clicked lies in the light or has a lit edge.
- **Areas and standing places bend as well.** `bendOf` tells where a point is now. Move the numbers of the game once, when the stage is settled, and look at the areas laid over the picture.

What makes a figure that is drawn by code look cheap: circles and straight tubes where a body has weight, the same line everywhere, one flat colour without a shadow, a face without a skull, hands like mittens. What helps: a clear outline that tells who it is even in black, one large, one middling and one small shape, clothes that say something, and a lighter and a darker side.

## Cut out of old pictures

- Take only what is certainly free, from the museum or the library itself, in the largest size they give. The licence is that of the scan as well as of the picture. Write it into `CREDITS.md` at once.
- The parts must overlap at the joints, or a gap opens when an arm bends.
- All pictures in a scene need the same grain: bring them to the same number of lines or dots for an inch before you put them together.
- A pale edge round whatever moves, like cut paper, keeps it apart from dense lines behind it.

## The words that work

Learned with FLUX.2 klein 4B. Other models differ, so try one place and one person first.

- "Repaint this picture as …" keeps the composition. "A picture of …" makes a new one.
- "Keep the composition and every single thing exactly where it is, with the same size, shape and colour" is needed every time. The tool adds it.
- Broad colours drift towards the favourites of the model. `keep` brings them back towards the drawing.
- The dark is painted too light. A room by night came back as bright as in the evening in eight paintings out of eight, with night in its windows. `keep: 0.95` on that place gave it the dark of its drawing, and the brushwork stayed. Lay the hours of a place beside each other as they are cut, and look whether each is darker than the one before.
- The sky is painted too pale. A morning sky came back nearly as white as the smoke that had to be seen before it, eight times out of eight. Look at every place together with what will lie on it before you choose, and not only at the empty place. `keep: 0.5` gave the sky back its blue. More than that tinted the white path as well.
- The model reads the drawing more than the words. If they disagree, the drawing wins.
- Name a thing once. Eight sheep were drawn and named, and "with the sheep alone on it" further down brought two more.
- What is named needs its place, between what and what. "Eight sheep sit in the grass" stood after the cave and the clover, and two different models painted a second flock there, on the empty hill.
- **A sheet of carried things is told row by row.** Twelve things in one long list were painted as one long row: the second came twice, the fourth moved, and things came that nobody had drawn, in eight paintings out of eight. "Paint over the drawing, so that each of its twelve things becomes the real thing", and then "Top row, from left to right", "Middle row" and "Bottom row", put every one in its place in four out of four, clean and without a shadow. Without a list they stood right as well, but a badger became a dog and the red flannel a tartan. `sources` writes it so. On the green of the drawing a white curtain is cut out as well as a dark pot.
- **Somebody the painter has a picture of in his head keeps it, whatever the words say.** An old parson in a black coat was drawn with a bare chin. Standing, he had a beard in all sixteen paintings, also in the eight whose words gave him "a smooth shaven chin", and sitting he had none and was taken for a woman. He got a short grey beard in the drawing and in the words of both pages. Look at what comes of itself on the first page, and draw that.
- **What two people in one picture have in common goes to one of them.** An old parson and an old farmer were both drawn and told with a short grey beard. The farmer had none in eight paintings out of eight, and sitting beside them a woman in violet got one. When only the parson was drawn and told with a beard, no woman had one any more. In a crowd give each person one thing that nobody else has.
- **Whoever is on more than one page has the same words on each**, from one place in the plan, down to the colour of the breeches: a crowd that sits on one page and cheers on the next is seen to be the same people. Left to himself the painter gave a boy breeches in four paintings and a skirt in the other four.
- **A colour that is kept for one thing is told for everything beside it too.** Only a flannel petticoat is red in that story. Three rugs were drawn in straw and blue and told as "striped rugs", and had red stripes in all sixteen paintings.
- **What the words name and the painter does not find in the drawing is painted where something looks a little like it.** A parson in a crowd held field glasses out on his palm, where they looked like buns. In all eight paintings a second parson sat behind a small boy with the glasses at his eyes, and the one who had been drawn became a woman with his beard. Drawn with the glasses before both eyes and a hand at each side he was the parson, but the second one still came in seven of eight: over the boy's cap a sheep had looked out with a white tuft and a dark face, which is grey hair and a black coat. With the sheep moved into the open, the second one was gone in five of eight. So draw a thing as it is used, and look at what peeps out behind somebody.
- **Let nobody in a crowd hide the clothes of whoever sits behind.** A violet dress of which only an edge was seen went to the man before it. With half a metre between them it stayed with its owner.
- **A word brings its usual pattern with it.** "A thick bright red flannel blanket" was a tartan in seven paintings out of eight. "A thick blanket of plain bright red wool, all of one even red without any pattern" was plain in all eight. In the same way a badger "with a black and white striped face" had stripes all over his back, until the words gave him "plain grey fur on his round back".
- **A painting in the dark of the night comes back in daylight.** A table with a hat and a hen, drawn dim and bluish, had a bright cream wall and a grass green hat in eight out of eight. `keep: 1` gives the colours of the drawing back, but a light rim stays round everything that is cut out. Tell the darkness with the thing: "dim and bluish in the dark of the night, as dark as the wall behind it". Then it was night in eight out of eight, and the rim was gone.
- **Of a place the words tell what it is, what it is made of, the light, and what must stay empty. They do not list what stands in it.** What is drawn and named as well is painted twice. A room with a list of its things came back with two hats more, a third boot by the fire, and the man in the bed sitting up, in eight paintings out of eight. With one sentence, "One low room in a thatched cottage, seen from inside: warm old lime plaster between oak timbers, heavy oak beams, a floor of worn flagstones", every single thing was there once and in its place. Eight sheep that were told with their number and place got a second flock in ten paintings out of ten, and without a word none.
- **Name what is seen, and not whom it belongs to.** Whoever is named is painted whole, wherever there is room. "A very large dragon looks in at the window, so close that one sees only blue scales and one amber eye" gave a whole dragon at the open door in eight paintings out of eight, and an empty window in seven. "The four panes of the window are filled with blue scales and with one single large amber eye" gave the eye in all eight. The same goes for size: "far away on the hill outside the window, very small, a knight" sat as large as life before the fire, in all eight.
- What is not named has to be drawn so that nobody takes it for something else. Sheep with small round heads became stones and bushes, and boots like two boards became a part of the bed. Draw what makes it that thing: ears and a long face, laces and a heel. What is small, and there are several of it, is better a thing of its own (`things`), with its own words, painted into the finished place.
- **Do not call a drawing a drawing.** "On the right are simple drawings" left the last figure on the sheet as a drawing in black lines, twice out of two, in a style without outlines. "Flat shapes that wait for their paint", "each of them, also the last one" gave all of them their paint at once.
- **What the drawing hides is not named.** A watch chain that the hands covered was told all the same, and became a necklace, a strap over the chest and a chain with a medal, another one in each view.
- Name what an empty place consists of: "the slope between the slab of stone and the cave is wide smooth empty grass".
- "Hazy" and "mist" bleach everything. A meadow that was only a little hazy lost nearly all its green. Say "rich fresh greens, a little blue haze only far away at the horizon".
- A flat look keeps the outlines to the pixel, but not the tones: three greens for near, middle and far grass came back as one. Where the tones carry the depth, look at them first, and raise `keep` or draw a line between them.
- Letters come out as nonsense. With `letters: 'drawn'` in the plan the signs are blank on the sheets, and `cut` lays what the drawing says over the painting, with the strokes of the painter in it. Or leave signs empty, and write on them in the game.
- What has to lie on something else line upon line, or is counted, is not painted at all: `stays: true`. Three prints of the same hand come out as three hands.
