import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { openGame } from './browser.mjs';

/**
 * Checks the engine in a real browser, in the test room and all at the same time. Starts a server of its own unless
 * it gets the address of one.
 *
 *     node tools/checks.mjs [folder for the pictures] [address of the test room]
 *
 * `CHECKS=journal,talk` runs only those with one of the words in their name.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const folder = process.argv[2] ?? resolve(root, 'screenshots');
mkdirSync(folder, { recursive: true });

const line = '.captions .line';
const text = `document.querySelector('${line} .text').textContent`;
const OUTSIDE = ['Something falls shut', 'Outside.', 'It is as plain'];

/** Writes down every text and how long it was there, in milliseconds. */
const watchText = (game) =>
  game.run(`window.texts = []; (function look() {
    const line = document.querySelector('${line}');
    const text = line.hidden ? '' : line.querySelector('.text').textContent;
    const now = performance.now();
    if (texts.at(-1)?.text !== text) texts.push({ text, from: now, ms: 0, waits: !line.querySelector('.more').hidden });
    texts.at(-1).ms = now - texts.at(-1).from;
    requestAnimationFrame(look);
  })()`);
const textsSeen = async (game) =>
  JSON.parse(await game.run('JSON.stringify(texts)')).filter((t) =>
    OUTSIDE.some((o) => t.text.startsWith(o)),
  );

const middleOf = (game, selector) =>
  game.run(
    `(() => { const b = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`,
  );
const inWindow = (game, selector) =>
  game.run(`[...document.querySelectorAll(${JSON.stringify(selector)})].every((e) => {
    const b = e.getBoundingClientRect(); return b.width === 0 || (b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight); })`);
const targetSizes = (game) =>
  game.run(`[...document.querySelectorAll('.hotspots [data-id], .hud-button:not([hidden])')].map((e) => {
    const b = e.getBoundingClientRect(); return [e.dataset.id ?? e.className, Math.min(b.width, b.height)]; })`);

async function resume(game) {
  await game.reload();
  await game.tap('.start .main');
  await game.until('!document.querySelector(".title-screen")');
}

/** Moves the focus with the keyboard until it is on something with this name. */
async function reach(game, name) {
  for (let i = 0; i < 40; i++) {
    const label = await game.run('document.activeElement?.getAttribute("aria-label") ?? ""');
    if (label.startsWith(name)) return;
    await game.press('Tab');
  }
  throw new Error(`Tab never reached ${name}`);
}

/** Never presses Enter once the player is in charge again: that would do the same thing a second time. */
async function enterUntilFree(game) {
  for (let i = 0; i < 60; i++) {
    await game.sleep(200);
    if (!(await game.run('running.busy'))) return;
    await game.press('Enter');
  }
  throw new Error('The player never got in charge again');
}

