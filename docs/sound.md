# Sounds and music

Where the sounds of a game come from, and how they get into it. The guide [from-a-book.md](from-a-book.md) says when. How they are played, with rooms, steps, music that waits for the end of a bar and words for those who do not hear, is in [README.md](../README.md).

A game needs no sound to begin with, and a game without any has no settings for them either.

## Where from

**The sounds of a finished game are recordings.** Calculated ones sound like a drawing of the thing, and are only a draft that can be heard until the recording is there. Decided by Vili on 28 December 2026.

| Library | What it allows | How the files come |
|---|---|---|
| [BigSoundBank](https://bigsoundbank.com/licenses.html) | About everything, recorded by one person, Joseph Sardin, who gives it away as CC0: also for games that are sold, and nobody has to be named. Only what says "Free and Royalty Free" on its page | **A person downloads them.** [It asks tools](https://bigsoundbank.com/ai.txt) to search its pages, but to leave the files alone. All results of one search come as one zip, without an account |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Licensing) | Every file has its own licence. Birds, machines, old recordings, classical music played by orchestras and by musicians of the American army | The tool loads them, slowly: Commons [counts how often one asks](https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits) |
| [Freesound](https://freesound.org/help/faq/) | CC0, CC BY and CC BY-NC, sound by sound. The last one is not for a game that is ever sold | A person with an account |
| [OpenGameArt](https://opengameart.org/) | Sounds and music made for games, each with its own licence | A person. It lets no tools in |
| [Incompetech](https://incompetech.com/music/royalty-free/licenses/) | Much music in many moods. Free if the maker is named | A person: the words of the credit are on the page of each piece |
| **The maker's telephone** | A voice, the kettle at home, a real door | Everybody who is heard must have agreed |

Looked up on 28 December 2026. FreePD has closed.

**Believe a licence only if it is given by whoever made the recording.** In the [Internet Archive](https://archive.org/developers/metadata-schema/index.html) anybody who uploads something fills in the licence, and the sounds of well-known animated films stand there as free. Take from there only what somebody has clearly recorded themselves. The same goes for every collection whose maker is not named.

**Music has two rights**, the tune and the recording, and both have to be free. An old recording is free in the United States a hundred years after it was published, if that was from 1923 to 1946 ([US Copyright Office](https://www.copyright.gov/music-modernization/pre1972-soundrecordings/)): in 2026 those until 1925. Other countries have their own terms.

What a game can use: `CC0`, `public domain` and `CC BY`, for which the maker, the title and the licence are named in the game. NC forbids selling, ND forbids cutting, and SA asks the same licence for whatever is made of it. `npm run sounds` refuses all three.

## Recordings

First look for them. Take more than one of each to choose from:

```sh
npm run find-sound -- "creaking door" --under 5   # what there is, how long, by whom, and the line for the plan
npm run find-sound -- 3205 1703                    # whether these of BigSoundBank are really free
```

A plan, `art/sounds.ts`, tells what the game uses. It is not shipped with the game.

```ts
import { bigSoundBank } from '../src/engine/core/recordings';
import type { SoundPlan } from '../src/engine/core/sound-plan';

export const plan: SoundPlan = {
  out: 'public/sounds',
  made: 'src/show/sounds.json',
  sounds: {
    door: { is: bigSoundBank(3205, 'Creaking Door #2'), draft: 'door opens', words: 'a door creaks' },
    // Single steps out of a walk: grass-1, grass-2, grass-3.
    grass: { is: bigSoundBank(1234, 'Steps in grass'), draft: 'steps', cuts: [[0.4, 0.8], [1.1, 1.5], [1.8, 2.2]] },
    // A minute that goes round without a seam.
    street: { is: { page: 'https://...', title: '...', by: '...', licence: 'CC BY 4.0', file: 'https://....ogg' }, cuts: [[10, 72]], overlap: 2 },
  },
  music: { morning: { is: { ... }, cuts: [[0, 48]], overlap: 0.5 } },
};
```

```sh
npm run sounds                      # loads what a tool may load, makes what is new, and tells what a person has to fetch
npm run sounds -- --moments grass   # where something is heard in a recording: for cuts
npm run sounds -- knock             # only this one, again
npm run sounds -- --alone           # the page to listen to as one file, for sending
```

- **What a person has to fetch** stands with its links at the top of `art/sounds.html`. The files go as they are into `art/recordings/`. Their names are found by how they begin, so nothing has to be renamed. Ask for all of them at once, not one by one.
- As long as a recording is missing, its `draft` is heard, and the tool names the drafts every time.
- Without `cuts` the silence before and after a sound goes by itself.
- `art/recordings/SOURCES.md` is written by the tool: every page, maker and licence, and where it is heard. `CREDITS.md` of the game points to it. `soundCredits(made)` gives the lines for `credits` of the presentation.
- A library may want to know how the user of a tool can be reached. Nothing is sent about them unless they say so: `CONTACT=... npm run sounds`.

It needs `ffmpeg`, which makes the two kinds of file that all browsers can play between them. In the presentation:

```ts
import { type MadeSound, soundsOf } from '../engine/core/sound-plan';
import made from './sounds.json';

sounds: soundsOf(made as Record<string, MadeSound>, `${import.meta.env.BASE_URL}sounds/`),
steps: () => ['grass-1', 'grass-2', 'grass-3'],
loops: ({ view }) => (view === 'street' ? { street: 1 } : {}),
music: () => ({ name: 'morning' }),
```

**What to look for.** What touches what: what it is made of, how large it is, how hard it is hit. The recording should have nothing else in it: no voices, no cars, no birds in a cellar. All sounds of one place should come from rooms of the same kind, or the door is in a church and the lamp in a cupboard. A recording that is too long can be cut, but one with an echo can not be dried.

## Calculated sounds, for a draft

Everything small can be calculated: steps, doors, weather, animals, old tunes on simple instruments. So a game has a sound in every place from the first day, and one hears where one is missing. Before the game is finished a recording takes its place.

**The ready ones** are in `core/sounds.ts`. Heard once: `steps`, `knock`, `door opens`, `door shuts`, `locked`, `unlock`, `drawer`, `drag`, `thud`, `crash`, `glass breaks`, `glass`, `stone`, `metal`, `coins`, `paper`, `cloth`, `whoosh`, `splash`, `bite`, `bell`, `thunder`, `magic`, `all right`, `not that`, `bird`, `crow`, `owl`, `hen`, `cock`, `cat`, `dog`, `cow`, `sheep`, `horse`, `hoofs`, `growl`, `sneeze`, `snore`. In the background: `wind`, `rain`, `fire`, `stream`, `sea`, `birds`, `night`, `crowd`, `clock`, `drips`, `hollow`. Each takes a `size`, a `room` (`outside`, `room`, `hall`, `cellar`, `church`), a `pan`, some of them a `floor` (`wood`, `stone`, `grass`, `gravel`, `snow`, `mud`) and a `count`. A bark with the size 2 is a large dog, a sneeze with the size 3 is a dragon.

**Those of the game's own** are made of the same pieces: something of wood, metal, glass or stone that is struck, something soft that falls, something that is dragged, something that creaks, a voice without words. `is` takes a function instead of a name:

```ts
chest: {
  words: 'a heavy lid',
  is: (by) => inRoom(mixed(1.4, [drag(by, 0.5), 0, 0.4], [thud(by, 1.6), 0.5], [metal(by, 1.2, 0.06), 0.54, 0.4]), by),
},
```

Think of what touches what: what it is made of, how large it is, how hard it is hit, and what comes a moment later. A sound with two or three moments, such as a latch, a creak and a bump, is believed more easily than a single one.

## Music

Look for a recording by real players first, of a tune that is old enough: see above. For a draft, or where a music box is wanted that sounds like one, a tune is written as text: `c4` is the middle of the piano, `f#3`, `bb4`, `/2` for two beats, `c4+e4+g4` for what sounds together, `-` for a rest, `|` for the end of a bar. A bar with too many or too few beats is told. The instruments: `piano`, `old piano`, `harpsichord`, `guitar`, `harp`, `plucked bass`, `pizzicato`, `flute`, `clarinet`, `oboe`, `bassoon`, `horn`, `strings`, `fiddle`, `organ`, `accordion`, `music box`, `bells`, `marimba`, `drum`, `shaker`.

What works:

- **A real old tune** is worth more than one that was invented in a minute. Folk songs and dances of the country and the time of the book, whose makers are unknown or long dead. Write down in `CREDITS.md` where the notes are from
- **One melody for the whole game**, on other instruments in every place, in other lengths of notes, or with only its first bars. The players then know the story by ear. Two versions with the same `beat` and as many bars go over into each other with `along`
- **Three voices are enough**: the melody, something that sounds together under it, and something low. The melody on what is blown or bowed, the others on what is plucked
- **Leave it out.** Music that never stops is not heard any more. It comes where a part begins, where something succeeds, where the story turns, and at the end

## How loud

As the plan makes them: what is done at -23 LUFS, music at -27, the background at -31, and no peak above -1.5 dB. The first number is the -23 of [EBU R 128](https://tech.ebu.ch/files/live/sites/tech/files/shared/r/r128v5_0.pdf), and Sony asks nearly the same of games, -24 and peaks of -1 at most ([Audiokinetic](https://blog.audiokinetic.com/loudness-processing-best-practice-chapter-3-scalable-loudness-processing-for-games/), from a summary of the page). How much music and background stand below is ours: tables for games differ among themselves, but they have music two to six under speech and the background about eight. The volume of each kind is in the settings of the player.

## Before it is good

No tool can tell whether a sound is good. The page `art/sounds.html` has all of them with a line beside each for what is wrong. **The maker listens to it before the sounds are called done**, on loudspeakers and with headphones. Whoever has only read the numbers says so.

Then play the game once with the sound off: everything that has to be known is still told (A3). And once with closed eyes: is it clear where one is, and that one has done something?
