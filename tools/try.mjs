import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createServer } from 'vite';
import { openGame } from './browser.mjs';
import { handsOf } from './hands.mjs';

/**
 * Does single things in a game with the mouse, one after another, and writes down all that is said. For looking at one
 * spot without playing up to it, and for trying what nobody has thought of.
 *
 *   node src/engine/tools/try.mjs src/game/game.ts click:door use:key+door choose:2 shot:open
 *   node src/engine/tools/try.mjs src/game/game.ts begin:cellar look:barrel item:key state
 *
 * | step | what it does |
 * |---|---|
 * | `begin:cellar` | goes to one of the `situations` of the game |
 * | `set:round=2+rain=true` | the same place with other facts: whatever a flag of the game may be |
 * | `go:cellar`, `give:key+lamp` | another place, and things in the pocket, whatever the way there would be |
 * | `click:door`, `look:door` | the left and the right button on a place |
 * | `verb:push+door` | another verb of the game |
 * | `use:key+door`, `combine:key+wire`, `item:key` | a carried thing on a place, on another one, and the right button on it |
 * | `choose:2` | the second answer. The answers are written out when they come |
 * | `ask:rain`, `show:key` | something known or carried as a subject of the talk |
 * | `solve` | solves the puzzle that is open. `tap` and `type:word` are for solving it wrong |
 * | `tap:.puzzle .ready`, `press:Escape`, `type:word` | any button, by its selector, and the keyboard |
 * | `button:Lay it down`, `turn:the third card` | a button of a puzzle, a paper or the journal by its name, and the right button on it |
 * | `at:640,300` | a click on that point of the picture |
 * | `shot:open` | a picture, in `screenshots/try-open.png` |
 * | `see` | what anybody can see: the goal, the names of all places, what is carried, and the answers |
 * | `hints`, `hint:2` | the questions for which there is help now, and the next line of the second one |
 * | `state`, `wait:500` | what the rules know now, and a pause of so many milliseconds |
 *
 * With `-` as the last step it goes on listening: every line that is written to it is a step, and after each it says `READY`.
 * So somebody who does not know the game can play it turn by turn, another Claude for example, with names and not with ids:
 * `click:the front door` finds the place by what it is called on the screen.
 *
 *   mkfifo steps; node src/engine/tools/try.mjs src/game/game.ts - < steps > said.txt &
 *   exec 3> steps; echo see >&3
 *
 * With `SOUNDS=1` it also writes down what is heard, and what begins to be heard all the time: nobody listens to a program.
 *
 * `SIZE`, `LANGUAGE`, `CHROME` and `SLOW` are as in `playthrough.mjs`, and `PAGE` is the path of the page if it is not that of the folder.
 */
const [name, ...steps] = process.argv.slice(2);
if (!name || steps.length === 0)
  throw new Error('Which game, and what? node tools/try.mjs src/game/game.ts click:door');
const [file, exported = 'game'] = name.split('#');
const [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number);
// Otherwise the server goes, and everything with it, as soon as there is nothing more to read.
process.env.CI = 'true';
const server = await createServer({ root: process.cwd(), logLevel: 'error', server: { port: 0 } });
await server.listen();
const engine = resolve(import.meta.dirname, '..');
const { situation } = await server.ssrLoadModule(`${engine}/core/rules.ts`);
const { solutionOf } = await server.ssrLoadModule(`${engine}/core/puzzle.ts`);
const { hintEntries } = await server.ssrLoadModule(`${engine}/core/hints.ts`);
const def = (await server.ssrLoadModule(resolve(file)))[exported];
if (!def) throw new Error(`${file} exports no ${exported}`);