const checks = {
  async 'text goes on without a click'(game) {
    await watchText(game);
    await game.tap('[data-id="door"]');
    await game.until('!running.busy', 40_000);
    // The player is in charge in the same frame as the last text comes, so the list may be a frame behind.
    await game.until(`texts.at(-1).text.startsWith("${OUTSIDE[2]}")`, 2000);
    const seen = await textsSeen(game);
    assert.deepEqual(
      seen.map((t, i) => t.text.startsWith(OUTSIDE[i])),
      [true, true, true],
    );
    assert.deepEqual(
      seen.map((t) => t.waits),
      [true, true, false],
    );
    for (const { text, ms } of seen.slice(0, 2)) assert.ok(ms > 1400 + 60 * text.length, `${ms} ms: ${text}`);
    await game.sleep(500);
    await game.tap(line);
    assert.equal(await game.run(`document.querySelector('${line}').hidden`), true);
  },
  async 'text waits if the player wants that'(game) {
    await game.tap('[data-id="door"]');
    await game.until(`${text}.startsWith("${OUTSIDE[0]}")`);
    await game.sleep(5000);
    assert.ok((await game.run(text)).startsWith(OUTSIDE[0]));
    assert.equal(await game.run('running.busy'), true);
    // The window is higher than the picture, so this is on the black bar.
    await game.click(6, 6);
    await game.until(`${text}.startsWith("${OUTSIDE[1]}")`);
  },
  async 'hurried clicks skip no text'(game) {
    await watchText(game);
    const [x, y] = await middleOf(game, '[data-id="door"]');
    // The door may be clicked again after the last text, so only the first round counts.
    for (const end = Date.now() + 900; Date.now() < end; await game.sleep(90)) await game.click(x, y);
    await game.settle();
    const seen = (await textsSeen(game)).slice(0, 3);
    assert.deepEqual(
      seen.map((t, i) => t.text.startsWith(OUTSIDE[i])),
      [true, true, true],
    );
    for (const { text, ms } of seen.slice(0, 2)) assert.ok(ms > 300, `${ms} ms: ${text}`);
  },
  async 'hurried clicks do not cut a show short before it has been seen'(game) {
    await game.run(`window.busy = []; (function look() {
      if (running.busy !== (busy.length % 2 === 1)) busy.push(performance.now());
      requestAnimationFrame(look);
    })()`);
    const [x, y] = await middleOf(game, '[data-id="lamp"]');
    for (const end = Date.now() + 1000; Date.now() < end; await game.sleep(90)) await game.click(x, y);
    await game.settle();
    // The show takes a second and a half, and a click can end it once it has been on for a while.
    await game.until('busy.length >= 2', 2000);
    const [from, to] = await game.run('busy');
    assert.ok(to - from > 700, `it was over in ${Math.round(to - from)} ms`);
  },
  async 'what happens does not look like a reply'(game) {
    const look = () =>
      game.run(`(() => { const l = document.querySelector('${line}'); const s = document.querySelector('.stage').getBoundingClientRect();
        return { apart: l.classList.contains('apart'), box: getComputedStyle(l).backgroundColor, bottom: (l.getBoundingClientRect().bottom - s.top) / s.height }; })()`);
    await game.tap('[data-id="door"]');
    await game.until(`${text}.startsWith("${OUTSIDE[0]}")`);
    const event = await look();
    await game.settle();
    const reply = await look();
    assert.deepEqual([event.apart, reply.apart], [true, false]);
    assert.notEqual(event.box, reply.box);
    assert.ok(event.bottom < 0.17 && reply.bottom > 0.8, JSON.stringify({ event, reply }));
  },
  async 'keyboard only'(game) {
    await reach(game, 'Chest');
    await game.press('Enter');
    await game.until('running.state.view === "chest" && !running.busy');
    await reach(game, 'Lock');
    await game.press('Enter');
    await game.until(`!running.busy && ${text} === "Shut."`);
    await game.press('Escape');
    await game.until('running.state.view === "room" && !running.busy');
    // Only the keyboard moves the text on here.
    await reach(game, 'Lamp');
    await game.press('Enter');
    await enterUntilFree(game);
    assert.equal((await game.state()).variant, 'night');
    await game.press('j');
    await game.until('!!document.querySelector(".journal-panel")');
    await game.press('Escape');
    await game.until('!document.querySelector(".journal-panel")');
    await game.press('h');
    await game.until('!!document.querySelector(".hotspots.reveal")');
    await game.shot(`${folder}/engine-reveal.png`);
    await game.press('Escape');
    await game.until('!!document.querySelector(".settings-panel")');
  },
  async 'the journal has the name that the game gives it'(game) {
    assert.equal(
      await game.run('document.querySelector(".hud-journal").getAttribute("aria-label")'),
      'Notes and hints (J)',
    );
    await game.point(...(await middleOf(game, '.hud-journal')));
    await game.until('document.querySelector(".cursor .label").textContent === "Notes and hints (J)"');
    await game.press('j');
    await game.until('document.querySelector(".journal-panel")?.getAttribute("aria-label") === "Notes"');
    assert.equal(await game.run('document.querySelector(".book .page h2").textContent'), 'What is here');
  },
  async 'a double click opens the journal and leaves it open'(game) {
    const [x, y] = await middleOf(game, '.hud-journal');
    const open = () => game.run('!!document.querySelector(".journal-panel")');
    await game.run(
      `window.presses = []; addEventListener('pointerdown', (e) => presses.push(e.timeStamp), true)`,
    );
    for (const between of [60, 120, 200]) {
      // On a busy computer the clicks may come too far apart to be a double click. Then they are tried again.
      let apart = Number.POSITIVE_INFINITY;
      for (let tries = 0; tries < 8 && apart > 330; tries++) {
        if (await open()) await game.press('Escape');
        await game.click(x, y);
        await game.sleep(between);
        await game.click(x, y);
        await game.sleep(500);
        apart = Math.round(await game.run('presses.at(-1) - presses.at(-2)'));
      }
      assert.ok(apart <= 330, `no double click could be made, the last one took ${apart} ms`);
      assert.equal(await open(), true, `closed by a second click after ${apart} ms`);
      // Later a click beside the pages closes it.
      await game.click(6, 6);
      await game.sleep(300);
      assert.equal(await open(), false);
    }
  },
  async 'hints come one at a time, and the answer is marked'(game) {
    await game.spot('chest');
    await game.press('j');
    const shown = () => game.run('document.querySelectorAll(".hint p").length');
    const button = () => game.run('document.querySelector(".hint button")?.textContent ?? ""');
    const asked = [];
    for (let i = 0; i < 3; i++) {
      asked.push(await button());
      await game.tap('.hint button');
      assert.equal(await shown(), i + 1);
    }
    assert.deepEqual(asked, ['Give me a hint', 'A little more', 'Tell me the answer']);
    assert.equal(await button(), '');
    assert.equal((await game.state()).hints.chest, 3);
    await game.shot(`${folder}/engine-journal.png`);
  },
  async 'things are held, used and looked at, and the way out is found'(game) {
    await game.spot('lamp', 'chest', 'lock', 'coin');
    // It is too dark to use the coin, and the game says so.
    await game.tap('.item[data-id="coin"]');
    await game.settle();
    assert.equal(await game.run(text), 'Too dark to find it in the pocket.');
    await game.spot('back', 'lamp', 'hold:coin', 'guard', 'door');
    const { items, flags } = await game.state();
    assert.deepEqual([items, flags.coin, flags.free], [[], 'given', true]);
  },
  async 'saving, and going on after a reload'(game) {
    await game.spot('lamp', 'chest', 'lock', 'coin', 'back', 'lamp');
    const before = await game.state();
    await resume(game);
    assert.deepEqual(await game.state(), before);
    await game.spot('hold:coin', 'guard');
    assert.equal((await game.state()).flags.coin, 'given');
  },
  async 'a talk by keyboard, and going on after a reload'(game) {
    await game.spot('guard');
    const options = () =>
      game.run(`[...document.querySelectorAll('.options button')].map((b) => b.textContent)`);
    assert.deepEqual(await options(), ['May I leave?', 'Is there a chest?', 'Nothing.']);
    await game.shot(`${folder}/engine-talk.png`);
    const before = await game.state();
    await resume(game);
    assert.deepEqual(await game.state(), before);
    await game.until(`document.querySelectorAll('.options button').length === 3`);
    // The first answer has the focus, so Enter picks it.
    await game.press('Enter');
    await enterUntilFree(game);
    assert.equal(await game.run(text), 'For a coin.');
    assert.equal((await game.state()).talk, null);
  },
  async 'another look is taken into use and remembered'(game) {
    const look = () => game.run('document.querySelector(".stage").dataset.look');
    const first = await look();
    await game.press('l');
    await game.until(
      `document.querySelector('.stage').dataset.look !== ${JSON.stringify(first)} && !running.busy`,
    );
    assert.equal(await game.run('running.picture.darkness'), 0);
    const second = await look();
    await resume(game);
    assert.equal(await look(), second);
  },
  async 'a small window with the largest text'(game) {
    assert.deepEqual(
      (await targetSizes(game)).filter(([, size]) => size < 43.5),
      [],
    );
    await game.spot('guard');
    assert.ok(await inWindow(game, '.line, .options button, .hud-button'), 'something is outside the window');
    await game.shot(`${folder}/engine-small-talk.png`);
    await game.leaveTalk();
    await game.press('j');
    assert.ok(await inWindow(game, '.book, .journal-panel .close'), 'the journal is outside the window');
    await game.shot(`${folder}/engine-small-journal.png`);
  },
};

