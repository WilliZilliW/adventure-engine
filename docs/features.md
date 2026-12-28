# What an adventure engine can do

Everything that the established engines for point-and-click adventures can do while a game runs, and where this one stands. It was put together on 28 December 2026 from their own manuals, because we had built only what our two games happened to need and the basics had gaps. Add a line when something is missing from the list, and change the third column when something is built.

**Here**: ✓ is built and tested, ◐ is partly there, ✗ is missing. **Plan**: the step in [roadmap.md](roadmap.md), or why we leave it out.

Letters: **A** Adventure Game Studio, **V** Visionaire Studio, **C** Adventure Creator, **P** PowerQuest.

## Carried things

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Two things used on each other | Only pairs that the author has named do something. V and P take both orders, A and C one unless told otherwise | ✓ either order, only named pairs | |
| What comes of it | The author says what is used up, what is kept and what is made. C also has recipes as data, with amounts | ◐ by hand in a handler | 1: recipes as data |
| The result takes the old place | C and P replace in place. A and V put it last, and players of V made a script for it | ✗ always last | 1: `swap` |
| More than two parts | C: a recipe with several parts | ✗ | 1: recipes of any number of parts |
| Amounts | A, C, P: how many are carried. V: every thing only once | ✗ | 1 |
| Used on a place, a person, oneself | All | ✓ | |
| "Give … to" for people | V, C and P | ✗ always "Use … on" | 1 |
| Click and click, or drag | C: both. P and V: click, dragging by script | ◐ no dragging | 1: both at once, no setting needed |
| Put back what is held | Right click in C. A click on the thing itself in most | ◐ Esc, or a look at it | 1: right click as well |
| Held thing on the cursor, "Use X on Y" | All | ✓ | |
| Seen that something is a target | C highlights every target, so that it does not give the answer away | ✓ the words show for every target. For two carried things only for those that fit: that rule matters more to us | |
| More than fits | All: scrolls by one or by a row, and shows whether there is more | ✗ | 1 |
| Several people with pockets of their own | All | ✗ | 2, with several heroes |
| A reply for what nobody thought of | A: one place that knows what, on what and with which verb. C and P: thing, then room, then everything. V: lists by person and mood, by lot | ◐ one place for all | 1: hotspot, then thing, then game |
| Containers: a chest one takes from and puts into | C | ✗ | Not now: a close-up with hotspots does it. Again when a game needs to put things away |
| Limits to what can be carried | C | ✗ | Never (P14) |

## Doing things

| What | How the others do it | Here | Plan |
|---|---|---|---|
| One click that does the sensible thing | P, C, A as a template | ✓ | |
| Left does, right looks | A's and P's usual way, C's default | ✗ | 1 |
| Verbs in a small menu at the cursor | A, V and C. Verbs that would do nothing are left out | ✗ | 1 |
| Verbs in a bar, as in the early nineties | A and P as templates, V | ✗ | 1 |
| Typing what to do | A and P | ✗ | Never: hard to translate, hard to guess |
| Walk there, turn to it, do it. Called off by another click | All. V keeps what is about to be done as data | ✓ | |
| A second click is faster, exits at once | A, C | ✓ the hero is there at once | |
| Show everything that can be touched | V, C | ✓ | |
| A map to travel by | An ordinary room in A and C | ◐ can be made of hotspots | 2: an example in the test room |
| Touch | A: a second finger is the right button. C: the first tap shows, the second does | ◐ a tap does it, and the name is not seen first | 3 |
| Keys | C, partly P | ✓ everything | |
| Gamepad | V, C, P | ✗ | 3 |

## People

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Ways round things | All | ✓ | |
| Smaller when far away, behind and in front | All | ✓ | |
| Idle, walking, talking, moods | All | ✓ | |
| Seen from the front and the back | A, C, P: four or eight directions | ✗ left and right | 2 |
| Small idle movements by chance | V: between a shortest and a longest time | ✗ one loop | 2 |
| Somebody follows | A, C: how near and how eagerly, also to the next room | ✗ | 2 |
| Somebody does something in the background | A, C, P: scripts that do not stop the player | ✗ | 2 |
| Several heroes | All: each with a place and pockets | ✗ | 2 |
| Other clothes | V, P | ✓ another puppet | |
| People step aside or stand in the way | C, P | ✗ | Not now: a floor with a hole where somebody stands does it |