const url = new URL(process.env.PAGE ?? '', server.resolvedUrls.local[0]).href;
const language = process.env.LANGUAGE;
const stored = language ? { [`${def.id}.settings`]: { language } } : {};
const game = await openGame(url, { width, height, stored });
const { act } = handsOf(game, { width, def, wrong: (fault) => console.log(`  WRONG  ${fault}`) });
const kinds = {
  click: ([hotspot]) => ({ type: 'click', hotspot }),
  look: ([hotspot]) => ({ type: 'verb', verb: 'look', hotspot }),
  verb: ([verb, hotspot]) => ({ type: 'verb', verb, hotspot }),
  use: ([item, hotspot]) => ({ type: 'use', item, hotspot }),
  combine: ([item, on]) => ({ type: 'combine', item, on }),
  item: ([item]) => ({ type: 'look', item }),
  ask: ([note]) => ({ type: 'ask', note }),
  show: ([item]) => ({ type: 'present', item }),
  choose: ([n]) => ({ type: 'choose', option: Number(n) - 1 }),
};
const others = {
  begin: (id) => game.run(`running.jump(${JSON.stringify(situation(def, id))})`),
  set: async (facts) => {
    const state = await game.state();
    for (const fact of facts.split('+')) {
      const [flag, value = 'true'] = fact.split('=');
      if (!(flag in state.flags)) throw new Error(`The game has no flag ${flag}`);
      state.flags[flag] = /^(true|false|null|-?\d+)$/.test(value) ? JSON.parse(value) : value;
    }
    await game.run(`running.jump(${JSON.stringify(state)})`);
  },
  go: async (view) => {
    await game.run(`running.jump(${JSON.stringify({ ...(await game.state()), view })})`);
  },
  give: async (things) => {
    const state = await game.state();
    const items = [...new Set([...state.items, ...things.split('+')])];
    await game.run(`running.jump(${JSON.stringify({ ...state, items })})`);
  },
  solve: async () => {
    const state = await game.state();
    const puzzle = def.puzzles?.[state.puzzle];
    const at = puzzle && solutionOf(puzzle, state);
    if (at === undefined) throw new Error('No puzzle is open that can be solved now');
    if (!(await act({ type: 'try', at }, state))) throw new Error('This puzzle has to be solved by hand');
  },
  tap: (selector) => game.tap(selector),
  press: (key) => game.press(key),
  button: (name) => pressed(name),
  turn: (name) => pressed(name, 'right'),
  at: async (point) => {
    await game.click(...point.split(',').map(Number));
  },
  type: (word) => game.type(word),
  wait: (ms) => game.sleep(Number(ms)),
  shot: (to) => game.shot(`screenshots/try-${to}.png`),
  state: async () => console.log(JSON.stringify(await game.state(), null, 1)),
  see: async () => {
    const { goal, here, carried } = await game.run(SEEN);
    if (goal) console.log(`  to do: ${goal}`);
    console.log(`  here: ${here.map(({ name }) => name).join(' | ')}`);
    console.log(`  carried: ${carried.map(({ name }) => name).join(' | ')}`);
    open = '';
  },
  hints: async () => {
    const all = await hinted();
    for (const [i, { title, shown, more }] of all.entries())
      console.log(`  ${i + 1}) ${title} (${shown.length} told${more ? '' : ', and that is all'})`);
    if (all.length === 0) console.log('  There is no help for anything now');
  },
  hint: async (n) => {
    const { id } = (await hinted())[Number(n) - 1] ?? {};
    if (id === undefined) throw new Error(`There is no hint ${n}`);
    await game.run(`(() => { const { hints } = running.state;
      running.state = { ...running.state, hints: { ...hints, [${JSON.stringify(id)}]: (hints[${JSON.stringify(id)}] ?? 0) + 1 } }; })()`);
    console.log(
      `  ${hintEntries(def, await game.state())
        .find((hint) => hint.id === id)
        .shown.at(-1)}`,
    );
  },
};
/** What is on the screen, by the names that a player reads. */
const SEEN = `(() => {
  const all = (where) => [...document.querySelectorAll(where)].map((e) => ({ id: e.dataset.id, name: e.getAttribute('aria-label') }));
  return { goal: document.querySelector('.goal:not([hidden])')?.textContent, here: all('.hotspots [data-id]'), carried: all('.inventory .item[data-id]'),
    topics: [...document.querySelectorAll('.topics [data-topic]')].map((e) => ({ id: e.dataset.topic.replace(/^[a-z]+:/, ''), name: e.getAttribute('aria-label') ?? e.textContent.trim() })) };
})()`;
/** Questions for which there is help now. */
const hinted = async () => hintEntries(def, await game.state()).filter(({ solved }) => !solved);
/** What can be pressed in front of the picture, with its name. */
const BUTTONS = `[...document.querySelectorAll('.puzzle-board, .panel, .container-box')].filter((e) => e.offsetParent !== null || e.getClientRects().length)
  .flatMap((e) => [...e.querySelectorAll('button:not(:disabled), [role="button"]')]).filter((e) => e.getClientRects().length)
  .map((e) => ({ e, name: (e.getAttribute('aria-label') ?? e.textContent).replace(/\\s+/g, ' ').trim() }))`;