const settings = (values) => ({ 'test-room.settings': values });
/** The guard has been paid and the door can be opened. */
const paid = {
  'test-room.save.auto': {
    game: 'test-room',
    version: 2,
    state: {
      view: 'room',
      variant: 'day',
      flags: { chest: 'open', coin: 'given', lamp: true, met: true, free: false },
      items: [],
      talk: null,
      counts: {},
      hints: {},
    },
  },
};
const windows = {
  'text goes on without a click': { stored: paid },
  'text waits if the player wants that': {
    width: 1200,
    height: 900,
    stored: { ...paid, ...settings({ autoText: false }) },
  },
  'hurried clicks skip no text': { stored: paid },
  'what happens does not look like a reply': { stored: paid },
  'a small window with the largest text': { width: 1024, height: 576, stored: settings({ textSize: 1.5 }) },
};

const server = process.argv[3]
  ? undefined
  : await createServer({ root, logLevel: 'error', server: { port: 0 } });
await server?.listen();
const url = process.argv[3] ?? new URL('tests/room/index.html', server.resolvedUrls.local[0]).href;

const words = process.env.CHECKS?.split(',') ?? [''];
const wanted = Object.entries(checks).filter(([name]) => words.some((w) => name.includes(w)));
const results = await Promise.all(
  wanted.map(async ([name, check], i) => {
    const game = await openGame(url, windows[name] ?? {});
    try {
      await game.until('!!document.querySelector(".title-screen .main:not(:disabled)")');
      await game.begin();
      await game.settle();
      await check(game);
      assert.deepEqual(game.problems, []);
      return `ok      ${name}`;
    } catch (error) {
      await game.shot(`${folder}/engine-failed-${i}.png`).catch(() => {});
      process.exitCode = 1;
      return `FAILED  ${name}\n${error.stack}\n${game.heard.slice(-5).join('\n')}`;
    } finally {
      await game.close();
    }
  }),
);
await server?.close();
console.log(results.join('\n'));
