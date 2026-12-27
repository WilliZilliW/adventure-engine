# Adventure engine

A small engine for point-and-click adventures in the browser, written in TypeScript on top of [Phaser 4](https://phaser.io) (MIT). It has rooms and close-ups with hotspots, things to carry, conversations, a journal with hints, settings, saves and sound. It knows nothing about the games that use it.

- **The rules are plain functions.** A game describes its rooms, items and conversations as data and small handlers. An action goes in, a new state and a list of effects come out. Nothing in `core/` needs a screen.
- **Every order of actions can be tested.** `core/explore.ts` plays a game in every possible order and reports dead ends, actions without an answer and the shortest way through.
- **Pictures are split by light.** Every light source has a pass of its own, and a shader made by the game, called a look, mixes them. So a flame can flicker without a new picture.
- **Everyone can play.** Hotspots are real buttons that work with a keyboard. Sounds are described in words, text can be made larger and waits as long as the player wants, and movement and sudden sounds can be softened.

## Use it in a game

The engine is source code, not a package. A game takes it in as a git submodule and builds it together with its own code. The game brings Phaser.

```bash
git submodule add ../adventure-engine.git src/engine
git -C src/engine checkout v0.1.0
```

The smallest game there is:

```ts
import './engine/engine.css';
import type { GameDef } from './engine/core/types';
import { play } from './engine/play';
import { plainLook } from './engine/view/picture';

type Flags = { lit: boolean };

const game: GameDef<Flags> = {
  id: 'my-game',
  version: 1,
  start: () => ({ view: 'room', variant: 'day', flags: { lit: false } }),
  hotspots: [
    {
      id: 'lamp',
      view: 'room',
      area: { x: 200, y: 200, w: 160, h: 300 },
      label: 'Lamp',
      kind: 'act',
      click: (turn) => {
        turn.set({ lit: true });
        turn.say('That is better.');
      },
    },
  ],
  items: {},
  hints: [],
  useAnything: (turn) => turn.say('Not with that.'),
};

const running = await play(
  game,
  {
    title: 'My game',
    tagline: 'One lamp.',
    warnings: [],
    startLabel: 'Start',
    continueLabel: 'Go on',
    arts: [
      {
        look: plainLook(),
        load: async () => {},
        paint: ({ flags }) => ({
          key: String(flags.lit),
          passes: {
            picture: [
              (ctx) => {
                ctx.fillStyle = flags.lit ? '#ffe9a0' : '#333';
                ctx.fillRect(200, 200, 160, 300);
              },
            ],
          },
        }),
      },
    ],
    icons: {},
    sounds: {},
    loops: () => ({}),
    cues: {},
    hintsTitle: 'Help',
    hintsIntro: 'One step at a time.',
  },
  document.querySelector('#app') as HTMLElement,
);

// The browser tools look at the state of the game through this.
Object.assign(window, { running });
```

`tests/room/` is a slightly larger example with every part in use.

What a game decides for itself:

| What                                                                | Where                                    |
| ------------------------------------------------------------------- | ---------------------------------------- |
| Rules, texts, hotspots, items, talks and hints                      | `GameDef` in `core/types.ts`             |
| Titles and labels, pictures, sounds and shows                       | `Presentation` in `play.ts`              |
| The journal: its pages with `journal`, its name with `journalTitle` | `Presentation` in `play.ts`              |
| Colours and fonts                                                   | The variables at the top of `engine.css` |

All places on the screen are given on a stage of 1920 × 1080 units.

## What is where

| Folder                | What                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `core/`               | Rules, saves, settings and hints. No screen                                                     |
| `view/`               | Picture, hotspots, texts, cursor, panels and sound                                              |
| `play.ts`             | Puts the two together and runs the game                                                         |
| `tests/`              | Tests, and the test room                                                                        |
| `tools/`              | Plays a game in Chrome with a real mouse, checks the engine in the test room and counts flashes |
| `docs/game-design.md` | Design rules for any point-and-click adventure                                                  |

A game can use these in its own tests:

- `core/explore.ts` plays the game in every order.
- `view/targets.ts` finds hotspots that are too small, outside the picture or behind something.
- `tools/browser.mjs` opens the game in Chrome, also in the middle, and clicks, reads and photographs it.
- `tools/film.mjs` counts how often a film of the game flashes. Needs `ffmpeg`.

## Work on it

Needs Node 22 or newer.

```bash
npm install
npm run dev
```

`npm run dev` opens the test room. `npm run check` checks types, lint and tests. `npm run check:browser` checks the engine in the test room with a real mouse and keyboard, in Chrome without a window. Set `CHROME` if Chrome is somewhere else than in its usual place on a Mac.

In a game that has the engine as a submodule, all of these except `npm install` work in `src/engine` as well. They use the packages of the game.

## Versions

Every version has a tag, such as `v0.1.0`, and a line in [CHANGELOG.md](CHANGELOG.md). A game is locked to one version and changes it only on purpose.

- `v0.1.1`: a fix. No game has to change anything.
- `v0.2.0`: something new, or something that a game has to change. The changelog says what.
- A tag is never moved. A mistake gets a new version.