const pressed = async (name, button = 'left') => {
  const found = await game.run(`(() => {
    for (const e of document.querySelectorAll('[data-pressed]')) e.removeAttribute('data-pressed');
    const one = ${BUTTONS}.find(({ name }) => name.toLowerCase().replaceAll('’', "'") === ${JSON.stringify(name.toLowerCase().replaceAll('’', "'"))});
    one?.e.setAttribute('data-pressed', '');
    return one !== undefined;
  })()`);
  if (!found) throw new Error(`There is no button called ${name}`);
  await game.tap('[data-pressed]', button);
  open = '';
};
/** A name as it is on the screen becomes the id. Whoever knows the ids may use them. */
const idOf = async (name) => {
  const { here, carried, topics } = await game.run(SEEN);
  const all = [...here, ...carried, ...topics];
  if (all.some(({ id }) => id === name)) return name;
  const same = (one) => one.toLowerCase().replaceAll('’', "'").trim();
  return all.find((one) => same(one.name ?? '') === same(name))?.id ?? name;
};
mkdirSync('screenshots', { recursive: true });
const tell = () => {
  for (const line of game.heard.splice(0)) console.log(`  ${line}`);
};
/** Writes down every sound that is asked for, whether this computer can play it or not. Steps are only counted. */
const EAR = `(() => {
  const { sound } = running;
  const ear = (window.ear = { once: [], steps: {}, around: '', music: '' });
  const { play, setLoops, setMusic } = sound;
  const feet = new Set();
  const { steps } = running.show;
  if (steps) running.show.steps = (...of) => { const all = steps(...of); for (const one of [all ?? []].flat()) feet.add(one); return all; };
  sound.play = (name, ...more) => {
    if (feet.has(name)) { const kind = name.replace(/-\\d+$/, ''); ear.steps[kind] = (ear.steps[kind] ?? 0) + 1; }
    else if (!sound.passedOver?.()) ear.once.push(name);
    return play.call(sound, name, ...more);
  };
  sound.setLoops = (loops, ...more) => { ear.around = Object.keys(loops).join(', ') || 'nothing'; return setLoops.call(sound, loops, ...more); };
  sound.setMusic = (music, ...more) => { ear.music = music?.name ?? 'none'; return setMusic.call(sound, music, ...more); };
})()`;
let around = '';
const tellSounds = async () => {
  if (!process.env.SOUNDS) return;
  const ear = await game.run(
    '(() => { const { once, steps } = ear; ear.once = []; ear.steps = {}; return { ...ear, once, steps }; })()',
  );
  const feet = Object.entries(ear.steps).map(([kind, n]) => `${n} steps on ${kind}`);
  if (ear.once.length + feet.length > 0) console.log(`  (heard: ${[...ear.once, ...feet].join(', ')})`);
  const now = `all the time: ${ear.around}; music: ${ear.music}`;
  if (now !== around) console.log(`  (${now})`);
  around = now;
};
/** What the player has in front of them: answers, a puzzle, a container or a panel. */
const OPEN = `(() => {
  const { state, panels } = running;
  const answers = [...document.querySelectorAll('.options button')].map((b, i) => (i + 1) + ') ' + b.textContent.trim());
  const topics = [...document.querySelectorAll('.topics [data-topic]')].map((b) => b.getAttribute('aria-label') ?? b.textContent.trim());
  const front = panels.open ? 'a panel' : state.puzzle !== null ? 'the puzzle ' + state.puzzle : state.box !== null ? 'the container ' + state.box : '';
  if (front) {
    const text = [...document.querySelectorAll('.puzzle-board, .panel, .container-box')].filter((e) => e.getClientRects().length)
      .map((e) => e.innerText.replace(/\\s*\\n\\s*/g, ' / ').trim()).filter(Boolean);
    return [front + ' is open', ...text.map((t) => '“' + t + '”'), 'buttons: ' + ${BUTTONS}.map(({ name }) => name).join(' | ')];
  }
  return [...answers, ...(topics.length ? ['to talk about: ' + topics.join(', ')] : [])];
})()`;
let open = '';
const tellOpen = async () => {
  const now = await game.run(OPEN);
  if (String(now) !== open) for (const one of now) console.log(`    ${one}`);
  open = String(now);
};
/** Listens until the player is in charge. What has been opened stays open. */
const settle = async () => {
  await game.sleep(60);
  await game.until('!running.walking', 60_000);
  await game.settle(undefined, true);
  // A board that is still coming down would be clicked beside the word that is meant.
  await game.until('!document.querySelector(".puzzle-board")?.getAnimations().length');
  tell();
  await tellSounds();
  await tellOpen();
};
try {
  await game.until('!!document.querySelector(".title-screen .main:not(:disabled)")');
  if (process.env.SOUNDS) await game.run(EAR);
  await game.begin();
  await settle();
  const does = async (step) => {
    const [, kind = '', rest = ''] = step.match(/^([^:]+):?(.*)$/s) ?? [];
    console.log(step);
    if (kind in others) await others[kind](rest);
    else if (kind in kinds) {
      const of = kind === 'choose' ? [rest] : await Promise.all(rest.split('+').map(idOf));
      if (!(await act(kinds[kind](of), await game.state())))
        throw new Error(`Nobody knows how to do ${step} with the mouse`);
    } else
      throw new Error(`No such step: ${step}. There are ${Object.keys({ ...kinds, ...others }).join(', ')}`);
    await settle();
  };
  for (const step of steps) if (step !== '-') await does(step);
  if (steps.at(-1) === '-') {
    console.log('READY');
    for await (const step of createInterface({ input: process.stdin })) {
      // What can not be done is told, and the game goes on.
      await does(step.trim()).catch((error) => {
        tell();
        console.log(`  NOT DONE  ${error.message}`);
      });
      console.log('READY');
    }
  }
} catch (error) {
  tell();
  console.log(`STOPPED  ${error.message}${open && `. In front of the player: ${open}`}`);
  await game.shot('screenshots/try-stopped.png').catch(() => {});
  process.exitCode = 1;
}
for (const problem of new Set(game.problems)) console.log(`WRONG  ${problem}`);
await game.close();
await server.close();