## Places

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Things happen on entering: every time, the first time, before and after it is seen, and not when a save is opened | All. A has the clearest order | ✗ only `after` every action | 2 |
| Places on the floor that do something when stepped on | All | ✗ | 2 |
| Wide places that move with the hero | All, with edges and a still area in the middle | ✗ | 2 |
| The camera looks somewhere, comes nearer, shakes | A, C, P | ◐ a small sway | 2 |
| Layers that move at different speeds | V, C, P | ✓ | |
| From one place to another: cut, dark, across, sideways | A has five, C three | ◐ through the dark, its length can be set | 2 |
| Close-ups | A room of its own in all | ✓ | |
| Light that colours people | A, V, P by region | ✗ | 2 |
| Animals, smoke, water | Animated objects in all | ◐ puppets and shaders | 2: with background life |

## Talk

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Answers that are there only sometimes | All | ✓ `when` | |
| Answers that are there once, or gone for good | All: on, off, off for ever | ✗ by hand with flags | 3 |
| Used answers look used | A, V, P | ✓ | |
| Back to the last question | A, V, P | ◐ by name | 3 |
| Lines and answers that depend on what has happened | C, P: words from variables | ✗ fixed texts | 3 |
| What is said differs from what was clicked | A, V | ◐ by hand | 3 |
| A choice in the middle of anything, without a conversation | P | ✗ | 3 |
| Words over the head of the speaker, a portrait, or a box | A, C, P: any of the three | ◐ a box | 3 |
| Answers that wait only for a while | C, A by script | ✗ | 3: only where saying nothing is an answer of its own, never against the clock (I5) |
| Voices, mouths that follow them, music lower while somebody speaks | All | ✗ | 3 |
| Somebody mutters in the background | All | ✗ | 2 |
| Text goes on by itself, or by a click, and a click just after that is not taken twice | A: 15 letters a second, and half a second without clicks | ✓ | |
| Read again what was said | None of them | ✓ | |

## Scenes that play by themselves

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Skip one thing | All | ✓ | |
| Skip the whole scene, and everything still happens | A, C, P. In V some of it can be lost | ✗ | 3 |
| Several things at once, and waiting for one of them | All | ✓ in a cue | |
| Scenes written as data and not as code | C, V | ◐ moods and moves in lines | 3 |

## What is remembered

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Saved by itself | V, C | ✓ after every action | |
| Places to save in, with a picture and a name | All | ✗ | 3 |
| Start over, back to the title | All | ◐ only by loading the page again | 3 |
| Old saves in a new version | P fills in what is missing. A refuses them unless told otherwise | ◐ by hand | 1: what is missing is filled in |
| A save as a file | None. A browser can forget everything | ✗ | 3 |
| Replies in turn, in a circle, by lot | A, C, P | ◐ in turn, stops at the last | 1 |
| Goals, big and small | C | ✓ | |
| Papers and books with pages | C | ◐ the journal | 3 |
| Hints in steps | None of them | ✓ | |
| Rewards for finding things | V, through shops | ✗ | 3: without a shop |
| Clocks | All | ✗ | Only for background life. Never for puzzles (P14) |

## Sound, words, comfort

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Background sounds that change softly | All | ✓ | |
| Music that goes on, changes softly, and has a volume of its own | All | ✗ as a background sound | 3 |
| Volumes for speech | All | ✗ | 3 |
| Steps, with a sound for each ground | A, C | ✗ | 3 |
| Other languages: every word of the game and of the buttons | All: a table to translate, changed while playing | ✗ the words of the buttons are English in the code | 3 |
| Size and speed of the text | A, P | ✓ | |
| Sounds in words, calm pictures, plain letters | None of them as a chapter of its own | ✓ | |
| Full screen | All | ✗ | 3 |

## Puzzles

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Pieces to drag, turn and lay in place | C along a line, a curve or a hinge. The others by script | ✗ | 3: always with a way to do it by clicks (I5) |
| Number locks, dials, levers | None ready, all made of buttons | ◐ made of hotspots | 3: an example in the test room |
| Writing a word or a name | A, C | ✗ | 3 |
| Quick reactions | C | ✗ | Never (P14) |

## For whoever makes the game

| What | How the others do it | Here | Plan |
|---|---|---|---|
| Go anywhere, take anything, set anything while it runs | A, V, P | ✗ only from the tools | 3 |
| Show where one can walk and click | A | ◐ hotspots | 3 |
| Begin from a named situation | P | ◐ from the tools | 3 |
| Every order of actions is tried by a machine | None of them | ✓ `explore` | |
| A machine plays the game through on the screen | None of them | ◐ every game writes its own | 4 |
| Templates for a new game | All | ✗ | 4 |
