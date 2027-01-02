import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { atticChecks, atticPages, atticWindows } from './attic-checks.mjs';
import { openGame } from './browser.mjs';
import { edgeChecks, edgePages, edgeWindows } from './edge-checks.mjs';
import { handsChecks, handsWindows } from './hands-checks.mjs';
import { harbourChecks, harbourPages, harbourWindows } from './harbour-checks.mjs';
import { theatreChecks, theatrePages, theatreWindows } from './theatre-checks.mjs';
import { workshopChecks, workshopPages } from './workshop-checks.mjs';
import { worldChecks, worldPages } from './world-checks.mjs';

/**
 * Checks the engine in a real browser, in the test room and the test yard. Starts a server of its own unless it gets
 * the address of one.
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
    // A text is on the screen until the frame in which another one takes its place.
    if (texts.length > 0) texts.at(-1).ms = now - texts.at(-1).from;
    if (texts.at(-1)?.text !== text) texts.push({ text, from: now, ms: 0, waits: !line.querySelector('.more').hidden });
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
    const label = await game.run(
      'document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? ""',
    );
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
  async 'text goes on without a click if the player wants that'(game) {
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
  async 'text waits for a click'(game) {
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
    // What is new stands below it, and does not jump when it has been read.
    await game.run(
      `document.querySelector('.notices').append(Object.assign(document.createElement('button'), { className: 'notice', textContent: 'You know now: a name' }))`,
    );
    const top = () => game.run('document.querySelector(".notice").getBoundingClientRect().top');
    const noticed = await top();
    assert.ok(
      noticed >= (await game.run(`document.querySelector('${line}').getBoundingClientRect().bottom`)),
      `${noticed}`,
    );
    await game.settle();
    const reply = await look();
    assert.equal(await top(), noticed);
    await game.run('document.querySelector(".notice").remove()');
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
    // At the upper edge of the window the name is still whole, and so it is beside something in the hand.
    for (const held of [false, true]) {
      const top = await game.run(`(() => {
        const cursor = document.querySelector('.cursor');
        const [item, name] = [cursor.querySelector('.held'), cursor.querySelector('.label')];
        const before = [item.hidden, name.hidden, name.textContent];
        [item.hidden, name.hidden, name.textContent] = [${!held}, false, 'a name'];
        window.dispatchEvent(new PointerEvent('pointermove', { clientX: 600, clientY: 2, bubbles: true }));
        const { top } = name.getBoundingClientRect();
        [item.hidden, name.hidden, name.textContent] = before;
        return top;
      })()`);
      assert.ok(top >= 0, `The name is cut at the upper edge: ${top}`);
    }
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
        // On a slow computer the clicks alone take longer than that. Then they are sent without waiting in between.
        if (tries < 4) {
          await game.click(x, y);
          await game.sleep(between);
          await game.click(x, y);
        } else await game.doubleClick(x, y);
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
    await game.press('Escape');
    await game.until('!document.querySelector(".journal-panel")');
  },
  async 'hints by keyboard alone'(game) {
    await game.spot('chest');
    await game.press('j');
    await reach(game, 'Give me a hint');
    // The next line of the same hint is always under the same finger.
    await game.press('Enter', 3);
    assert.equal((await game.state()).hints.chest, 3);
    assert.equal(await game.run('document.activeElement.getAttribute("aria-label")'), 'Close');
    await game.press('Escape');
    await game.until('!document.querySelector(".journal-panel")');
    // A page is left with Escape even when nothing in it has the focus.
    await game.press('j');
    await game.run('document.activeElement.blur()');
    await game.press('Escape');
    await game.until('!document.querySelector(".journal-panel")');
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
    // An answer that has only just come can not be picked by a hurried key.
    await game.until('performance.now() > running.ended + 400');
    // The first answer has the focus, so Enter picks it.
    await game.press('Enter');
    await enterUntilFree(game);
    assert.equal(await game.run(text), 'For a coin.');
    assert.equal((await game.state()).talk, null);
  },
  async 'hurried clicks give no answer that has not been seen'(game) {
    /** Clicks in every frame, as fast as nobody can, until the answers have been there for a moment. */
    const hurry = async (click) => {
      await game.run(`window.there = 0; window.clicks = 0;
        new MutationObserver((_, me) => {
          if (!document.querySelector('.options button')) return;
          window.there = performance.now(); me.disconnect();
        }).observe(document.querySelector('.options'), { childList: true });
        (function again() {
          if (there && performance.now() - there > 150) return void (window.over = true);
          window.over = false; clicks++; ${click};
          requestAnimationFrame(again);
        })()`);
      await game.tap('.hotspots [data-id="guard"]');
      await game.until('there && over', 10_000);
      assert.equal(await game.run(`document.querySelectorAll('.options button').length`), 3);
      assert.equal(await game.run('running.busy'), false);
      assert.ok((await game.run('clicks')) > 1);
    };
    await game.spot('guard');
    const [x, y] = await middleOf(game, '.options button');
    await game.leaveTalk();
    // The mouse stands where the first answer comes, and clicks on nothing but the text and the answers.
    await hurry(`document.elementFromPoint(${x}, ${y})?.closest('.shield, .options button')?.click()`);
    await game.leaveTalk();
    // Enter moves the text on, and presses the answer that has the focus.
    await hurry(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      document.activeElement?.closest('.options button')?.click()`);
    // And a moment later they do listen.
    await game.sleep(400);
    await game.press('Enter');
    await enterUntilFree(game);
    assert.equal(await game.run(text), 'For a coin.');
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

/** Where a figure is, and which way it looks. */
const placeOf = (game, id) => game.run(`running.picture.figures.placeOf(${JSON.stringify(id)}) ?? null`);
const near = (a, b, far = 8) => Math.hypot(a.x - b.x, a.y - b.y) < far;
const standsAt = async (game, id, spot) => {
  const place = await placeOf(game, id);
  assert.ok(
    place && near(place, spot),
    `${id} is at ${JSON.stringify(place)}, not at ${JSON.stringify(spot)}`,
  );
  return place;
};
/** Writes down in every frame where the walker is and what is said. */
const watchWalk = (game) =>
  game.run(`window.steps = []; (function look() {
    const { x, y } = running.picture.figures.placeOf('walker');
    const line = document.querySelector('${line}');
    steps.push({ x, y, walking: running.walking, text: line.hidden ? '' : line.querySelector('.text').textContent });
    requestAnimationFrame(look);
  })()`);
/** Clicks something and does not wait. The hero has just set out when this is over. */
const setOut = async (game, name) => {
  await game.tap(`[data-id="${name}"]`);
  assert.equal(await game.run('running.walking'), true, `nobody walks to the ${name}`);
};

/** What somebody who walks brings with it, in the test yard. */
const yardChecks = {
  async 'the button of the looks can be reached in a scene'(game) {
    await game.run('document.querySelector(".skip").hidden = false');
    for (const [w, h] of [
      [1920, 1080],
      [1024, 576],
    ]) {
      await game.send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await game.sleep(300);
      const [look, skip] = await game.run(`['.hud-look', '.skip'].map((one) => {
        const { top, bottom } = document.querySelector(one).getBoundingClientRect(); return [top, bottom]; })`);
      assert.ok(look[1] - look[0] > 40 && skip[0] > look[1], `${look} and ${skip}`);
    }
  },
  async 'the tools know where every face is'(game) {
    // The play-through looks whether a text lies over one.
    const heads = await game.run('running.picture.figures.heads');
    assert.ok(heads.length > 1);
    for (const { id, x, y, w, h } of heads) {
      const at = await placeOf(game, id);
      const [middle, high] = [x + w / 2 - at.x, at.y - (y + h / 2)];
      assert.ok(Math.abs(middle) < at.tall * 0.3, `the face of ${id} is ${middle} beside its feet`);
      assert.ok(high > at.tall * 0.7 && high < at.tall, `the face of ${id} is ${high} of ${at.tall} high`);
      const [wide, tall] = [w / at.tall, h / at.tall];
      assert.ok(
        wide > 0.04 && wide < 0.4 && tall > 0.04 && tall < 0.3,
        `the face of ${id} is ${wide} x ${tall}`,
      );
    }
  },
  async 'somebody walks to a thing before anything is said'(game) {
    await watchWalk(game);
    await game.spot('well');
    assert.equal(await game.run(text), 'Deep. There is a bucket down there.');
    const place = await standsAt(game, 'walker', { x: 420, y: 760 });
    assert.equal(place.faces, 'left');
    const steps = await game.run('steps');
    assert.ok(steps.filter((s) => s.walking).length > 1, 'the walk was not seen');
    assert.deepEqual(
      steps.filter((s) => s.walking && s.text),
      [],
    );
  },
  async 'a second click is there at once'(game) {
    await setOut(game, 'gate');
    await game.tap('[data-id="gate"]');
    assert.equal(await game.run('running.walking'), false);
    await standsAt(game, 'walker', { x: 1700, y: 730 });
    await game.until(`${text} === "Not while I stand here."`);
  },
  async 'a click on something else on the way changes the goal'(game) {
    await watchWalk(game);
    await setOut(game, 'gate');
    await game.spot('well');
    await standsAt(game, 'walker', { x: 420, y: 760 });
    const said = new Set((await game.run('steps')).map((s) => s.text).filter(Boolean));
    assert.deepEqual([...said], ['Deep. There is a bucket down there.']);
  },
  async 'a click on the ground walks there, around what is in the way'(game) {
    await watchWalk(game);
    const to = { x: 1400, y: 760 };
    await game.click(to.x, to.y);
    assert.equal(await game.run('running.walking'), true);
    await game.until('!running.walking');
    await standsAt(game, 'walker', to);
    const steps = await game.run('steps');
    assert.deepEqual(
      steps.filter(({ x, y }) => x > 880 && x < 1040 && y > 780 && y < 860),
      [],
    );
    // Whoever is further up is behind the pillar, and smaller.
    const order = () =>
      game.run(
        `running.picture.figures.all.get('walker').box.depth - running.picture.layers.shown.get('pillar').image.depth`,
      );
    assert.ok((await order()) < 0);
    const { scale } = await placeOf(game, 'walker');
    await game.click(700, 980);
    await game.until('!running.walking');
    assert.ok((await order()) > 0);
    assert.ok((await placeOf(game, 'walker')).scale > scale);
  },
  async 'a click that puts the settings away stays with them'(game) {
    const { x, y } = await placeOf(game, 'walker');
    // A click right after the first scene would still belong to the text.
    await game.until('performance.now() > running.ended + 400');
    await game.press('Escape');
    await game.until('!!document.querySelector(".settings-panel")');
    await new Promise((later) => setTimeout(later, 500));
    // Beside the sheet, where there is ground below it.
    await game.click(60, 1000);
    await game.until('!document.querySelector(".settings-panel")');
    assert.equal(await game.run('running.walking'), false);
    const after = await placeOf(game, 'walker');
    assert.deepEqual([after.x, after.y], [x, y]);
    // The next one is for the picture again.
    await game.click(700, 980);
    assert.equal(await game.run('running.walking'), true);
  },
  async 'a click where no feet can be leads as near to it as they can'(game) {
    await watchWalk(game);
    // A click right after the first scene would still belong to the text.
    await game.until('performance.now() > running.ended + 400');
    const floor = await game.run('running.picture.figures.floor.area');
    const [left, right] = [Math.min(...floor.map(([x]) => x)), Math.max(...floor.map(([x]) => x))];
    const isOn = () =>
      game.run(`(async () => {
      const { onFloor } = await import('/core/walk.ts');
      return onFloor(running.picture.figures.floor, running.picture.figures.placeOf('walker'));
    })()`);
    // The bare sky: right under it, as far up as the ground goes.
    await game.click(1300, 60);
    assert.equal(await game.run('running.walking'), true);
    await game.until('!running.walking');
    const under = await placeOf(game, 'walker');
    assert.ok(Math.abs(under.x - 1300) < 60 && under.x > left && under.x < right, `stands at ${under.x}`);
    assert.equal(await isOn(), true);
    // Who is there already turns that way and takes no step.
    await game.click(1300, 60);
    assert.equal(await game.run('running.walking'), false);
    assert.deepEqual(await placeOf(game, 'walker').then(({ x, y }) => [x, y]), [under.x, under.y]);
    // Another click on the way leads somewhere else, and a second one on the same spot is faster.
    await game.click(300, 60);
    await game.click(700, 60);
    await game.click(700, 60);
    await game.until('!running.walking');
    assert.ok(Math.abs((await placeOf(game, 'walker')).x - 700) < 60);
  },
  async 'the last click that hurries a text sends nobody away'(game) {
    await game.spot('well');
    const { x } = await placeOf(game, 'walker');
    await game.run(`(() => { running.ended = performance.now(); })()`);
    await game.click(1300, 60);
    assert.equal(await game.run('running.walking'), false);
    assert.equal((await placeOf(game, 'walker')).x, x);
    // A little later it is meant.
    await game.sleep(500);
    await game.click(1300, 60);
    assert.equal(await game.run('running.walking'), true);
  },
  async 'whoever leaves after their last word is there until it has been read'(game) {
    await game.run(`(() => {
      const { cast } = running.show;
      running.show.cast = (state, from) => cast(state, from).filter(({ id }) => id !== 'keeper' || state.talk?.id === 'bye');
      const { state } = running;
      const talk = { id: 'bye', node: 'bye' };
      running.picture.figures.place('keeper', { x: 700, y: 900 });
      running.shown = { ...state, talk };
      running.perform(state, [{ type: 'say', line: { text: 'I have to go.' } }, { type: 'show', state }]);
    })()`);
    const there = 'running.picture.figures.heads.some(({ id }) => id === "keeper")';
    await game.until(`${text} === "I have to go."`);
    await game.sleep(600);
    assert.deepEqual(await game.run(`[running.busy, ${there}]`), [true, true]);
    await game.click(640, 8);
    await game.until(`!running.busy && !${there}`);
    // Nobody is heard who is not there.
    assert.equal(await game.run(`document.querySelector('${line}').hidden`), true);
  },
  async 'things are used on each other, and the yard is left'(game) {
    await game.tap('.item[data-id="string"]');
    await game.point(...(await middleOf(game, '.item[data-id="nail"]')));
    await game.until('document.querySelector(".cursor .label").textContent === "Use string on: bent nail"');
    await game.tap('.item[data-id="nail"]');
    await game.until(`!running.busy && ${text} === "A hook on a string."`);
    assert.deepEqual((await game.state()).items, ['apple', 'hook']);
    await game.spot('hold:hook', 'gate');
    assert.equal(await game.run(text), 'The hook has nothing to do with a gate.');
    await game.spot('hold:hook', 'well');
    await standsAt(game, 'keeper', { x: 640, y: 780 });
    await standsAt(game, 'bucket', { x: 250, y: 462 });
    await game.shot(`${folder}/yard-well.png`);
    await game.spot('gate', 'stone');
    assert.equal((await game.state()).flags.ended, true);
    await game.shot(`${folder}/yard-field.png`);
    await game.spot('field-gate');
    // Somebody who comes back comes in where they went out.
    await standsAt(game, 'walker', { x: 1700, y: 760 });
  },
  async 'what happens to carried things is seen in their pictures'(game) {
    const picture = (id) =>
      game.run(`document.querySelector('.item[data-id="${id}"] > img:not(.laid)').getAttribute('src')`);
    const held = () => game.run('running.inventory.held?.id ?? ""');
    // Only things that are meant for each other are used on each other. Another one is taken in the hand instead.
    const label = 'document.querySelector(".cursor .label").textContent';
    await game.tap('.item[data-id="string"]');
    await game.point(...(await middleOf(game, '.item[data-id="apple"]')));
    await game.until(`${label} === "apple"`);
    await game.tap('.item[data-id="apple"]');
    assert.equal(await held(), 'apple');
    await game.tap('.item[data-id="string"]');
    assert.equal(await held(), 'string');
    await game.point(...(await middleOf(game, '.item[data-id="nail"]')));
    await game.until(`${label} === "Use string on: bent nail"`);
    // Put away again: the second click is a look.
    await game.tap('.item[data-id="string"]');
    await game.settle();
    assert.deepEqual([await held(), await game.run(text)], ['', 'A long string.']);
    assert.deepEqual((await game.state()).items, ['string', 'nail', 'apple']);
    // A bite is seen, and nothing else has changed.
    const [apple, string] = [await picture('apple'), await picture('string')];
    await game.tap('.item[data-id="apple"]');
    await game.tap('.item[data-id="apple"]');
    await game.until(`!running.busy && ${text} === "Sour."`);
    assert.notEqual(await picture('apple'), apple);
    assert.equal(await picture('string'), string);
    assert.deepEqual(
      await game.run(
        `[...document.querySelectorAll('.item.changed')].map((e) => [e.dataset.id, e.ariaLabel])`,
      ),
      [['apple', 'bitten apple']],
    );
    await game.shot(`${folder}/yard-bitten.png`);
  },
  async 'somebody who climbs or jumps stays as large as before'(game) {
    const { x, y, scale } = await placeOf(game, 'walker');
    const glide = (to, how) =>
      game.run(`(window.high = [], (function look() { high.push(running.picture.figures.placeOf('walker').y); requestAnimationFrame(look); })(),
        running.picture.figures.glide('walker', ${JSON.stringify(to)}, ${JSON.stringify(how)}))`);
    await glide({ x, y: y - 500 }, { ms: 400 });
    assert.equal((await standsAt(game, 'walker', { x, y: y - 500 })).scale, scale);
    await glide({ x: x + 200, y }, { ms: 600, rise: 200, scale: 0.4 });
    assert.equal((await placeOf(game, 'walker')).scale, 0.4);
    assert.ok(Math.min(...(await game.run('high'))) < y - 500, 'there was no arc');
    // Back on the ground everything is as usual.
    await game.spot('well');
    assert.ok((await placeOf(game, 'walker')).scale > 0.7);
  },
  async 'faces change in a talk, and answers that have been tried are marked'(game) {
    const mood = (id) => game.run(`running.picture.figures.all.get(${JSON.stringify(id)}).mood ?? ''`);
    const tried = () =>
      game.run(`[...document.querySelectorAll('.options .tried')].map((b) => b.textContent)`);
    await game.spot('keeper');
    assert.deepEqual([await mood('keeper'), await mood('walker')], ['cross', 'glad']);
    assert.deepEqual(await tried(), []);
    await game.shot(`${folder}/yard-talk.png`);
    await game.say(1);
    assert.equal(await mood('walker'), '');
    // What stands between stars is said with more weight, and nobody sees the stars.
    assert.equal(await game.run(`document.querySelector('${line} .text').innerHTML`), '<em>Late</em>.');
    await game.spot('keeper');
    assert.deepEqual(await tried(), ['To know the time.']);
    await game.shot(`${folder}/yard-tried.png`);
  },
  async 'a hotspot follows its figure'(game) {
    const [x] = await middleOf(game, '[data-id="keeper"]');
    assert.ok(Math.abs(x - 1500) < 12, `the hotspot is at ${x}`);
    await game.run(`running.picture.figures.place('keeper', { x: 700, y: 900 })`);
    await game.spot('well');
    const [now] = await middleOf(game, '[data-id="keeper"]');
    assert.ok(Math.abs(now - 700) < 12, `the hotspot stayed at ${now}`);
  },
  async 'goals stand in the corner and in the journal'(game) {
    const goal = () => game.run(`document.querySelector('.goal').textContent`);
    const list = () =>
      game.run(
        `[...document.querySelectorAll('.goals li')].map((l) => [l.firstChild.textContent, l.className === 'done'])`,
      );
    assert.equal(await goal(), 'Get out of the yard');
    await game.press('j');
    await game.until('!!document.querySelector(".journal-panel")');
    assert.deepEqual(await list(), [
      ['Get out of the yard', false],
      ['Make a hook', false],
      ['Get the bucket', false],
    ]);
    await game.shot(`${folder}/yard-journal.png`);
    await game.press('Escape');
    await game.until('!document.querySelector(".journal-panel")');
    await game.spot('hold:string', 'hold:nail', 'hold:hook', 'well', 'gate');
    assert.equal(await goal(), 'Sit down');
    await game.press('j');
    await game.until('!!document.querySelector(".journal-panel")');
    assert.deepEqual(await list(), [
      ['Get out of the yard', true],
      ['Sit down', false],
    ]);
  },
  async 'walking by keyboard alone'(game) {
    await reach(game, 'Well');
    await game.press('Enter');
    await game.until(`!running.busy && ${text}.startsWith("Deep.")`);
    await standsAt(game, 'walker', { x: 420, y: 760 });
  },
  async 'the first key of a game that began at once is no hurry'(game) {
    // As if the page had been opened a moment ago, and the first scene had ended just now.
    await game.run(`(() => {
      const now = performance.now.bind(performance);
      const since = now() - 200;
      performance.now = () => now() - since;
      running.ended = performance.now();
    })()`);
    await reach(game, 'Well');
    await game.press('Enter');
    await game.until(`!running.busy && ${text}.startsWith("Deep.")`);
  },
  async 'nobody slides about in a still picture'(game) {
    await watchWalk(game);
    await game.spot('gate');
    await standsAt(game, 'walker', { x: 1700, y: 730 });
    const places = new Set((await game.run('steps')).map((s) => Math.round(s.x)));
    assert.deepEqual([...places], [500, 1700]);
  },
  async 'only the settings that the game has use for'(game) {
    await game.press('Escape');
    await game.until('!!document.querySelector(".settings-panel")');
    const names = await game.run(
      `[...document.querySelectorAll('.settings-panel :is(label, legend)')].map((l) => l.textContent)`,
    );
    assert.ok(
      names.some((n) => n.startsWith('Text size')) && names.some((n) => n.startsWith('Still picture')),
    );
    assert.ok(!names.some((n) => /scares|Ambien|Plain/.test(n)), names.join());
  },
  async 'another look, and a reload, with everybody in their places'(game) {
    await game.spot('well');
    await game.press('l');
    await game.until('document.querySelector(".stage").dataset.look === "yard-1" && !running.busy');
    await standsAt(game, 'walker', { x: 420, y: 760 });
    await game.shot(`${folder}/yard-other-look.png`);
    // The lids of this look belong to the face that is seen, and nobody has to know which one.
    const lids = (mood) =>
      game.run(`(() => {
        const one = running.picture.figures.all.get('walker');
        one.feel(${JSON.stringify(mood)});
        one.soft = undefined;
        one.speaking = 0;
        one.untilBlink = 0;
        one.step(1, false);
        const image = one.images.get('lids');
        return { seen: image?.visible ?? false, texture: image?.texture.key };
      })()`);
    const [calm, glad] = [await lids(), await lids('glad')];
    assert.ok(calm.seen && glad.seen, 'the lids are not seen');
    assert.notEqual(calm.texture, glad.texture);
    await resume(game);
    await game.until('!!running.picture.figures.placeOf("keeper")');
    await standsAt(game, 'keeper', { x: 1500, y: 780 });
  },
  async 'only somebody without drawings of the other side is turned over'(game) {
    const look = (id, faces) =>
      game.run(`(async () => {
        const { figures } = running.picture;
        figures.place('${id}', {}, '${faces}');
        const figure = figures.all.get('${id}');
        // Whoever turns round is seen from the front for a moment.
        const drawn = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
        do await drawn(); while (figure.turning > 0);
        await drawn();
        const { box, images } = figure;
        return { over: box.scaleX < 0, own: figure.seen !== figure.puppet, body: images.get('body').texture.key };
      })()`);
    const [left, right] = [await look('keeper', 'left'), await look('keeper', 'right')];
    assert.deepEqual([left.over, left.own, right.over, right.own], [false, true, false, false]);
    assert.notEqual(left.body, right.body);
    const [back, there] = [await look('walker', 'left'), await look('walker', 'right')];
    assert.deepEqual([back.over, back.own, there.over, there.own], [true, false, false, false]);
    assert.equal(back.body, there.body);
    await look('keeper', 'left');
    await game.shot(`${folder}/yard-both.png`);
  },
  async 'somebody who is drawn whole in every position walks, feels and speaks'(game) {
    await game.press('l');
    await game.until('document.querySelector(".stage").dataset.look === "yard-1" && !running.busy');
    // Every drawing that is seen of somebody, by its name.
    await game.run(`window.seen = { walker: [], keeper: [] }; (function look() {
      for (const [id, names] of Object.entries(seen)) {
        const figure = running.picture.figures.all.get(id);
        const nameOf = (part) => {
          const texture = figure.images.get(part)?.texture.key;
          const { drawings } = figure.seen.parts.find((one) => one.id === part);
          return Object.keys(drawings).find((one) => running.picture.figures.textures.get(drawings[one].source)?.includes(texture));
        };
        const name = nameOf('body') + ' ' + nameOf('head');
        if (names.at(-1) !== name) names.push(name);
      }
      requestAnimationFrame(look);
    })()`);
    await game.spot('keeper');
    await game.shot(`${folder}/yard-film.png`);
    const { keeper } = await game.run('seen');
    const walked = async () => [
      ...new Set(
        (await game.run('seen.walker'))
          .map((name) => name.split(' ')[0])
          .filter((name) => name.startsWith('walk-')),
      ),
    ];
    // How many are seen on one way depends on the computer, so a slow one lets them go up and down some more. A unit test
    // looks at all of them.
    await game.leaveTalk();
    for (let i = 0; i < 6 && (await walked()).length < 3; i++) await game.spot(i % 2 ? 'gate' : 'well');
    assert.ok((await walked()).length >= 3, `only ${await walked()}`);
    // The mouth moves, and the face stays cross.
    const spoken = [...new Set(keeper)];
    assert.ok(
      spoken.includes('rest rest~cross') && spoken.some((name) => /^rest rest~cross~[ao]$/.test(name)),
      `${spoken}`,
    );
  },
  async 'whoever is seen small has a drawing that was made small first'(game) {
    // The graphics card alone leaves lines out of what is about three times too large, and feathers glitter.
    const [near, far] = await game.run(`(async () => {
      const { figures } = running.picture;
      const figure = figures.all.get('keeper');
      const body = figure.seen.parts.find(({ id }) => id === 'body');
      const at = async (scale) => {
        figure.hold = { scale, foot: figure.foot };
        const drawn = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
        await drawn();
        const image = figure.images.get('body');
        const { density } = Object.values(body.drawings)[0];
        const [left, , wide] = [image.x - image.originX * image.displayWidth, 0, image.displayWidth];
        return { smaller: 1 / (image.scaleX * scale), pixels: image.width, density, left, wide };
      };
      const both = [await at(1), await at(0.12)];
      figure.hold = undefined;
      return both;
    })()`);
    assert.ok(far.pixels < near.pixels / 2, `${far.pixels} pixels wide, and ${near.pixels} near by`);
    for (const { smaller } of [near, far]) assert.ok(smaller < 2.81, `${smaller} times too large`);
    // It stands on the same spot, and only the empty edge is wider: up to the last of the eight pixels that became one.
    assert.ok(Math.abs(far.left - near.left) < 0.5, `${far.left} instead of ${near.left}`);
    assert.ok(Math.abs(far.wide - near.wide) < 8, `${far.wide} instead of ${near.wide}`);
  },
  async 'nobody vanishes who is seen from the front without a drawing for it'(game) {
    await game.press('l');
    await game.until('document.querySelector(".stage").dataset.look === "yard-1" && !running.busy');
    // The walker as somebody who was painted from the front only as they stand there.
    const seen = await game.run(`(async () => {
      const { figures } = running.picture;
      const figure = figures.all.get('walker');
      const { puppet } = figure;
      const parts = puppet.parts.map((one) => (one.id === 'body' ? { ...one, drawings: { rest: one.drawings.rest } } : one));
      puppet.sides = { front: { ...puppet, moves: { rest: puppet.moves.rest }, parts } };
      const all = { waving: [], walking: [] };
      const during = async (what, done) => {
        let over = false;
        done.then(() => { over = true; });
        while (!over) {
          await new Promise(requestAnimationFrame);
          all[what].push([figure.faces, figure.images.get('body').visible].join(' '));
        }
      };
      const { x, y } = figure.at;
      figures.place('walker', {}, 'front');
      await during('waving', new Promise((done) => setTimeout(done, figures.play('walker', 'wave'))));
      await during('walking', figures.walk('walker', { x, y: y > 800 ? y - 90 : y + 90 }));
      await during('walking', figures.walk('walker', { x, y }));
      return all;
    })()`);
    assert.deepEqual([...new Set(seen.waving)], ['front true']);
    assert.ok(seen.walking.length > 5, 'nobody walked');
    assert.ok(
      seen.walking.every((one) => one.endsWith(' true')),
      `${[...new Set(seen.walking)]}`,
    );
  },
  async 'whoever came towards us turns to the side to speak, if their mouth is only drawn from there'(game) {
    await game.press('l');
    await game.until('document.querySelector(".stage").dataset.look === "yard-1" && !running.busy');
    const seen = await game.run(`(async () => {
      const { figures } = running.picture;
      const figure = figures.all.get('walker');
      const { talk, ...silent } = figure.puppet;
      figure.puppet.sides = { front: { ...silent, sides: undefined } };
      const { x, y } = figure.at;
      const all = { talks: !!talk };
      figures.place('walker', {}, 'left');
      await figures.walk('walker', { x, y: y + 60 });
      all.came = figure.faces;
      figures.speak('walker', 300);
      all.spoke = figure.faces;
      // Whom the game has turned to us stays so.
      figures.place('walker', {}, 'front');
      figures.speak('walker', 300);
      all.placed = figure.faces;
      // And so does whoever has a mouth from the front too.
      figure.puppet.sides = { front: { ...silent, talk, sides: undefined } };
      figures.place('walker', {}, 'left');
      await figures.walk('walker', { x, y });
      await figures.walk('walker', { x, y: y + 60 });
      figures.speak('walker', 300);
      all.able = figure.faces;
      return all;
    })()`);
    assert.deepEqual(seen, { talks: true, came: 'front', spoke: 'left', placed: 'front', able: 'front' });
  },
  async 'the yard in a small window with the largest text'(game) {
    assert.deepEqual(
      (await targetSizes(game)).filter(([, size]) => size < 43.5),
      [],
    );
    await game.spot('keeper');
    assert.ok(await inWindow(game, '.goal, .line, .options button, .hud-button'), 'something is outside');
    await game.shot(`${folder}/yard-small.png`);
  },
};
const recordChecks = {
  async 'a player who tries the game out can send what they did'(game) {
    await game.run(`window.files = [];
      HTMLAnchorElement.prototype.click = function () { fetch(this.href).then((r) => r.text()).then((text) => files.push({ name: this.download, text })); };`);
    await game.tap('[data-id="chest"]');
    await game.until('running.state.view === "chest" && !running.busy');
    // Beside the chest there is nothing.
    const [x, y] =
      await game.run(`(() => { const s = document.querySelector('.stage').getBoundingClientRect();
      return [s.x + s.width * 0.1, s.y + s.height * 0.2]; })()`);
    await game.click(x, y);
    await game.press('j');
    await game.tap('.hint button');
    await game.press('Escape');
    await game.until('!document.querySelector(".journal-panel")');
    await game.tap('.hud-settings');
    await game.until('!!document.querySelector(".record")');
    // What is written is written, and no key of the game.
    await game.run('document.querySelector(".record textarea").focus()');
    await game.type('Where is the key? jh');
    assert.equal(await game.run('document.querySelector(".record textarea").value'), 'Where is the key? jh');
    await game.run('document.querySelector(".record").scrollIntoView()');
    await game.shot(`${folder}/record.png`);
    await game.tap('.record-file');
    await game.until('files.length === 1');
    const { name, text } = await game.run('files[0]');
    assert.equal(name, 'test-room-played.json');
    // The clicks at the upper edge are those of this tool. One that moves a text on is a miss when the text has just gone by itself.
    const entries = JSON.parse(text).entries.filter(({ miss }) => miss?.[1] !== 8);
    assert.deepEqual(
      entries.map((e) => e.begin ?? e.do?.hotspot ?? e.hint ?? e.remark ?? e.miss),
      ['new', 'chest', [192, 216], 'chest', 'Where is the key? jh'],
    );
    await game.reload();
    assert.match(await game.run('document.querySelector(".record-told").textContent'), /sent nowhere/);
    await game.shot(`${folder}/record-told.png`);
  },
};
/** Somebody who paints badly: other colours, a shadow on the paper and strokes over the line. */
const paintOver = `(async (made) => {
  const given = window.given ?? {};
  for (const [name, source] of Object.entries(made)) {
    const [, kind, one] = name.match(/^sources\\/(sheet|place|film|things|items)-(.*)\\.png$/) ?? [];
    // The head for the faces is only looked at.
    if (!kind || /-face$/.test(one)) continue;
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const ctx = canvas.getContext('2d');
    // Loose figures do not stay where they were drawn.
    const away = one === 'ann-look' ? 34 : 0;
    ctx.filter = 'hue-rotate(25deg) blur(1px)';
    if (away) ctx.drawImage(image, 0, 0, 2, image.height, 0, 0, away + 2, image.height);
    ctx.drawImage(image, away, 0);
    // A whole picture is moved a little too.
    if (kind === 'place' || kind === 'things') ctx.drawImage(image, -4, 7);
    ctx.filter = 'none';
    // On the left everything has become yellower, also what was finished.
    if (kind === 'things') {
      ctx.fillStyle = 'rgb(255 220 0 / 25%)';
      ctx.fillRect(0, 0, canvas.width * 0.4, canvas.height);
    }
    // A green tub that has become nearly white.
    if (kind === 'things' && one === 'hall-4') {
      ctx.fillStyle = 'rgb(255 255 255 / 80%)';
      ctx.fillRect(1046, 609, 210, 56);
    }
    if (kind === 'place') {
      // A dark thing that nobody asked for, and the edges of the sheet left white, as watercolour does.
      ctx.fillRect(1048, 92, 120, 160);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 80;
      ctx.save();
      ctx.scale(1, 0.6);
      ctx.strokeRect(0, 0, canvas.width, canvas.height / 0.6);
      ctx.restore();
    }
    // A detail that is only in the paintings, and has to be the same in every position.
    if (kind === 'film' && /^ann-/.test(one))
      for (const [x, y] of await pointsOn('ann', one, 'body', 34, -92)) {
        ctx.fillStyle = '#f0e020';
        ctx.fillRect(x + away - 11, y - 11, 22, 22);
      }
    // A lock of hair far out over the forehead, where the drawing has none.
    if (/^ben-(look|other-1)$/.test(one))
      for (const [x, y] of await pointsOn('ben', one, 'head', 0, -60, 'other')) {
        ctx.fillStyle = '#7a4a20';
        ctx.fillRect(x - window.lock, y - 6, window.lock, 12);
      }
    // A shadow on the paper beside the feet, although nobody wants one.
    if (one === 'ann-1') {
      const [middle, y] = (await pointsOn('ann', one, 'near-foot', 0, 0))[0].map(Math.round);
      const [paper] = ctx.getImageData(3, 3, 1, 1).data;
      let x = middle;
      while (Math.abs(ctx.getImageData(x, y + 5, 1, 1).data[0] - paper) > 4) x++;
      ctx.fillStyle = '#a09482';
      ctx.fillRect(x - 1, y, 30, 9);
      window.shadowAt = [x + 15, y + 5];
    }
    given[kind + '-' + one] = canvas.toDataURL('image/webp', 0.95);
  }
  // Every face is painted from the same head. This painter also puts a white lock into the hair, and only sometimes.
  const faces = JSON.parse(made['jobs.json']).filter(({ images }) => /-face.png$/.test(images[0]));
  for (const [i, { out }] of faces.entries()) {
    const name = out.slice(10, -5);
    const image = new Image();
    image.src = await faceOn(name.split('-')[1], name.slice(5));
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const ctx = canvas.getContext('2d');
    ctx.filter = 'blur(1px)';
    ctx.drawImage(image, 0, 0);
    ctx.filter = 'none';
    ctx.fillStyle = '#ffffff';
    if (i % 2) ctx.fillRect(canvas.width * 0.36, canvas.height * 0.3, 14, 14);
    given[name] = canvas.toDataURL('image/webp', 0.95);
  }
  window.given = given;
})`;
const artChecks = {
  async 'a painting is cut into places and people that move'(game) {
    // What comes and goes is drawn into the painting of its place, so there are two rounds.
    const round = async () => {
      await game.run('window.given ??= {}; sources().then((made) => { window.made = made; })');
      await game.run(`${paintOver}(made)`);
      return JSON.parse(await game.run('made["jobs.json"]')).map(({ out }) => out.slice(10, -5));
    };
    const first = await round();
    assert.deepEqual(first, ['place-hall', 'items-1', 'sheet-ann', 'film-ann-look']);
    const said = await game.run('made.notes');
    assert.match(said, /run `sources` again/);
    assert.doesNotMatch(said, /colour of the paper/);
    assert.deepEqual(
      (await round()).filter((name) => !first.includes(name)),
      [
        'place-hall-night',
        'place-hall-late',
        'things-hall-1',
        'things-hall-2',
        'things-hall-3',
        'things-hall-4',
        'film-ann-1',
        'film-ann-face-a',
        'film-ann-face-blink',
        'film-ann-face-cross',
        'film-ann-face-cross-a',
        'film-ann-face-cross-blink',
      ],
    );
    // A thing whose drawing nobody has agreed to is not asked for.
    const asked = JSON.parse(await game.run('made["jobs.json"]')).map(({ prompt }) => prompt);
    assert.ok(
      asked.some((words) => words.includes('a lamp')) && !asked.some((words) => /\bcat\b/.test(words)),
    );
    // The hall by night is the painting of the day in another light. What the painter has added is still in it, and what is
    // only there by night has come.
    const at = (name, ...points) =>
      game.run(`(async () => {
        const image = new Image();
        image.src = made['sources/place-${name}.png'];
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return ${JSON.stringify(points)}.map((at) => [...ctx.getImageData(...at, 1, 1).data]);
      })()`);
    const [wall, added, chest, lantern] = await at(
      'hall-night',
      [448, 332],
      [1108, 172],
      [348, 542],
      [678, 242],
    );
    assert.ok(wall[0] < 80 && wall[2] > wall[0], `the wall by night is ${wall}`);
    assert.ok(Math.max(...added.slice(0, 3)) < 20, `what was painted by day has gone: ${added}`);
    assert.ok(chest[0] > 110 && chest[2] < 80, `the chest is ${chest}`);
    assert.ok(
      lantern[0] > 150 && lantern[0] > lantern[1] && lantern[1] > lantern[2] + 30,
      `the light of the lantern is ${lantern}`,
    );
    // Where the plan names all that is new, nothing else is looked for.
    const [late, cloth, again] = await at('hall-late', [348, 542], [979, 445], [1108, 172]);
    assert.ok(late[0] > 110 && late[2] < 80, `the chest later that night is ${late}`);
    assert.ok(cloth[1] < 110, `what the plan does not name has been drawn: ${cloth}`);
    assert.ok(Math.max(...again.slice(0, 3)) < 20, `what was painted by day has gone later: ${again}`);
    await game.run(
      'window.drawnHall = made["sources/place-hall.png"]; cut().then((made) => { window.made = made; })',
    );
    const names = await game.run('Object.keys(made)');
    for (const name of [
      'out/sheet-ann.webp',
      'out/film-ann-1.webp',
      'out/film-ann-face-1.webp',
      'look/faces-ann.png',
      'out/place-hall.webp',
      'out/layer-hall-table.webp',
    ])
      assert.ok(names.includes(name), `${name} is not there, only ${names}`);
    // The painter has moved the whole picture. It has been laid back: its edges are in the rows and columns of the drawing.
    const beside = await game.run(`(async () => {
      const edgesOf = async (address, [left, top]) => {
        const image = new Image();
        image.src = address;
        await image.decode();
        const [w, h] = [960, 540];
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [w, h];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, left, top, image.width - 2 * left, image.height - 2 * top, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        const [columns, rows] = [new Array(w).fill(0), new Array(h).fill(0)];
        for (let y = 30; y < h - 30; y++)
          for (let x = 30; x < w - 30; x++) {
            const at = (y * w + x) * 4 + 1;
            columns[x] += Math.abs(data[at + 4] - data[at - 4]);
            rows[y] += Math.abs(data[at + w * 4] - data[at - w * 4]);
          }
        return [columns, rows];
      };
      const drawing = await edgesOf(drawnHall, [48, 32]);
      const painting = await edgesOf(made['out/place-hall.webp'], [0, 0]);
      return drawing.map((one, n) => {
        let [best, most] = [0, 0];
        for (let by = -12; by <= 12; by++) {
          const sum = one.reduce((all, value, i) => all + value * (painting[n][i + by] ?? 0), 0);
          if (sum > most) [best, most] = [by, sum];
        }
        return best;
      });
    })()`);
    assert.ok(
      beside.every((by) => Math.abs(by) <= 1),
      `the painting lies ${beside} beside its drawing`,
    );
    // The painter has left the edges of the sheet white. Nothing of that is in the picture.
    const corners = await game.run(`(async () => {
      const image = new Image();
      image.src = made['out/place-hall.webp'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      return [[2, 2], [1917, 2], [2, 1077], [1917, 1077]].map((at) => [...ctx.getImageData(...at, 1, 1).data]);
    })()`);
    for (const [, , blue] of corners)
      assert.ok(blue < 190, `an edge is as pale as paper: ${corners.join(' / ')}`);
    const cut = JSON.parse(await game.run('made.cut'));
    assert.deepEqual(cut.places.hall.layers.table, { box: [500, 700, 900, 300], foot: 1000 });
    // Some of what is round a thing comes with it.
    assert.deepEqual(cut.places.hall.things, {
      shut: { box: [186, 346, 228, 428], foot: 0 },
      lamp: { box: [1486, 186, 118, 148], foot: 0 },
      open: { box: [186, 346, 228, 428], foot: 0 },
      mouse: { box: [986, 626, 68, 52], foot: 0 },
      tub: { box: [1486, 846, 328, 108], foot: 940 },
    });
    // What is later in the plan lies over the others, on whichever sheet it was painted.
    assert.deepEqual(Object.keys(cut.places.hall.things), ['shut', 'open', 'lamp', 'mouse', 'tub']);
    // Round a thing there is nothing but its place, on the yellow side as well as on the other one, and before somebody who
    // stands behind it no floor hangs in the air. The thing itself is as thick as it was painted.
    const thing = (id, ...points) =>
      game.run(`(async () => {
        const image = new Image();
        image.src = made['out/thing-hall-${id}.webp'];
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return ${JSON.stringify(points)}.map((at) => [...ctx.getImageData(...at, 1, 1).data]);
      })()`);
    for (const [id, beside, on] of [
      ['shut', [7, 200], [114, 200]],
      ['lamp', [7, 70], [59, 70]],
      ['tub', [7, 54], [164, 54]],
    ]) {
      const [ground, itself] = await thing(id, beside, on);
      assert.ok(ground[3] < 20, `what is beside the ${id} has come along: ${ground}`);
      assert.ok(itself[3] > 250, `the ${id} is seen through: ${itself}`);
    }
    // The plan says that the tub gets the colours of its drawing back. It was painted nearly white.
    const [[red, green, blue]] = await thing('tub', [164, 54]);
    assert.ok(green < 185 && green > red + 8 && green > blue + 20, `the tub is ${red} ${green} ${blue}`);
    // The mouse was painted four times as large. In the game it is small again, and as large and in the same spot as drawn.
    const mouse = await game.run(`(async () => {
      const image = new Image();
      image.src = made['out/thing-hall-mouse.webp'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const blue = ([x, y]) => {
        const [r, , b, a] = ctx.getImageData(x, y, 1, 1).data;
        return a > 200 && b > r + 30;
      };
      return { size: [image.width, image.height], at: [[34, 26], [18, 26], [50, 26], [34, 17], [34, 35]].map(blue), beside: [[9, 26], [59, 26], [34, 9], [34, 43]].map(blue) };
    })()`);
    assert.deepEqual(mouse, {
      size: [68, 52],
      at: [true, true, true, true, true],
      beside: [false, false, false, false],
    });
    // What waits is on no sheet and is not cut out. The game knows that it has to draw it.
    assert.ok(cut.open.includes('thing-hall-cat'), `the cat does not wait: ${cut.open}`);
    assert.deepEqual(cut.items, ['key', 'bag', 'lamp']);
    const shots = cut.films.ann.flatMap(({ film }) => film.shots.map(({ shot }) => shot.name));
    assert.deepEqual(shots, [
      'rest',
      'walk-1',
      'walk-2',
      'walk-3',
      'walk-4',
      'rest',
      'rest~a',
      'rest~blink',
      'rest~cross',
      'rest~cross~a',
      'rest~cross~blink',
    ]);
    // Every body from the side knows where its head goes, and in a painting that is the drawing it is where it was drawn.
    const held = cut.films.ann[0].film.shots.map(({ head }) => head);
    const drawnAt = await game.run('headsOf("ann")');
    assert.equal(held.length, drawnAt.length);
    held.forEach((head, i) => {
      const off = Math.hypot(head.at[0] - drawnAt[i].at[0], head.at[1] - drawnAt[i].at[1]);
      assert.ok(
        off < 1.5 && Math.abs(head.turn - drawnAt[i].turn) < 0.1,
        `head ${i} is ${off} from its place`,
      );
    });
    const look = async () => {
      await game.run(`(() => { document.body.replaceChildren(...['look/film-ann.png', 'look/same-ann.png', 'look/faces-ann.png', 'look/things-hall-1.png', 'out/item-key.webp'].map((name) => {
        const image = new Image(); image.src = made[name]; image.style = 'display: block; width: 50%'; return image; })); })()`);
      await game.shot(`${folder}/art.png`);
    };
    await look();
    // Nothing is wrong with the outlines, so there is nothing to say.
    // All that is told of is what waits.
    assert.deepEqual(JSON.parse(await game.run('made.notes')), [
      'hall shows these as they are drawn, and they wait: cat',
    ]);
    // Between the legs of somebody who walks one sees through, and the coat is whole.
    const seen = await game.run(`(async () => {
      const { film } = JSON.parse(made.cut).films.ann[0];
      const { at, foot } = film.shots.find(({ shot }) => shot.name === 'walk-1');
      const image = new Image();
      image.src = made['out/film-ann-1.webp'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const alpha = (up) => ctx.getImageData(at[0] + foot[0], at[1] + foot[1] - up * film.scale, 1, 1).data[3];
      return [alpha(20), alpha(200)];
    })()`);
    assert.deepEqual(seen, [0, 255]);
    const shadow = await game.run(`(async () => {
      const at = async (from) => {
        const image = new Image();
        image.src = from;
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return [...ctx.getImageData(...shadowAt, 1, 1).data];
      };
      return [await at(given['film-ann-1']), await at(made['out/film-ann-1.webp'])];
    })()`);
    assert.ok(shadow[0][0] < 175, `there is no shadow in the painting: ${shadow[0]}`);
    assert.equal(shadow[1][3], 0, 'the shadow under the feet came along');
    // Whoever paints one of the positions without that detail, or with another one, is told about it.
    await game.run(`(async () => {
      const image = new Image();
      image.src = given['film-ann-1'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const pocket = await pointsOn('ann', 'ann-1', 'body', 34, -92);
      window.colours = pocket.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
      const beside = await pointsOn('ann', 'ann-1', 'body', 34, -55);
      const [[x, y], [bx, by]] = [pocket[2], beside[2]];
      ctx.drawImage(canvas, bx - 16, by - 16, 32, 32, x - 16, y - 16, 32, 32);
      const [sx, sy] = (await pointsOn('ann', 'ann-1', 'near-shin', 0, 40))[3];
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 9, sy - 9, 18, 18);
      given['film-ann-1'] = canvas.toDataURL('image/webp', 0.95);
      window.made = await cut();
    })()`);
    for (const [r, g, b] of await game.run('colours'))
      assert.ok(r > 130 && g > 170 && b < 110, `the yellow pocket is ${[r, g, b]} in one of the positions`);
    const told = JSON.parse(await game.run('made.notes')).filter((note) => note.startsWith('ann'));
    assert.match(told.join('; '), /ann walk-2: the others have something that is not on body here/);
    assert.match(told.join('; '), /ann walk-3: something is on near-shin that the others do not have/);
    assert.equal(told.length, 2, told.join('; '));
    await look();
  },
  async 'somebody is painted to both sides, and nobody is turned over'(game) {
    const round = async () => {
      await game.run(
        'window.lock = 110; window.given ??= {}; sources().then((made) => { window.made = made; })',
      );
      await game.run(`${paintOver}(made)`);
      return JSON.parse(await game.run('made["jobs.json"]')).map(({ out }) => out.slice(10, -5));
    };
    assert.deepEqual(await round(), ['film-ben-look']);
    assert.deepEqual(await round(), [
      'film-ben-look',
      'film-ben-1',
      'film-ben-other-1',
      'film-ben-face-a',
      'film-ben-face-blink',
      'film-ben-other-face-a',
      'film-ben-other-face-blink',
    ]);
    await game.run('cut().then((made) => { window.made = made; })');
    assert.deepEqual(JSON.parse(await game.run('made.notes')), []);
    const shots = JSON.parse(await game.run('made.cut')).films.ben.flatMap(({ film }) => film.shots);
    assert.deepEqual(
      shots.map(({ shot }) => [shot.name, shot.side].filter(Boolean).join(' ')),
      [
        ...['rest', 'points', 'rest front', 'walk-1 front', 'walk-2 front', 'rest other', 'points other'],
        ...['rest', 'rest~a', 'rest~blink', 'rest other', 'rest~a other', 'rest~blink other'],
        // The head from the front, for every position that is seen from there. He is never seen from behind.
        'rest front',
      ],
    );
    // Nothing of a head lies outside of what is taken from the sheet, also when it is larger than its drawing.
    const lost = await game.run(`(async () => {
      const { SPARE } = await import('/view/films.ts');
      const found = [];
      for (const { name, film } of JSON.parse(made.cut).films.ben) {
        if (!film.heads) continue;
        const image = new Image();
        image.src = made['out/' + name + '.webp'];
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        for (const { at, size } of film.shots)
          ctx.clearRect(at[0] - SPARE, at[1] - SPARE, size[0] + 2 * SPARE, size[1] + 2 * SPARE);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let count = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 60) count++;
        found.push([name, count]);
      }
      return found;
    })()`);
    assert.deepEqual(
      lost,
      ['film-ben-face-1', 'film-ben-other-face-1', 'film-ben-heads'].map((name) => [name, 0]),
    );
    // The way into the game: the same figure, out of the finished files.
    const seen = await game.run(`(async () => {
      const { fromFilm } = await import('/view/films.ts');
      const { stamp } = await import('/view/plain.ts');
      const { poseAt, together } = await import('/core/puppet.ts');
      const { plan } = await import('/tests/room/art-both-plan.ts');
      const sheets = JSON.parse(made.cut).films.ben;
      const images = await Promise.all(sheets.map(async ({ name }) => {
        const image = new Image();
        image.src = made['out/' + name + '.webp'];
        await image.decode();
        return image;
      }));
      const ben = fromFilm(plan.figures.ben, sheets.map(({ film }) => film), images);
      const page = document.createElement('canvas');
      [page.width, page.height] = [1600, 420];
      const paper = page.getContext('2d');
      const look = (one, move, x, mouth) => {
        const { ms, at = 0 } = one.moves[move];
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [400, 420];
        const ctx = canvas.getContext('2d');
        stamp(ctx, one, together(poseAt(one.moves[move], ms * at), mouth), 200, 400);
        paper.drawImage(canvas, x, 0);
        const { data } = ctx.getImageData(0, 0, 400, 420);
        const found = { left: 400, right: 0, pocket: [], ink: 0 };
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          const at = (i / 4) % 400;
          found.ink++;
          found.left = Math.min(found.left, at);
          found.right = Math.max(found.right, at);
          // Painted over it is green, and the rest of him is not.
          if (data[i + 1] > data[i] + 25 && data[i + 1] > 150) found.pocket.push(at);
        }
        const { pocket } = found;
        return { left: 200 - found.left, right: found.right - 200, ink: found.ink, pocket: pocket.length,
          where: pocket.reduce((sum, one) => sum + one, 0) / pocket.length - 200 };
      };
      const { other } = ben.sides;
      look(ben, 'rest', 0);
      look(other, 'rest', 400);
      const all = { there: look(ben, 'points', 800), back: look(other, 'points', 1200, other.blink) };
      page.style = 'display: block; background: #b9b2a4';
      document.body.replaceChildren(page);
      return { ...all, words: [Object.keys(ben.sides), other.faces, Object.keys(other.parts[0].drawings)],
        front: ben.sides.front.parts.map(({ drawings }) => Object.keys(drawings)) };
    })()`);
    await game.shot(`${folder}/art-both.png`);
    assert.deepEqual(seen.words, [['front', 'other'], 'left', ['rest', 'rest~a', 'rest~blink']]);
    // Each of his steps from the front has the same head on another body.
    assert.deepEqual(seen.front, [['rest'], ['rest', 'walk-1', 'walk-2']]);
    // He points to where he looks.
    const { there, back } = seen;
    assert.ok(there.right > there.left * 1.6, `to the right he points ${there.left} and ${there.right}`);
    assert.ok(back.left > back.right * 1.6, `to the left he points ${back.left} and ${back.right}`);
    // The pocket is on his right hip: near us on the one side, narrow at the front edge on the other. No arm hides it here.
    const [near, far] = [there.pocket, back.pocket];
    assert.ok(
      far > 60 && far < near * 0.7,
      `the pocket is ${near} large to the right and ${far} to the left`,
    );
    assert.ok(back.where < -8, `to the left the pocket is at ${back.where}`);
    // A painter who opens the mouth can turn the head with it, and there is a nose where the calm face has none.
    await game.run(`(async () => {
      const image = new Image();
      image.src = given['film-ben-other-face-a'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      ctx.fillStyle = '#6a3a28';
      ctx.fillRect(canvas.width * 0.36, canvas.height * 0.3, canvas.width * 0.3, canvas.height * 0.12);
      given['film-ben-other-face-a'] = canvas.toDataURL('image/webp', 0.95);
      window.made = await cut();
    })()`);
    const [told, ...others] = JSON.parse(await game.run('made.notes'));
    assert.match(told, /^film-ben-other-face-a: the head is turned another way/);
    assert.deepEqual(others, []);
    // Three versions of one face: as it was painted, painted much larger, and with that nose. The size does not matter.
    const { best, told: numbers } = await game.run(`(async () => {
      const [name, turned] = ['film-ben-other-face-a', given['film-ben-other-face-a']];
      const image = new Image();
      image.src = (await sources())['sources/film-ben-other-face.png'];
      await image.decode();
      const drawn = (by) => {
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0, 1, 1, 0, 0, canvas.width, canvas.height);
        const [x, y] = [canvas.width / 2, canvas.height];
        ctx.drawImage(image, x - x * by, y - y * by, image.width * by, image.height * by);
        ctx.fillStyle = '#7a2a20';
        ctx.fillRect(x - x * by + image.width * by * 0.42, y - y * by + image.height * by * 0.42, 40 * by, 14 * by);
        return canvas.toDataURL('image/png');
      };
      const out = await tried('ben', { [name]: { s4: turned, s5: drawn(1.2), s6: drawn(1) } });
      return { best: JSON.parse(out['look/best.json']), told: JSON.parse(out.notes), pictures: Object.keys(out) };
    })()`);
    assert.equal(best['film-ben-other-face-a'], 's6', numbers.join());
    // A larger one has other edges, and is still far nearer than a head that has turned.
    const [turned, large] = ['s4', 's5'].map((one) =>
      Number(numbers[0].match(new RegExp(`${one} ([\\d.]+)`))[1]),
    );
    assert.ok(large * 3 < turned, numbers.join());
  },
  async 'whoever is only drawn is the same in the game as in the drawing, with every face and from every side'(
    game,
  ) {
    // The body and the head go into files apart. Put together again they are what the doll is, also where the head covered it.
    const { missing, files, heads, apart } = await game.run(`(async () => {
      const { plan } = await import('/tests/room/art-drawn-plan.ts');
      const { fromFilm } = await import('/view/films.ts');
      const { poseOf, shotNamed } = await import('/core/film.ts');
      const { stamp } = await import('/view/plain.ts');
      const made = await draw(['broker']);
      const films = JSON.parse(made.cut).films.broker;
      const images = await Promise.all(films.map(async ({ name }) => {
        const image = new Image();
        image.src = made['out/' + name + '.webp'];
        await image.decode();
        return image;
      }));
      const doll = plan.figures.broker;
      const filmed = fromFilm(doll, films.map(({ film }) => film), images);
      const pixels = (puppet, text) => {
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [260, 320];
        const ctx = canvas.getContext('2d');
        const { seen, pose } = poseOf(puppet, shotNamed(puppet, text, { walk: 8 }));
        stamp(ctx, seen, pose, 130, 290, 1);
        return ctx.getImageData(0, 0, 260, 320).data;
      };
      const apart = {};
      for (const text of ['rest', 'rest/other', 'rest/front', 'walk-3', 'walk-6/other', 'rest~cross', 'rest~a', 'rest~blink']) {
        const [one, two] = [pixels(doll, text), pixels(filmed, text)];
        let [ink, off] = [0, 0];
        for (let i = 0; i < one.length; i += 4) {
          if (one[i + 3] > 128) ink++;
          const by = Math.max(...[0, 1, 2].map((n) => Math.abs(one[i + n] * one[i + 3] - two[i + n] * two[i + 3]) / 255), Math.abs(one[i + 3] - two[i + 3]));
          if (by > 70) off++;
        }
        apart[text] = ink > 4000 ? off / ink : 1;
      }
      return {
        missing: Object.keys(made).filter((name) => name.startsWith('out/')).length - films.length,
        files: films.map(({ name }) => name),
        heads: films.filter(({ film }) => film.heads).flatMap(({ film }) => film.shots).length,
        apart,
      };
    })()`);
    assert.equal(missing, 0);
    assert.ok(files.includes('film-broker-1') && files.includes('film-broker-heads-1'), files.join());
    assert.ok(heads >= 12, `only ${heads} heads`);
    assert.deepEqual(
      Object.entries(apart).filter(([, off]) => off > 0.035),
      [],
      JSON.stringify(apart),
    );
  },
  async 'whoever is seen in another way too keeps the painted head of the first one'(game) {
    const round = async () => {
      await game.run(
        'window.lock = 0; window.given ??= {}; sources().then((made) => { window.made = made; })',
      );
      await game.run(`${paintOver}(made)`);
      return JSON.parse(await game.run('made["jobs.json"]')).map(({ out }) => out.slice(10, -5));
    };
    await round();
    const names = await round();
    assert.ok(names.includes('film-ben-face-a') && names.includes('film-ben-other-face-blink'), names.join());
    assert.deepEqual(
      names.filter((name) => name.startsWith('film-tim-')),
      ['film-tim-look', 'film-tim-1', 'film-tim-other-1'],
      'nobody paints a face for him',
    );
    const seen = await game.run(`(async () => {
      const load = async (from) => {
        const image = new Image();
        image.src = from;
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        canvas.getContext('2d').drawImage(image, 0, 0);
        return canvas;
      };
      // On his own paintings he has a green patch on the head, which is not seen in the game.
      for (const [one, side] of [['tim-look'], ['tim-look', 'other'], ['tim-1'], ['tim-other-1', 'other']]) {
        const canvas = await load(given['film-' + one]);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#20c030';
        for (const [x, y] of await pointsOn('tim', one, 'head', 0, -50, side)) ctx.fillRect(x - 9, y - 9, 18, 18);
        given['film-' + one] = canvas.toDataURL('image/webp', 0.95);
      }
      window.made = await cut();
      const { ben, tim } = JSON.parse(made.cut).films;
      const heads = (films) => films.filter(({ film }) => film.heads).map(({ name, film }) => [name, film.shots.map(({ shot }) => shot.name)]);
      let green = 0;
      for (const { name } of tim) {
        const canvas = await load(made['out/' + name + '.webp']);
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128 && data[i + 1] > 150 && data[i] < 90 && data[i + 2] < 110) green++;
      }
      const size = (films, end) => {
        const { film } = films.find(({ name }) => name.endsWith(end));
        return film.shots[0].size[1] / film.scale;
      };
      return { ben: heads(ben), tim: heads(tim), green, sizes: ['-face-1', '-other-face-1'].map((end) => size(tim, end) / size(ben, end)), notes: JSON.parse(made.notes),
        held: tim.flatMap(({ film }) => film.heads ? [] : film.shots.map(({ head }) => !!head)) };
    })()`);
    const faces = ['rest', 'rest~a', 'rest~blink'];
    assert.deepEqual(seen.tim, [
      ['film-tim-face-1', faces],
      ['film-tim-other-face-1', faces],
    ]);
    assert.deepEqual(
      seen.ben.map(([, shots]) => shots),
      [faces, faces],
    );
    assert.equal(seen.green, 0, 'his own head came along');
    assert.ok(seen.held.length > 2 && seen.held.every(Boolean), 'he has no head in some position');
    for (const size of seen.sizes)
      assert.ok(Math.abs(size - 1) < 0.06, `the heads are ${seen.sizes} as large`);
    assert.deepEqual(
      seen.notes.filter((note) => /not painted|not that of/.test(note)),
      [],
    );
  },
  async 'a long nose is cut off only where there is no room for it'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const nose = (room) => {
        const box = { w: 20, h: 20, joint: [10, 20] };
        const body = { tall: 20, moves: {}, bones: [{ id: 'head', at: [0, 0], box, shows: ['plain'], room }] };
        const puppet = dressed(body, (ctx, { box }) => ctx.fillRect(0, box.h / 2 - 2, box.w + 8, 4));
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        stamp(ctx, puppet, {}, 50, 60);
        return [45, 57, 64, 70].map((x) => ctx.getImageData(x, 50, 1, 1).data[3]);
      };
      return [nose(undefined), nose(10)];
    })()`);
    assert.deepEqual(seen, [
      [255, 255, 0, 0],
      [255, 255, 255, 0],
    ]);
  },
  async 'a coat keeps its colour, and its collar does not nod with the head'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { evened, stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
        { id: 'body', at: [0, 0], box: { w: 80, h: 120, joint: [40, 120] }, shows: ['plain'] },
      ];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        ctx.fillStyle = id === 'head' ? '#e0a880' : '#3c5a8c';
        ctx.fillRect(0, 0, box.w, box.h);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      // The painter lets the collar stand higher than it was drawn, and puts a brass button on the coat.
      const painted = (coat) => ({
        source: canvasOf(240, 440, (ctx) => {
          stamp(ctx, doll, {}, 120, 420, 2);
          ctx.fillStyle = coat;
          ctx.fillRect(40, 180, 160, 240);
          ctx.fillRect(60, 166, 120, 16);
          ctx.fillStyle = '#d0a030';
          ctx.fillRect(110, 300, 16, 16);
        }),
        joint: [120, 420],
        density: 2,
      });
      const [first, bright] = [painted('#3c5a8c'), painted('#2a5cc0')];
      const at = (canvas, x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
      const { canvas } = evened(doll, shot, bright, stuffsOf(doll, shot, first));
      const { head, body } = inTwo(doll, shot, first);
      return {
        coat: at(canvas, 70, 340),
        button: at(canvas, 118, 308),
        skin: at(canvas, 120, 80),
        collar: at(body, 120, 172),
        chin: at(body, 120, 150),
        face: at(head.source, 120, 150),
        // Under the collar the head goes on in its own colour.
        neck: at(head.source, 120, 168),
      };
    })()`);
    const near = (is, wanted) => is.every((one, i) => Math.abs(one - wanted[i]) < 26);
    assert.ok(near(seen.coat, [0x3c, 0x5a, 0x8c, 255]), `the coat is ${seen.coat}`);
    assert.ok(near(seen.button, [0xd0, 0xa0, 0x30, 255]), `the button is ${seen.button}`);
    assert.ok(near(seen.skin, [0xe0, 0xa8, 0x80, 255]), `the skin is ${seen.skin}`);
    assert.ok(near(seen.collar, [0x3c, 0x5a, 0x8c, 255]), `the collar is ${seen.collar}`);
    assert.equal(seen.chin[3], 0, 'the chin stayed on the body');
    assert.ok(near(seen.face, [0xe0, 0xa8, 0x80, 255]), `the face is ${seen.face}`);
    assert.ok(near(seen.neck, [0xe0, 0xa8, 0x80, 255]), `under the collar is ${seen.neck}`);
  },
  async 'a book that a sleeve half hides keeps the colour it has where it is seen'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { evened, stuffsOf, surest } = await import('/tools/art/even.ts');
      const bones = [{ id: 'body', at: [0, 0], box: { w: 100, h: 200, joint: [50, 200] }, shows: ['plain'] }];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { box }) => {
        ctx.fillStyle = '#c4a060';
        ctx.fillRect(0, 0, box.w, box.h);
        ctx.fillStyle = '#285a46';
        ctx.fillRect(30, 60, 40, 50);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      // The book is painted bright green, and on the first side a sleeve lies over more than half of it.
      const painted = (sleeve) => ({
        source: canvasOf(240, 440, (ctx) => {
          stamp(ctx, doll, {}, 120, 420, 2);
          ctx.fillStyle = '#1f6e50';
          ctx.fillRect(80, 140, 80, 100);
          ctx.fillStyle = '#4e4a34';
          ctx.fillRect(80, 140, 80, sleeve);
        }),
        joint: [120, 420],
        density: 2,
      });
      const [first, second, step] = [painted(56), painted(0), painted(0)];
      const goal = surest([first, second].map((one) => stuffsOf(doll, shot, one)));
      const { canvas } = evened(doll, shot, step, goal);
      const at = (canvas, x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
      const { canvas: same } = evened(doll, shot, first, goal);
      return { book: at(canvas, 120, 215), sleeve: at(same, 120, 160) };
    })()`);
    const near = (is, wanted) => is.every((one, i) => Math.abs(one - wanted[i]) < 8);
    assert.ok(near(seen.book, [0x1f, 0x6e, 0x50, 255]), `the book is ${seen.book}`);
    assert.ok(near(seen.sleeve, [0x4e, 0x4a, 0x34, 255]), `the sleeve is ${seen.sleeve}`);
  },
  async 'the shade inside a pale collar is no skin, and under the collar there is no chin'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { inTwo } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
        { id: 'body', at: [0, 0], box: { w: 80, h: 120, joint: [40, 120] }, shows: ['plain'] },
      ];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        ctx.fillStyle = id === 'head' ? '#d9b8a7' : '#f0ead6';
        ctx.fillRect(0, 0, box.w, box.h);
      });
      const source = canvasOf(240, 440, (ctx) => {
        stamp(ctx, doll, {}, 120, 420, 2);
        const box = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        // A neck in the shade with a light on it, and beside it the last bit of a chin that hangs low.
        ctx.clearRect(0, 140, 240, 40);
        box('#a47d6b', 80, 140, 80, 40);
        box('#d9b8a7', 84, 140, 20, 40);
        box('#d9b8a7', 157, 140, 3, 40);
        // The collar stands higher than it was drawn. Its shade is as light as the skin, and nowhere else.
        box('#f0ead6', 40, 168, 160, 12);
        box('#c3bca4', 70, 168, 100, 18);
      });
      const { head, body } = inTwo(doll, { name: 'rest', move: 'rest', at: 0 }, { source, joint: [120, 420], density: 2 });
      const at = (canvas, x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
      return { collar: at(body, 120, 174), neck: at(body, 120, 160), under: at(head.source, 120, 171), chin: at(head.source, 158, 171) };
    })()`);
    const near = (is, wanted) => is.every((one, i) => Math.abs(one - wanted[i]) < 12);
    assert.ok(near(seen.collar, [0xc3, 0xbc, 0xa4, 255]), `the collar is ${seen.collar}`);
    assert.equal(seen.neck[3], 0, 'the neck stayed on the body');
    assert.ok(near(seen.under, [0xa4, 0x7d, 0x6b, 255]), `under the collar is ${seen.under}`);
    assert.ok(near(seen.chin, [0xa4, 0x7d, 0x6b, 255]), `at the edge of the neck is ${seen.chin}`);
  },
  async 'an open mouth that is as red as the dress stays in the head'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { inTwo } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
        { id: 'body', at: [0, 0], box: { w: 80, h: 120, joint: [40, 120] }, shows: ['plain'] },
      ];
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box: { w, h } }) => {
        box(ctx, id === 'head' ? '#d9b8a7' : '#9c5560', 0, 0, w, h);
        if (id === 'body') box(ctx, '#f0ead6', 0, 0, w, 10);
      });
      const source = canvasOf(240, 440, (ctx) => {
        stamp(ctx, doll, {}, 120, 420, 2);
        // The dress in the shade, the mouth, a light under the lip as pale as the collar, and the line of the chin.
        box(ctx, '#6e2c3a', 40, 215, 160, 30);
        box(ctx, '#6e2c3a', 106, 158, 28, 10);
        box(ctx, '#f0ead6', 112, 168, 16, 10);
        box(ctx, '#6b2f38', 100, 178, 40, 2);
      });
      const { head, body } = inTwo(doll, { name: 'rest', move: 'rest', at: 0 }, { source, joint: [120, 420], density: 2 });
      const at = (canvas, x, y) => canvas.getContext('2d').getImageData(x, y, 1, 1).data[3];
      return { mouth: at(head.source, 120, 163), behind: at(body, 120, 163), collar: at(body, 60, 190), dress: at(body, 120, 230) };
    })()`);
    assert.deepEqual(seen, { mouth: 255, behind: 0, collar: 255, dress: 255 });
  },
  async 'somebody with plaits has the head in the collar, and the farther plait behind the chin'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo, tucked } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'body', at: [0, 0], box: { w: 80, h: 140, joint: [40, 140] }, shows: ['plain'] },
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
      ];
      const [HAIR, SKIN, COLLAR, DRESS] = ['#a9512b', '#f3cdb0', '#f6efdc', '#cf8d92'];
      // The nearer plait begins under the ear and is wider than the neck, and the farther one hangs from under the chin.
      const drawing = (chin) => dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        if (id === 'head') {
          fill(HAIR, 0, 0, 60, 30);
          fill(SKIN, 0, 30, 60, chin - 30);
          fill(SKIN, 22, chin, 16, 80 - chin);
          return;
        }
        fill(COLLAR, 0, 20, box.w, 10);
        fill(DRESS, 0, 30, box.w, box.h - 30);
        fill(HAIR, 8, 2, 23, 60);
        fill(HAIR, 45, 2, 12, 60);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      const cut = (chin) => {
        const doll = drawing(chin);
        const source = canvasOf(240, 440, (ctx) => stamp(ctx, doll, {}, 120, 420, 2));
        const piece = { source, joint: [120, 420], density: 2 };
        return inTwo(doll, shot, piece, stuffsOf(doll, shot, piece));
      };
      // The head of every position is one whose chin hangs five units lower than it is in this one.
      const [own, calm] = [cut(62), cut(67)];
      const edge = calm.head.edge;
      const body = tucked(own.body, own.behind, calm.head, own.head.joint, 2, 0, 1);
      const at = (canvas, x, y) => canvas.getContext('2d').getImageData(x, y, 1, 1).data[3];
      const far = 120 + (49 - 40) * 2;
      return {
        neck: [Math.min(...edge.map(([x]) => x)), Math.max(...edge.map(([x]) => x)), Math.min(...edge.map(([, y]) => y))],
        plait: [at(own.body, far, 150), at(body, far, 150), at(body, far, 160), at(body, far, 200)],
        collar: [at(own.body, 120, 190), at(body, 120, 190)],
      };
    })()`);
    const [left, right, high] = seen.neck;
    assert.ok(left > -11 && right < 11 && high > -8, `the neck was looked for at ${seen.neck}`);
    // It hung over the chin, and does so no more. Under the chin it goes on.
    assert.deepEqual(seen.plait, [255, 0, 255, 255]);
    assert.deepEqual(seen.collar, [255, 255]);
  },
  async 'a high collar with a line round it stays before the head, whatever lines there are in the hair'(
    game,
  ) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo, tucked } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
        { id: 'body', at: [0, 0], box: { w: 80, h: 140, joint: [40, 140] }, shows: ['plain'] },
      ];
      const [HAIR, SKIN, SHIRT, INK] = ['#6e4a33', '#efb493', '#b5723b', '#4a3a30'];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        if (id === 'head') {
          fill(HAIR, 0, 0, 60, 30);
          for (let y = 4; y < 30; y += 8) fill(INK, 0, y, 60, 1);
          return fill(SKIN, 0, 30, 60, 50);
        }
        fill(SHIRT, 0, 20, box.w, box.h - 20);
        // The boots are as brown as the ink.
        fill(INK, 0, 120, box.w, 20);
        // On both sides of the neck the collar stands up, with a line round it.
        for (const x of [8, 50]) {
          fill(INK, x, 4, 22, 30);
          fill(SHIRT, x + 1, 5, 20, 29);
        }
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      const source = canvasOf(240, 440, (ctx) => stamp(ctx, doll, {}, 120, 420, 2));
      const piece = { source, joint: [120, 420], density: 2 };
      const { head, body, behind } = inTwo(doll, shot, piece, stuffsOf(doll, shot, piece));
      // This one goes on under the whole collar, as the neck of another painting can.
      const larger = { source: canvasOf(200, 200, (ctx) => ctx.fillRect(0, 0, 200, 200)), joint: [100, 200], density: 2 };
      const after = tucked(body, behind, larger, head.joint, 2, 0, 1);
      const share = (canvas) => {
        const { data } = canvas.getContext('2d').getImageData(56, 148, 44, 14);
        let n = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 200) n++;
        return Math.round((n / (44 * 14)) * 100);
      };
      return [share(body), share(after)];
    })()`);
    assert.ok(seen[0] > 97, `only ${seen[0]} % of the collar was there to begin with`);
    assert.equal(seen[1], seen[0], 'some of the collar went behind the head');
  },
  async 'a spear before the hair stays with the hand that holds it, and the hair behind it with the head'(
    game,
  ) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'horse', at: [0, 0], box: { w: 160, h: 220, joint: [80, 220] }, shows: ['plain'] },
        { id: 'body', at: [0, -200], box: { w: 80, h: 100, joint: [40, 100] }, shows: ['plain'] },
        { id: 'head', at: [0, -290], box: { w: 60, h: 70, joint: [30, 70] }, shows: ['plain'] },
        { id: 'spear', at: [-22, -200], box: { w: 8, h: 190, joint: [4, 190] }, shows: ['plain'] },
      ];
      // Drawn in two colours, and painted in one.
      const dolls = [['#d8b25c', '#c39a62', 0], ['#b98a4a', '#b98a4a', 2]].map(([hair, wood, by]) =>
        dressed({ tall: 400, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
          const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
          const { w, h } = box;
          if (id === 'horse') return fill('#e8e4da', 0, 0, w, h);
          if (id === 'body') return fill('#9aa4ac', 0, 0, w, h);
          if (id === 'spear') {
            // The painter holds it a little farther in, and the line round it is open at both ends.
            fill('#2c241e', by, 0, w - by, h);
            return fill(wood, by + 1, 0, w - by - 2, h);
          }
          fill(hair, 0, 0, 34, h);
          fill('#efc6a8', 34, 0, 26, h);
          fill('#efc6a8', 20, 50, 40, 20);
        }));
      const shot = { name: 'rest', move: 'rest', at: 0 };
      const source = canvasOf(400, 960, (ctx) => stamp(ctx, dolls[1], {}, 200, 900, 2));
      const piece = { source, joint: [200, 900], density: 2 };
      const { head, body, tall } = inTwo(dolls[0], shot, piece, stuffsOf(dolls[0], shot, piece));
      const share = (canvas, x, y, w, h) => {
        const { data } = canvas.getContext('2d').getImageData(x, y, w, h);
        let n = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 200) n++;
        return Math.round((n / (w * h)) * 100);
      };
      // The spear is between x 152 and 164, and the head goes from y 180 to 320, x 140 to 260.
      return { spear: share(body, 154, 190, 8, 120), taken: share(head.source, 154, 190, 8, 110),
        lock: share(head.source, 142, 190, 6, 110), left: share(body, 142, 190, 6, 110), face: share(head.source, 180, 190, 70, 110), tall };
    })()`);
    assert.ok(seen.spear > 97, `only ${seen.spear} % of the spear is in the hand`);
    assert.ok(seen.taken < 3, `${seen.taken} % of the spear goes with the head`);
    assert.ok(seen.lock > 90 && seen.left < 10, `the hair behind it: ${seen.lock} and ${seen.left} %`);
    assert.ok(seen.face > 97, `only ${seen.face} % of the face`);
    // With the horse under them somebody is no larger.
    assert.ok(seen.tall > 380 && seen.tall <= 400, `${seen.tall}`);
  },
  async 'grainy paper beside a white collar is paper, and the collar stays'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const mask = canvasOf(240, 240, (ctx) => {
        box(ctx, '#8a5a30', 70, 30, 100, 80);
        box(ctx, '#f6efdf', 60, 110, 120, 60);
        box(ctx, '#3c5a8c', 60, 170, 120, 50);
      });
      const painting = canvasOf(240, 240, (ctx) => {
        // The same grain every time, a little lighter or darker from point to point.
        let last = 7;
        const grain = () => ((last = (last * 16807) % 2147483647) / 2147483647 + (last % 1000) / 1000 - 1) * 12;
        for (let y = 0; y < 240; y++)
          for (let x = 0; x < 240; x++) {
            const by = grain();
            box(ctx, 'rgb(' + [205, 218, 201].map((c) => Math.round(c + by)).join() + ')', x, y, 1, 1);
          }
        box(ctx, '#8a5a30', 70, 30, 100, 80);
        box(ctx, '#f6efdf', 60, 110, 120, 60);
        box(ctx, '#3c5a8c', 60, 170, 120, 50);
        // At the side the collar begins lower than it was drawn.
        ctx.drawImage(ctx.canvas, 0, 0, 40, 26, 140, 110, 40, 26);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 240, h: 240 });
      const { data } = canvas.getContext('2d').getImageData(0, 0, 240, 240);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 240 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return { gap: share(143, 113, 36, 20), collar: share(62, 112, 74, 56) };
    })()`);
    assert.ok(seen.gap < 5, `${seen.gap} % of the paper beside the collar is still there`);
    assert.ok(seen.collar > 97, `only ${seen.collar} % of the collar is there`);
  },
  async 'the corner of a white cap that is as pale as the paper stays, and paper between two legs goes'(
    game,
  ) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const mask = canvasOf(240, 300, (ctx) => {
        box(ctx, '#fbf7ec', 100, 20, 80, 50);
        box(ctx, '#6b4a2c', 60, 20, 40, 50);
        box(ctx, '#3c4a5c', 60, 70, 120, 200);
      });
      const painting = canvasOf(240, 300, (ctx) => {
        box(ctx, '#efe9db', 0, 0, 240, 300);
        // A line all round, the cap wider than it was drawn, and its corner in the colour of the paper.
        box(ctx, '#3a2a1c', 57, 17, 126, 256);
        box(ctx, '#fbf7ec', 60, 20, 120, 50);
        box(ctx, '#efe9db', 60, 20, 8, 30);
        box(ctx, '#6b4a2c', 60, 50, 40, 20);
        box(ctx, '#3c4a5c', 60, 73, 120, 197);
        // Between the legs there is paper with a line round it, and a brighter spot in it.
        box(ctx, '#1c2430', 107, 137, 14, 106);
        box(ctx, '#efe9db', 110, 140, 8, 100);
        box(ctx, '#f6f1e4', 110, 180, 8, 12);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 240, h: 300 });
      const { data } = canvas.getContext('2d').getImageData(0, 0, 240, 300);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 240 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return { cap: share(61, 21, 118, 28), gap: share(111, 142, 6, 96) };
    })()`);
    assert.ok(seen.cap > 97, `only ${seen.cap} % of the cap is there`);
    assert.ok(seen.gap < 15, `${seen.gap} % of the paper between the legs is still there`);
  },
  async 'nothing is seen through grey hair and the light on a nose, only through a lock and between the legs'(
    game,
  ) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const mask = canvasOf(240, 300, (ctx) => {
        box(ctx, '#8f7d68', 80, 20, 80, 60);
        box(ctx, '#3c4a5c', 60, 80, 120, 190);
      });
      const painting = canvasOf(240, 300, (ctx) => {
        box(ctx, '#efe9db', 0, 0, 240, 300);
        box(ctx, '#3a2a1c', 72, 17, 91, 66);
        box(ctx, '#8f7d68', 75, 20, 85, 60);
        box(ctx, '#3a2a1c', 57, 80, 126, 193);
        box(ctx, '#3c4a5c', 60, 83, 120, 187);
        // White hair, half beside where hair was drawn, the light on a nose, and a loose lock with paper in it.
        box(ctx, '#3a2a1c', 76, 27, 10, 18);
        box(ctx, '#efe9db', 78, 29, 6, 14);
        box(ctx, '#3a2a1c', 74, 55, 6, 11);
        box(ctx, '#efe9db', 75, 57, 3, 6);
        box(ctx, '#3a2a1c', 163, 30, 20, 24);
        box(ctx, '#efe9db', 166, 33, 14, 18);
        // Between the legs it is just like that, and it is paper.
        box(ctx, '#1c2430', 107, 137, 14, 106);
        box(ctx, '#efe9db', 110, 140, 8, 100);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 240, h: 300 }, 0, { x: 120, y: 50, r: 70 });
      const { data } = canvas.getContext('2d').getImageData(0, 0, 240, 300);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 240 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return { hair: share(78, 29, 6, 14), nose: share(75, 57, 3, 6), lock: share(168, 35, 10, 14), legs: share(111, 142, 6, 96) };
    })()`);
    assert.ok(seen.hair === 100, `only ${seen.hair} % of the white hair is there`);
    assert.ok(seen.nose === 100, `only ${seen.nose} % of the light on the nose is there`);
    assert.ok(seen.lock < 5, `${seen.lock} % of the paper in the lock is still there`);
    assert.ok(seen.legs < 15, `${seen.legs} % of the paper between the legs is still there`);
  },
  async 'a shining forehead stays on the head, and one sees through under an arm'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#e8e2d0';
      const disc = (ctx, colour, x, y, r) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
      const painting = canvasOf(320, 320, (ctx) => {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, 320, 320);
        disc(ctx, '#30241c', 160, 160, 105);
        disc(ctx, '#c98a5c', 160, 160, 100);
        disc(ctx, PAPER, 160, 110, 24);
        disc(ctx, PAPER, 160, 215, 24);
        // The outline has a gap of three pixels above, and there is a narrow way to what is under the arm.
        ctx.fillStyle = PAPER;
        ctx.fillRect(158, 50, 3, 40);
        ctx.fillRect(158, 230, 3, 40);
      });
      const mask = canvasOf(320, 320, (ctx) => {
        disc(ctx, '#000', 160, 160, 105);
        ctx.globalCompositeOperation = 'destination-out';
        disc(ctx, '#000', 160, 215, 24);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 });
      const alpha = (x, y) => canvas.getContext('2d').getImageData(x, y, 1, 1).data[3];
      return [alpha(160, 110), alpha(160, 215), alpha(100, 160), alpha(20, 20)];
    })()`);
    assert.deepEqual(seen, [255, 0, 255, 0]);
  },
  async 'no paper and no shadow stays between two thin legs, but pale light and white stockings do'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#e4dcc4';
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      // Drawn with thick legs and a narrow gap, painted with thin ones, and a shadow of pen lines under them.
      const body = (ctx, leg, colours) => {
        box(ctx, colours[0], 100, 40, 120, 140);
        box(ctx, colours[1], 100, 180, leg, 120);
        box(ctx, colours[1], 220 - leg, 180, leg, 120);
      };
      const painting = canvasOf(320, 320, (ctx) => {
        box(ctx, PAPER, 0, 0, 320, 320);
        // The paper made darker, with lines of a pen.
        box(ctx, '#8f8a7b', 80, 288, 160, 16);
        for (let y = 288; y < 304; y += 3) box(ctx, '#3e3b35', 80, y, 160, 1);
        // Close beside a foot the lines are so dense that they are one dark spot.
        box(ctx, '#423f38', 214, 282, 44, 18);
        body(ctx, 42, ['#3c5a8c', '#4a3020']);
        // White stockings with a cool fold down to the shoes, a little wider than they were drawn.
        for (const x of [94, 178]) {
          box(ctx, '#eef0ee', x, 230, 48, 56);
          box(ctx, '#c0c8cc', x, 230, 8, 56);
        }
        // As pale as the paper, up to the edge, but uneven.
        for (let y = 60; y < 100; y++)
          for (let x = 188; x < 220; x++) if ((x * 7 + y * 5) % 11 < 7) box(ctx, (x + y) % 2 ? PAPER : '#d2ccb8', x, y, 1, 1);
        // A few points of paper in the loop of a lock.
        box(ctx, PAPER, 102, 60, 3, 4);
        // A stain on the paper between the legs.
        box(ctx, '#f4f0e2', 156, 220, 8, 8);
      });
      const mask = canvasOf(320, 320, (ctx) => {
        body(ctx, 56, ['#3c5a8c', '#4a3020']);
        for (const x of [100, 184]) box(ctx, '#f3ebdc', x, 230, 36, 56);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 }, 24);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return {
        gap: share(146, 186, 28, 112),
        shadow: share(82, 290, 12, 14),
        dense: share(226, 284, 28, 14),
        legs: share(104, 184, 34, 112),
        light: share(186, 58, 30, 44),
        loop: share(103, 61, 1, 2),
        stockings: Math.min(share(96, 232, 44, 52), share(180, 232, 44, 52)),
      };
    })()`);
    assert.ok(seen.gap < 2, `${seen.gap} % between the legs is still there`);
    assert.ok(seen.shadow < 2, `${seen.shadow} % of the shadow is still there`);
    assert.ok(seen.dense < 2, `${seen.dense} % of the dense shadow is still there`);
    assert.equal(seen.loop, 0, 'there is paper in the loop of a lock');
    assert.ok(seen.legs > 97, `only ${seen.legs} % of the leg is there`);
    assert.ok(seen.stockings > 97, `only ${seen.stockings} % of the stockings is there`);
    assert.ok(seen.light > 95, `only ${seen.light} % of the light is there`);
  },
  async 'a scarf that is worn in some positions only is the same red in all of them'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { evened, learn, stuffsOf } = await import('/tools/art/even.ts');
      const doll = (scarf) => dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones: [{ id: 'body', at: [0, 0], box: { w: 100, h: 200, joint: [50, 200] }, shows: ['plain'] }] }, (ctx, { box }) => {
        ctx.fillStyle = '#c4a060';
        ctx.fillRect(0, 0, box.w, box.h);
        ctx.fillStyle = scarf;
        ctx.fillRect(0, 20, 100, 40);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      const painted = (colour) => ({ source: canvasOf(240, 440, (ctx) => stamp(ctx, doll(colour), {}, 120, 420, 2)), joint: [120, 420], density: 2 });
      const [bare, worn] = [doll('#c4a060'), doll('#c8322d')];
      const stuffs = stuffsOf(bare, shot, painted('#c4a060'));
      learn(stuffs, stuffsOf(worn, shot, painted('#d82a28')));
      learn(stuffs, stuffsOf(worn, shot, painted('#a83844')));
      const { canvas } = evened(worn, shot, painted('#a83844'), stuffs);
      return [...canvas.getContext('2d').getImageData(120, 100, 1, 1).data];
    })()`);
    assert.ok(seen[0] > 0xc4 && seen[1] < 0x3c && seen[2] < 0x3a, `the scarf is ${seen}`);
  },
  async 'a chin in the shade stays on its head, over a brown shirt'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'body', at: [0, 0], box: { w: 80, h: 120, joint: [40, 120] }, shows: ['plain'] },
        { id: 'head', at: [0, -110], box: { w: 60, h: 90, joint: [30, 90] }, shows: ['plain'] },
      ];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        ctx.fillStyle = id === 'head' ? '#dec194' : '#b5703a';
        ctx.fillRect(0, 0, box.w, box.h);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      const source = canvasOf(240, 440, (ctx) => {
        const box = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        box('#a5723e', 40, 180, 160, 240);
        // Bright skin, a warm shade under the chin, and a line below it.
        box('#e2c5b2', 60, 20, 120, 146);
        box('#a17360', 60, 166, 120, 26);
        box('#3a2418', 60, 192, 120, 4);
      });
      const piece = { source, joint: [120, 420], density: 2 };
      const { head, body } = inTwo(doll, shot, piece, stuffsOf(doll, shot, piece));
      const at = (canvas, x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
      return { chin: at(head.source, 120, 182), left: at(body, 120, 182), shirt: at(body, 120, 220) };
    })()`);
    assert.equal(seen.chin[3], 255, 'the chin is not on the head');
    assert.equal(seen.left[3], 0, 'the chin stayed on the shirt');
    assert.equal(seen.shirt[3], 255, 'the shirt is gone');
  },
  async 'a breath of colour on the paper goes with it, and a claw that was painted longer stays'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#e7dfd3';
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const claw = (ctx, colour, line, low) => {
        if (line) box(ctx, line, 97, 240, 22, low - 237);
        box(ctx, colour, 100, 240, 16, low - 240);
      };
      const painting = canvasOf(320, 320, (ctx) => {
        box(ctx, PAPER, 0, 0, 320, 320);
        // A warm wash behind the back, as light as the paper, and the shadow on the ground.
        box(ctx, '#e6d8c0', 70, 40, 180, 60);
        box(ctx, '#a89a86', 70, 262, 200, 18);
        box(ctx, '#4a6484', 90, 90, 140, 170);
        // Its line is thin at one place, where the shadow comes in.
        claw(ctx, '#ded5c6', '#2c241e', 274);
        box(ctx, '#6e6252', 97, 262, 3, 5);
      });
      const mask = canvasOf(320, 320, (ctx) => {
        box(ctx, '#2f6692', 90, 90, 140, 170);
        claw(ctx, '#f6ecd0', undefined, 258);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 }, 60);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return { wash: share(72, 42, 176, 44), shadow: share(140, 266, 100, 12), claw: share(101, 242, 14, 31), back: share(92, 92, 136, 140) };
    })()`);
    assert.ok(seen.wash < 2, `${seen.wash} % of the wash is still there`);
    assert.ok(seen.shadow < 2, `${seen.shadow} % of the shadow is still there`);
    assert.ok(seen.claw > 97, `only ${seen.claw} % of the claw is there`);
    assert.equal(seen.back, 100, 'the back has holes');
  },
  async 'a white animal on green paper stays whole, and the green goes from everywhere round it'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#bec7b7';
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const painting = canvasOf(320, 320, (ctx) => {
        box(ctx, PAPER, 0, 0, 320, 320);
        // The shadow on the ground is a darker green.
        box(ctx, '#98a091', 60, 280, 220, 14);
        box(ctx, '#3a2c24', 78, 78, 164, 104);
        box(ctx, '#f6f5f0', 80, 80, 160, 100);
        // A shade on the breast has a little of the green, and lies partly where nothing was drawn.
        box(ctx, '#d8d9c8', 80, 110, 30, 50);
        for (const [x, colour] of [[90, '#f6f5f0'], [140, '#e9e4e6']]) {
          box(ctx, '#3a2c24', x - 2, 176, 34, 110);
          box(ctx, colour, x, 170, 30, 100);
        }
        // Its hooves are grey, with a light on them.
        for (const x of [90, 140]) { box(ctx, '#55524f', x, 270, 30, 14); box(ctx, '#8d8a87', x + 8, 270, 6, 14); }
        // The tail hangs farther from the body than it was drawn.
        box(ctx, '#3a2c24', 262, 90, 20, 150);
        box(ctx, '#8f8d94', 264, 92, 16, 146);
        box(ctx, '#3a2c24', 240, 88, 24, 4);
        box(ctx, '#3a2c24', 240, 180, 24, 4);
      });
      const mask = canvasOf(320, 320, (ctx) => {
        box(ctx, '#f4f0e6', 88, 80, 152, 100);
        box(ctx, '#f4f0e6', 90, 170, 30, 100);
        box(ctx, '#aeaaa2', 140, 170, 30, 100);
        for (const x of [90, 140]) box(ctx, '#3c3a3a', x, 270, 30, 14);
        box(ctx, '#a29d96', 240, 90, 40, 150);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 }, 60, undefined, true);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return {
        stays: { back: share(82, 82, 156, 96), legs: share(92, 184, 26, 84), farther: share(142, 184, 26, 84), hooves: share(92, 271, 26, 12), tail: share(266, 94, 12, 140) },
        goes: { gap: share(124, 190, 12, 70), behind: share(244, 96, 16, 80), shadow: share(180, 282, 90, 10) },
      };
    })()`);
    for (const [what, share] of Object.entries(seen.stays)) assert.ok(share > 97, `${what}: ${share} %`);
    for (const [what, share] of Object.entries(seen.goes)) assert.ok(share < 3, `${what}: ${share} % left`);
  },
  async 'a shadow in grey pencil on the green goes as well, and hooves that were painted wider or lower stay'(
    game,
  ) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const painting = canvasOf(320, 320, (ctx) => {
        box(ctx, '#bec7b7', 0, 0, 320, 320);
        // Between the hooves the pencil lies as dense as a wash, and beside them in lines.
        box(ctx, '#8b8c93', 90, 272, 150, 12);
        for (let y = 262; y < 292; y += 4) box(ctx, '#94959b', 60, y, 200, 2);
        box(ctx, '#3a2c24', 78, 78, 164, 104);
        box(ctx, '#f6f5f0', 80, 80, 160, 100);
        for (const x of [90, 190]) {
          box(ctx, '#3a2c24', x - 2, 176, 34, 90);
          box(ctx, '#f6f5f0', x, 170, 30, 90);
          // Wider than it was drawn.
          box(ctx, '#2c241e', x - 7, 256, 44, 32);
          box(ctx, '#6b4a3a', x - 5, 258, 40, 28);
          // A light down to its edge is grey, and takes the place of the line there.
          box(ctx, '#a8a5a2', x + 8, 262, 12, 26);
        }
      });
      const mask = canvasOf(320, 320, (ctx) => {
        box(ctx, '#f4f0e6', 80, 80, 160, 100);
        for (const x of [90, 190]) {
          box(ctx, '#f4f0e6', x, 170, 30, 90);
          box(ctx, '#574d48', x, 258, 30, 20);
        }
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 }, 60, undefined, true);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return { hooves: [share(85, 258, 40, 28), share(185, 258, 40, 28)], lights: [share(98, 262, 12, 26), share(198, 262, 12, 26)], between: share(130, 260, 50, 32), beside: share(60, 260, 20, 32) };
    })()`);
    for (const share of seen.hooves) assert.ok(share > 95, `only ${share} % of a hoof`);
    for (const share of seen.lights) assert.ok(share > 88, `only ${share} % of the light on a hoof`);
    assert.ok(seen.between < 3 && seen.beside < 3, `shadow: ${seen.between} and ${seen.beside} % left`);
  },
  async 'one sees through a bow and through narrow slits, and a light on dark cloth stays'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#cfdacd';
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const LINE = '#2c241e';
      const painting = canvasOf(320, 320, (ctx) => {
        box(ctx, PAPER, 0, 0, 320, 320);
        // A coat with an arm beside it. Between them it is open below, and a narrow slit goes on up to the shoulder.
        box(ctx, '#b89460', 100, 30, 70, 130);
        box(ctx, '#b89460', 176, 30, 34, 120);
        box(ctx, '#5c4328', 168, 30, 10, 120);
        for (let y = 70; y < 110; y++) box(ctx, PAPER, 172, y, 1 + Math.floor((y - 70) / 14), 1);
        box(ctx, PAPER, 172, 110, 8, 40);
        // A long thin light on the coat.
        box(ctx, '#e6d3a6', 130, 50, 2, 50);
        // Two dark trouser legs that touch below, with a slit above it, and a light along the edge of the second one.
        box(ctx, '#4a5238', 100, 160, 110, 80);
        box(ctx, PAPER, 150, 160, 2, 50);
        box(ctx, PAPER, 150, 214, 2, 26);
        box(ctx, LINE, 208, 160, 2, 80);
        box(ctx, '#d3dab9', 206, 170, 2, 50);
        // A bow that hangs over the edge of the boot.
        box(ctx, '#7a4a2c', 100, 240, 50, 50);
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(156, 256, 5, 0, 7);
        ctx.stroke();
      });
      const mask = canvasOf(320, 320, (ctx) => {
        box(ctx, '#c4a060', 100, 30, 80, 130);
        box(ctx, '#c4a060', 182, 30, 28, 120);
        box(ctx, '#434a34', 100, 160, 110, 80);
        box(ctx, '#7a4a2c', 100, 240, 50, 50);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 }, 24);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return {
        bow: share(155, 255, 3, 3),
        arm: share(173, 90, 1, 18),
        legs: share(150, 164, 2, 40),
        light: share(129, 48, 4, 54),
        edge: share(205, 172, 4, 46),
      };
    })()`);
    assert.ok(seen.bow < 5, `${seen.bow} % of the paper in the bow is still there`);
    assert.ok(seen.arm < 40, `${seen.arm} % of the paper under the arm is still there`);
    assert.ok(seen.legs < 40, `${seen.legs} % of the paper between the legs is still there`);
    assert.ok(seen.light > 97, `only ${seen.light} % of the light on the coat is there`);
    assert.ok(seen.edge > 90, `only ${seen.edge} % of the light along the leg is there`);
  },
  async 'paper goes where thinner legs were painted, and white cuffs, pages and the light on a boot stay'(
    game,
  ) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#d2cfc6';
      const LINE = '#2c1c14';
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const lined = (ctx, colour, x, y, w, h) => { box(ctx, LINE, x, y, w, h); box(ctx, colour, x + 2, y + 2, w - 4, h - 4); };
      const painting = canvasOf(320, 340, (ctx) => {
        box(ctx, PAPER, 0, 0, 320, 340);
        // A wash of thin colour under the feet.
        box(ctx, '#bab39b', 70, 296, 190, 26);
        // A coat, and an arm beside it with a narrow gap that opens below.
        lined(ctx, '#b98f58', 120, 30, 90, 130);
        lined(ctx, '#b98f58', 84, 30, 34, 100);
        box(ctx, LINE, 116, 30, 6, 60);
        box(ctx, PAPER, 118, 60, 3, 72);
        // The white cuff was painted a little beside the drawn one.
        lined(ctx, '#f4efe0', 76, 128, 38, 18);
        // A book in a pocket at the other edge, with its pages above, and a break in the line round them.
        lined(ctx, '#1f5a3c', 186, 80, 26, 40);
        box(ctx, '#c2beb0', 188, 80, 22, 3);
        box(ctx, '#c2beb0', 210, 81, 2, 1);
        box(ctx, LINE, 186, 78, 26, 2);
        // Breeches with a hole between them, which is shut above and below.
        lined(ctx, '#4e5a40', 120, 158, 90, 82);
        box(ctx, LINE, 158, 168, 13, 56);
        box(ctx, PAPER, 160, 170, 9, 52);
        // Boots, and on the second one a light between two lines.
        lined(ctx, '#b5753f', 118, 238, 40, 70);
        lined(ctx, '#b5753f', 172, 238, 40, 70);
        box(ctx, '#6a3a1e', 187, 250, 7, 46);
        box(ctx, '#dccfbd', 189, 252, 3, 42);
      });
      const mask = canvasOf(320, 340, (ctx) => {
        box(ctx, '#c4a060', 86, 30, 122, 100);
        box(ctx, '#c4a060', 122, 30, 86, 130);
        box(ctx, '#f6efdf', 86, 130, 28, 14);
        box(ctx, '#2f6b4a', 188, 80, 20, 40);
        box(ctx, '#434a34', 122, 158, 86, 82);
        box(ctx, '#7a4a2c', 120, 240, 36, 66);
        box(ctx, '#7a4a2c', 174, 240, 36, 66);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 340 }, 24);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 340);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return {
        hole: share(161, 172, 7, 48),
        gap: share(119, 64, 1, 60),
        wash: Math.max(share(76, 300, 36, 18), share(220, 300, 36, 18)),
        cuff: share(78, 130, 34, 14),
        pages: share(190, 80, 18, 3),
        shine: share(188, 252, 5, 42),
      };
    })()`);
    assert.ok(seen.hole < 5, `${seen.hole} % of the paper between the breeches is still there`);
    assert.ok(seen.gap < 40, `${seen.gap} % of the paper beside the arm is still there`);
    assert.ok(seen.wash < 5, `${seen.wash} % of the wash under the feet is still there`);
    assert.ok(seen.cuff > 95, `only ${seen.cuff} % of the cuff is there`);
    assert.ok(seen.pages > 95, `only ${seen.pages} % of the pages is there`);
    assert.ok(seen.shine > 95, `only ${seen.shine} % of the light on the boot is there`);
  },
  async 'on a dark ground no thread of light runs round a figure, and a white collar is whole'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const PAPER = '#cfdacd';
      const disc = (ctx, colour, x, y, r) => { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
      const painting = canvasOf(320, 320, (ctx) => {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, 320, 320);
        // Its edge is soft: it goes over into the paper within a few points.
        const soft = ctx.createRadialGradient(160, 200, 79, 160, 200, 82);
        soft.addColorStop(0, '#3c5a8c');
        soft.addColorStop(1, PAPER);
        disc(ctx, soft, 160, 200, 82);
        // The collar is nearly as pale as the paper, and its outline is thin and light.
        disc(ctx, '#b0b4a4', 160, 90, 41);
        disc(ctx, '#efecdc', 160, 90, 39.6);
      });
      const mask = canvasOf(320, 320, (ctx) => {
        disc(ctx, '#3c5a8c', 160, 200, 80);
        disc(ctx, '#c9a077', 160, 90, 40);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 });
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      let [bright, rim, there, all] = [0, 0, 0, 0];
      for (let y = 0; y < 320; y++)
        for (let x = 0; x < 320; x++) {
          const i = (y * 320 + x) * 4;
          const from = Math.hypot(x + 0.5 - 160, y + 0.5 - 200);
          if (y > 200 && from > 77 && from < 84 && data[i + 3] > 20) {
            rim++;
            // As it is seen on black: its own light, and as much of it as is solid.
            if ((data[i] * data[i + 3]) / 255 > 0x3c + 25) bright++;
          }
          const out = Math.hypot(x + 0.5 - 160, y + 0.5 - 90);
          if (y < 90 && out > 35 && out < 39) {
            all++;
            if (data[i + 3] > 200) there++;
          }
        }
      return { bright: Math.round((bright / rim) * 100), collar: Math.round((there / all) * 100) };
    })()`);
    assert.ok(seen.bright < 8, `${seen.bright} % of the rim shines`);
    assert.ok(seen.collar > 90, `only ${seen.collar} % of the edge of the collar is there`);
  },
  async 'a place is seen with a stick of a metre where one asks for it'(game) {
    const colours = await game.run(`(async () => {
      const made = await see('hall', ['600,900', 'lamp']);
      const image = new Image();
      image.src = made['look/see.png'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)].join(' ');
      // The foot of the stick, its top, a little over it, the lamp, and the door that nobody asked for.
      return [at(600, 895), at(600, 655), at(600, 640), at(1545, 260), at(300, 500)];
    })()`);
    assert.deepEqual(colours, ['255 47 109', '255 255 255', '201 180 140', '232 217 160', '201 180 140']);
  },
  async 'what is seen from afar and from near by is laid side by side'(game) {
    const seen = await game.run(`(async () => {
      const made = await see('pairs', ['lamp']);
      const image = new Image();
      image.src = made['look/see.png'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)].join(' ');
      // The middle of both, and the wall round the one that hangs in its place.
      const wrong = await see('pairs', ['stool']).then(() => 'nothing', (error) => error.message);
      return [at(296, 270), at(872, 270), at(130, 270), wrong];
    })()`);
    assert.deepEqual(seen.slice(0, 3), ['232 217 160', '232 217 160', '201 180 140']);
    assert.match(seen[3], /No stool\. There are lamp/);
  },
  async 'what is put on is drawn over the finished figure, a long one gets a wide sheet and a low one a low sheet, and whoever only stands comes out of the first painting'(
    game,
  ) {
    const round = async () => {
      await game.run('window.given ??= {}; sources().then((made) => { window.made = made; })');
      await game.run(`${paintOver}(made)`);
      return JSON.parse(await game.run('made["jobs.json"]')).map(({ out, images, prompt, w, h }) => ({
        name: out.slice(10, -5),
        prompt,
        w,
        h,
        images: images.length,
      }));
    };
    const names = (jobs) => jobs.map(({ name }) => name);
    const first = await round();
    assert.deepEqual(names(first), ['film-cob-look', 'film-joe-look', 'film-pup-look']);
    // Below a low animal there is no empty paper that a painter would fill.
    const [high, , low] = first.map(({ w, h }) => [w, h]);
    assert.deepEqual(high, [1344, 752]);
    assert.ok(low[0] === 1344 && low[1] < 752 && low[1] % 16 === 0, `the sheet of the low one is ${low}`);
    const filled = await game.run(`(async () => {
      const image = new Image();
      image.src = made['sources/film-pup-look.png'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, image.width, image.height);
      let last = 0;
      for (let i = 0; i < data.length; i += 4)
        if ([0, 1, 2].some((n) => Math.abs(data[i + n] - data[n]) > 30)) last = Math.floor(i / 4 / image.width);
      return [image.height, last / image.height];
    })()`);
    assert.equal(filled[0], low[1]);
    assert.ok(filled[1] > 0.8, `the low one fills ${filled[1]} of the height`);
    const second = await round();
    assert.deepEqual(names(second), ['film-cob-look', 'film-cob-saddled', 'film-joe-look', 'film-pup-look']);
    assert.match(
      second[1].prompt,
      /^Paint only what is still a flat drawing .*: a blue blanket under a brown saddle\./,
    );
    assert.match(await game.run('made.notes'), /Paint these first.*film-cob-saddled, before goes/);
    // The horse is the painted one, and only the saddle and the blanket are as they were drawn.
    const [horse, blanket] = await game.run(`(async () => {
      const read = async (source) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return { ...ctx.getImageData(0, 0, image.width, image.height), data: ctx.getImageData(0, 0, image.width, image.height).data };
      };
      const close = (a, i, [r, g, b], far) => Math.abs(a.data[i] - r) + Math.abs(a.data[i + 1] - g) + Math.abs(a.data[i + 2] - b) < far;
      const [before, now] = [await read(given['film-cob-look']), await read(made['sources/film-cob-saddled.png'])];
      const [w, h] = [1344, 752];
      let [same, blue] = [0, 0];
      for (let i = 0; i < w * h * 4; i += 4) {
        if (close(now, i, [before.data[i], before.data[i + 1], before.data[i + 2]], 24)) same++;
        if (close(now, i, [109, 143, 166], 60)) blue++;
      }
      return [same / (w * h), blue];
    })()`);
    assert.ok(horse > 0.85, `${Math.round(horse * 100)} % is still as it was painted`);
    assert.ok(blanket > 800, `${blanket} pixels of the drawn blanket`);
    const third = await round();
    assert.deepEqual(names(third), [
      'film-cob-look',
      'film-cob-saddled',
      'film-cob-1',
      'film-joe-look',
      'film-pup-look',
    ]);
    const goes = third[2];
    assert.equal(goes.images, 1);
    assert.match(
      goes.prompt,
      /^The same figure stands in a row .* The one on the left is painted already .*a blue blanket under a brown saddle/,
    );
    assert.ok(goes.w > 1344 && goes.w <= 1344 * 1.4 && goes.w % 16 === 0, `the sheet is ${goes.w} wide`);
    // Whoever painted the saddle has changed the colours of the horse as well. It stands beside the next one as it was before.
    const [was, is] = await game.run(`(async () => {
      const coat = async (source, part) => {
        const image = new Image();
        image.src = source;
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [Math.floor(image.width * part), image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const often = new Map();
        for (let i = 0; i < data.length; i += 4) {
          if ([0, 1, 2].every((n) => Math.abs(data[i + n] - data[8 + n]) < 24)) continue;
          const key = [data[i], data[i + 1], data[i + 2]].map((c) => c >> 3).join();
          often.set(key, (often.get(key) ?? 0) + 1);
        }
        return [...often].sort((a, b) => b[1] - a[1])[0][0].split(',').map((c) => c * 8);
      };
      return [await coat(given['film-cob-look'], 1), await coat(made['sources/film-cob-1.png'], 0.45)];
    })()`);
    const apart = Math.hypot(...was.map((c, n) => c - is[n]));
    assert.ok(apart < 14, `the coat was ${was} and is ${is}`);
    await game.run('cut().then((made) => { window.made = made; })');
    const { films, open } = JSON.parse(await game.run('made.cut'));
    const shown = (who) =>
      films[who].flatMap(({ film }) => film.shots.map(({ shot }) => `${shot.name} ${shot.side ?? 'side'}`));
    assert.deepEqual(shown('joe'), ['rest side', 'rest other']);
    assert.deepEqual(shown('cob'), ['rest side', 'saddled side', 'goes side']);
    assert.equal(open, undefined);
  },
  async 'whoever is painted beside the finished one is painted standing once more, and stands like that'(
    game,
  ) {
    const round = async () => {
      await game.run('window.given ??= {}; sources().then((made) => { window.made = made; })');
      await game.run(`${paintOver}(made)`);
      return JSON.parse(await game.run('made["jobs.json"]')).map(({ out }) => out.slice(10, -5));
    };
    assert.deepEqual(await round(), ['film-ben-look']);
    // The first painting has a red patch on the coat that no later one has.
    await game.run(`(async () => {
      const image = new Image();
      image.src = given['film-ben-look'];
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      ctx.fillStyle = '#e01010';
      for (const side of [undefined, 'front', 'other'])
        for (const [x, y] of await pointsOn('ben', 'ben-look', 'body', 0, -110, side)) ctx.fillRect(x - 9, y - 9, 18, 18);
      given['film-ben-look'] = canvas.toDataURL('image/webp', 0.95);
    })()`);
    assert.deepEqual(await round(), [
      'film-ben-look',
      ...['film-ben-1', 'film-ben-2', 'film-ben-3', 'film-ben-other-1'],
    ]);
    // Nobody stands alone beside the finished one: a painter would fill the gap with somebody else.
    const figures = (sheet) =>
      game.run(`(async () => {
        const image = new Image();
        image.src = made['sources/${sheet}.png'];
        await image.decode();
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [image.width, image.height];
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height);
        let count = 0;
        let empty = 99;
        for (let x = 0; x < width; x++) {
          let drawn = false;
          for (let y = 0; y < height && !drawn; y++)
            drawn = [0, 1, 2].some((n) => Math.abs(data[(y * width + x) * 4 + n] - data[n]) > 30);
          if (drawn && empty > 20) count++;
          empty = drawn ? 0 : empty + 1;
        }
        return count;
      })()`);
    assert.equal(await figures('film-ben-2'), 3);
    assert.equal(await figures('film-ben-3'), 3, 'the last one is alone beside the finished one');
    // Each standing in the game, and how much red is on it.
    const stands = async () => {
      await game.run('cut().then((made) => { window.made = made; })');
      return await game.run(`(async () => {
        const found = [];
        for (const { name, film } of JSON.parse(made.cut).films.ben) {
          const image = new Image();
          image.src = made['out/' + name + '.webp'];
          await image.decode();
          const canvas = document.createElement('canvas');
          [canvas.width, canvas.height] = [image.width, image.height];
          const ctx = canvas.getContext('2d');
          ctx.drawImage(image, 0, 0);
          for (const { shot, at, size } of film.shots) {
            if (!shot.name.startsWith('rest')) continue;
            const { data } = ctx.getImageData(...at, ...size);
            let red = 0;
            for (let i = 0; i < data.length; i += 4) if (data[i] > 170 && data[i + 1] < 70 && data[i + 3] > 200) red++;
            found.push([name, shot.name, shot.side ?? 'side', red > 40]);
          }
        }
        return found;
      })()`);
    };
    assert.deepEqual(await stands(), [
      ['film-ben-1', 'rest', 'side', false],
      ['film-ben-3', 'rest', 'front', false],
      ['film-ben-other-1', 'rest', 'other', false],
    ]);
    // Until that sheet is there, the first painting stands in the game.
    await game.run('delete given["film-ben-3"]');
    assert.deepEqual(
      (await stands()).filter(([, , side]) => side === 'front'),
      [['film-ben-2', 'rest', 'front', true]],
    );
  },
  async 'the white half of a nape goes with the head, and no soft thread stays beside the neck'(game) {
    // The line of the pen between them is a pale one the second time.
    for (const line of ['#4a3a30', '#b8aea0']) {
      const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
        { id: 'body', at: [0, 0], box: { w: 80, h: 120, joint: [40, 120] }, shows: ['plain'] },
      ];
      const [HAIR, SKIN, COLLAR, LINE] = ['#c89c58', '#d8b29c', '#e2dcc6', '${line}'];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        if (id === 'body') return fill(COLLAR, 0, 0, box.w, box.h);
        fill(HAIR, 0, 0, 60, 62);
        fill(SKIN, 12, 62, 36, 18);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      const source = canvasOf(240, 440, (ctx) => {
        const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        fill(HAIR, 60, 20, 120, 124);
        fill(SKIN, 84, 144, 72, 40);
        // Half of the nape is as white as the collar, and only the line round the collar parts them.
        fill(COLLAR, 84, 146, 34, 38);
        fill(COLLAR, 40, 172, 160, 248);
        fill(LINE, 40, 170, 100, 3);
        // On its other side the collar goes on upwards as a thin thread beside the neck, with a soft edge towards the paper.
        fill(COLLAR, 156, 146, 2, 28);
        fill('rgba(226, 220, 198, 0.45)', 158, 146, 2, 26);
      });
      const piece = { source, joint: [120, 420], density: 2 };
      const { head, body } = inTwo(doll, shot, piece, stuffsOf(doll, shot, piece));
      const share = (canvas, x, y, w, h) => {
        const { data } = canvas.getContext('2d').getImageData(x, y, w, h);
        let n = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] > 24) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return {
        white: share(body, 86, 148, 30, 18),
        own: share(head.source, 86, 148, 30, 18),
        thread: share(body, 155, 148, 6, 16),
        collar: share(body, 44, 178, 150, 30),
      };
    })()`);
      assert.ok(seen.white < 3, `${seen.white} % of the white half of the nape stayed on the body`);
      assert.ok(seen.own > 97, `only ${seen.own} % of it went with the head`);
      assert.equal(seen.thread, 0, `${seen.thread} % of a thread stayed beside the neck`);
      assert.ok(seen.collar > 97, `only ${seen.collar} % of the collar is there`);
    }
  },
  async 'a head from behind takes its nape along, and sits in the middle of another collar'(game) {
    const seen = await game.run(`(async () => {
      const { dressed, stamp } = await import('/view/plain.ts');
      const { canvasOf } = await import('/tools/art/paint-over.ts');
      const { stuffsOf } = await import('/tools/art/even.ts');
      const { inTwo, seated } = await import('/tools/art/heads.ts');
      const bones = [
        { id: 'head', at: [0, -120], box: { w: 60, h: 80, joint: [30, 80] }, shows: ['plain'] },
        { id: 'body', at: [0, 0], box: { w: 80, h: 120, joint: [40, 120] }, shows: ['plain'] },
      ];
      const [HAIR, SKIN, COLLAR] = ['#c89c58', '#d8b29c', '#e2dcc6'];
      const doll = dressed({ tall: 200, moves: { rest: { ms: 1000, frames: [[0, {}]] } }, bones }, (ctx, { id, box }) => {
        const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
        if (id === 'body') return fill(COLLAR, 0, 0, box.w, box.h);
        fill(HAIR, 0, 0, 60, 62);
        fill(SKIN, 12, 62, 36, 18);
      });
      const shot = { name: 'rest', move: 'rest', at: 0 };
      // The neck is painted from \`from\` to \`to\`, half of it in a light as pale as the collar, and a lock hangs beside it.
      const painted = (from, to, collar, lock) => ({
        source: canvasOf(240, 440, (ctx) => {
          const fill = (colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
          fill(HAIR, 60, 20, 120, 124);
          fill(SKIN, from, 144, to - from, 40);
          fill('#ecd8cc', from, 144, (to - from) / 2, 40);
          if (lock) fill(HAIR, from - 14, 144, 10, 22);
          fill(COLLAR, 40, collar, 160, 420 - collar);
        }),
        joint: [120, 420],
        density: 2,
      });
      const one = painted(84, 156, 172, false);
      const other = painted(90, 162, 172, true);
      const stuffs = stuffsOf(doll, shot, one);
      const [mine, its] = [one, other].map((piece) => inTwo(doll, shot, piece, stuffs));
      const at = (canvas, x, y) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data];
      // A head that was taken for one that stands elsewhere: the collar has the last word.
      const fit = { by: [0, 0], size: 1, apart: 0 };
      return {
        nape: at(mine.body, 100, 160),
        collar: at(mine.body, 100, 180),
        under: at(mine.head.source, 104, 176),
        seat: seated(mine.head, its.head, 0, fit, 200),
        still: seated(mine.head, mine.head, 0, fit, 200),
      };
    })()`);
    assert.equal(seen.nape[3], 0, 'a part of the nape stayed on the body');
    assert.equal(seen.collar[3], 255, 'the collar went with the head');
    assert.equal(seen.under[3], 255, 'under the collar the neck does not go on');
    // Skin, in whatever light: redder than it is yellow beside hair.
    assert.ok(seen.under[0] - seen.under[2] < 80, `under the collar is hair, ${seen.under}`);
    assert.ok(Math.abs(seen.seat[0] - 3) < 0.8, `the head moves ${seen.seat[0]} to the side and not 3`);
    assert.deepEqual(seen.still, [0, 0]);
  },
  async 'a dense shadow of a pencil goes, and a grey shoe that is painted wider stays'(game) {
    const seen = await game.run(`(async () => {
      const { canvasOf, cutOut } = await import('/tools/art/paint-over.ts');
      const box = (ctx, colour, ...at) => { ctx.fillStyle = colour; ctx.fillRect(...at); };
      const painting = canvasOf(320, 320, (ctx) => {
        box(ctx, '#cfdacd', 0, 0, 320, 320);
        box(ctx, '#3c5a8c', 100, 60, 120, 200);
        box(ctx, '#898585', 94, 260, 50, 30);
        box(ctx, '#7a4a2c', 170, 260, 50, 30);
        // It has a little colour of its own, so it is not quite the paper made darker.
        for (let y = 276; y < 292; y++)
          for (let x = 220; x < 270; x++) box(ctx, (x + y) % 2 ? '#50453f' : '#5c514a', x, y, 1, 1);
      });
      const mask = canvasOf(320, 320, (ctx) => {
        box(ctx, '#3c5a8c', 100, 60, 120, 200);
        box(ctx, '#898585', 100, 260, 44, 30);
        box(ctx, '#7a4a2c', 170, 260, 50, 30);
      });
      const { canvas } = cutOut(painting, mask, { x: 0, y: 0, w: 320, h: 320 }, 24);
      const { data } = canvas.getContext('2d').getImageData(0, 0, 320, 320);
      const share = (x, y, w, h) => {
        let n = 0;
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (data[(j * 320 + i) * 4 + 3] > 128) n++;
        return Math.round((n / (w * h)) * 100);
      };
      return { shadow: share(232, 278, 34, 12), shoe: share(95, 262, 47, 26) };
    })()`);
    assert.ok(seen.shadow < 5, `${seen.shadow} % of the shadow is still there`);
    assert.ok(seen.shoe > 92, `only ${seen.shoe} % of the shoe is there`);
  },
};
const bodyChecks = (folder) => ({
  async 'every body is drawn in every move, from every side'(game) {
    // One picture of each move, a little into it: nobody is empty, and nobody has lost most of themselves.
    const found = await game.run(`(() => {
      const canvas = document.querySelector('canvas');
      const ctx = canvas.getContext('2d');
      const high = 120;
      return [...puppets].flatMap(([name, puppet]) => [['', puppet], ...Object.entries(puppet.sides ?? {})].flatMap(([side, one]) => {
        const inkOf = (pose) => {
          ctx.clearRect(0, 0, 600, 400);
          stamp(ctx, one, pose, 300, 300, high / one.tall);
          const { data } = ctx.getImageData(0, 0, 600, 400);
          let ink = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 128) ink++;
          return ink;
        };
        const still = inkOf({});
        return Object.entries(one.moves).map(([move, of]) => [name + ' ' + side + ' ' + move, inkOf(poseAt(of, of.ms * 0.4)) / still]);
      }));
    })()`);
    assert.ok(found.length > 150, `only ${found.length} moves`);
    assert.deepEqual(
      found.filter(([, share]) => !(share > 0.5 && share < 1.7)),
      [],
    );
    await game.shot(`${folder}/bodies.png`);
  },
});

const dollChecks = (folder) => ({
  async 'a doll with a body is whole in every position, and its pocket stays on its right hip'(game) {
    // In the middle of the picture of each one: how much there is of it, and where the yellow tile looks out of the pocket.
    const found = await game.run(`(() => {
      const ctx = document.querySelector('canvas').getContext('2d');
      return Object.fromEntries(Object.entries(places).map(([text, [x, y]]) => {
        const { data } = ctx.getImageData(x - WIDE / 2, y - HIGH + 46, WIDE, HIGH - 24);
        let [ink, tile, across] = [0, 0, 0];
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 128) continue;
          ink++;
          if (data[i] > 190 && data[i + 1] > 140 && data[i + 2] < 90) { tile++; across += (i / 4) % WIDE - WIDE / 2; }
        }
        return [text, { ink, tile, across: tile ? across / tile : 0 }];
      }));
    })()`);
    const still = found.rest.ink;
    for (const [text, { ink, tile }] of Object.entries(found)) {
      assert.ok(
        ink > still * 0.6 && ink < still * 1.4,
        `${text} has ${ink} pixels, and ${still} while it stands`,
      );
      if (text.endsWith('/back')) assert.equal(tile, 0, `the pocket is seen from behind in ${text}`);
      else assert.ok(tile > 8, `the pocket is not seen in ${text}`);
    }
    // It looks at us, so its right is on the left. Whoever looks to the left has it at the edge there.
    const { 'rest/other': other, 'rest/front': front, rest } = found;
    assert.ok(other.across < front.across && front.across < rest.across, JSON.stringify(found));
    await game.shot(`${folder}/dolls.png`);
  },
  async 'grown-ups and animals made of a doll are whole from every side and in every step'(game) {
    // Each of them against how much of it there is while it stands, and every one of another shape than the one before.
    const found = await game.run(`(() => {
      const ctx = document.querySelector('canvas').getContext('2d');
      return Object.fromEntries(Object.entries(places).map(([text, [x, y]]) => {
        const { data } = ctx.getImageData(x - WIDE / 2, y - HIGH + 46, WIDE, HIGH - 24);
        const solid = [];
        for (let i = 3; i < data.length; i += 4) if (data[i] > 128) solid.push((i - 3) / 4);
        const across = solid.map((i) => i % WIDE);
        return [text, { ink: solid.length, left: Math.min(...across), right: Math.max(...across) }];
      }));
    })()`);
    for (const [text, { ink, left, right }] of Object.entries(found)) {
      const still = found[`${text.split(' ')[0]} rest`].ink;
      // An animal is long, and so it is narrow from behind.
      assert.ok(
        ink > still * 0.4 && ink < still * 1.4,
        `${text} has ${ink} pixels, and ${still} while it stands`,
      );
      assert.ok(left > 0 && right < 239, `${text} is cut off`);
    }
    assert.equal(Object.keys(found).length, 25);
    await game.shot(`${folder}/dolls-grown.png`);
  },
  async 'somebody cut out of paper has no line round them, and both eyes also with a bowed head'(game) {
    const found = await game.run(`(() => {
      const ctx = document.querySelector('canvas').getContext('2d');
      return Object.fromEntries(Object.entries(places).map(([text, [x, y]]) => {
        const { data } = ctx.getImageData(x - WIDE / 2, y - HIGH + 46, WIDE, HIGH - 24);
        const at = (i, j) => (j * WIDE + i) * 4;
        let [ink, black, rim, dark] = [0, 0, 0, 0];
        for (let j = 1; j < HIGH - 25; j++) for (let i = 1; i < WIDE - 1; i++) {
          const k = at(i, j);
          if (data[k + 3] < 250) continue;
          ink++;
          if ([at(i - 2, j), at(i + 2, j)].some((n) => data[n + 3] < 30)) {
            rim++;
            if (Math.max(data[k], data[k + 1], data[k + 2]) < 34) dark++;
          }
          // The pupils are the darkest there is in the face.
          if (data[k] < 62 && data[k + 1] < 50 && data[k + 2] < 42) black++;
        }
        return [text, { ink, black, line: dark / rim }];
      }));
    })()`);
    await game.shot(`${folder}/dolls-cut.png`);
    const still = found.rest;
    for (const [text, { ink, line }] of Object.entries(found)) {
      assert.ok(ink > still.ink * 0.55 && ink < still.ink * 1.4, `${text} has ${ink}, and ${still.ink}`);
      assert.ok(line < 0.2, `${text} has a dark line round ${Math.round(line * 100)} % of it`);
    }
    // A small part far from the neck was cut off when the head was turned back: an eye and a brow were gone.
    assert.ok(found.nods.black > still.black * 0.6, JSON.stringify(found));
  },
  async 'onlookers and all dolls: nobody is drawn before somebody sees them, and roughly until they are painted'(
    game,
  ) {
    // A game with ten dolls stood still for minutes before its first page.
    const { before, after, high, sharp } = await game.run(`(async () => {
      const { Figures } = await import('/view/figures.ts');
      const made = (one) => [one, ...Object.values(one.sides ?? {})]
        .flatMap(({ parts }) => parts.flatMap(({ drawings }) => Object.entries(drawings)))
        .filter(([, drawing]) => drawing.made !== false).map(([name]) => name);
      const cob = figures.cob();
      const large = figures.weaver();
      const rough = large.rough();
      // Taking a look into use asks which textures are still needed, and needs no drawing for that.
      Figures.prototype.setPuppets.call({ all: new Map(), textures: new Map() }, { cob, rough });
      const before = [...made(cob), ...made(rough)];
      const high = Math.max(...rough.parts.map(({ drawings }) => drawings.rest.source.height));
      return { before, after: [...new Set(made(rough))], high, sharp: large.parts[0].drawings.rest.density / rough.parts[0].drawings.rest.density };
    })()`);
    assert.deepEqual(before, []);
    assert.deepEqual(after, ['rest']);
    assert.ok(high <= 240 && sharp > 1.1, `${high} pixels high, ${sharp} times as sharp`);
  },
  async 'onlookers stand in a picture at their true size, and a hat is drawn without the head'(game) {
    const seen = await game.run(`(async () => {
      const { ONLOOKERS } = await import('/tests/room/onlookers.ts');
      const ctx = document.querySelector('canvas').getContext('2d');
      return Object.fromEntries(Object.entries(ONLOOKERS).map(([name, [x, y]]) => {
        const [left, top, w, h] = [x - 145, Math.max(y - 380, y > 400 ? 330 : 0), 290, 0];
        const high = y + 26 - top;
        const { data } = ctx.getImageData(left, top, w, high);
        const at = [];
        for (let i = 3; i < data.length; i += 4) if (data[i] > 128) at.push((i - 3) / 4);
        const [across, down] = [at.map((i) => i % w), at.map((i) => Math.floor(i / w) + top)];
        return [name, { ink: at.length, left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), foot: Math.max(...down), y }];
      }));
    })()`);
    await game.shot(`${folder}/dolls-onlookers.png`);
    for (const [name, { ink, left, right, foot, y }] of Object.entries(seen)) {
      assert.ok(ink > 300 && left > 0 && right < 289, `${name} is not whole`);
      if (name !== 'hat')
        assert.ok(Math.abs(foot - y) < 24, `${name} ends at ${foot}, and the ground is at ${y}`);
    }
    const high = (name) => seen[name].y - seen[name].top;
    // Whoever sits is about as high as the back and the head together, and whoever cheers reaches over their head.
    assert.ok(
      high('hugs') > 0.4 * 172 * 1.4 && high('hugs') < 0.7 * 172 * 1.4,
      `${high('hugs')} while sitting`,
    );
    assert.ok(high('both') > 172 * 1.6 * 1.05, `${high('both')} with both arms in the air`);
    assert.ok(high('claps') < 172 * 1.6 * 1.08, `${high('claps')} while clapping`);
    // The hat lies where it sits on the head, and there is nothing under it.
    assert.ok(Math.abs(high('hat') - high('hatted')) < 2, 'the hat is not where the head is');
    assert.ok(seen.hat.ink < seen.hatted.ink * 0.2, 'more than the hat is drawn');
    assert.ok(
      high('hatted') > high('bare') && seen.hat.foot - seen.hat.top < 32,
      'a line hangs down from the hat',
    );
  },
});

const bareChecks = {
  async 'a game that uses nothing extra shows nothing extra'(game) {
    // What the player sees and can reach with the keyboard, by its class.
    const seen = () =>
      game.run(`[...document.querySelectorAll('.stage button, .stage input, .goal, .verb-bar, .container-box, .item')]
        .filter((e) => e.checkVisibility()).map((e) => e.className || e.type).sort()`);
    assert.deepEqual(await seen(), ['hud-button hud-reveal', 'hud-button hud-settings']);
    await game.tap('[data-id="lamp"]', 'right');
    await game.sleep(100);
    assert.deepEqual([await game.run('running.busy'), (await game.state()).flags.lit], [false, false]);
    assert.equal(await game.run('document.querySelector(".verb-menu").hidden'), true);
    await game.press('j');
    assert.equal(await game.run('!!document.querySelector(".panel")'), false);
    await game.tap('[data-id="lamp"]');
    await game.until(`!running.busy && ${text} === "That is better."`);
    await game.press('Escape');
    const names = await game.run(
      '[...document.querySelectorAll(".settings b, .settings legend")].map((e) => e.textContent)',
    );
    assert.deepEqual(names, [
      'Text size',
      'Text goes on by itself',
      'It stays',
      'Dark behind text',
      'Still picture',
      'Normal cursor',
    ]);
    assert.equal(await game.run('document.querySelectorAll(".slider").length'), 0);
    await game.shot(`${folder}/bare-settings.png`);
  },
};
const starterChecks = {
  async 'what has no picture is drawn by the engine'(game) {
    const drafts = () => game.run('[...running.drafts].sort()');
    await game.until('running.drafts.has("figure baker")');
    assert.deepEqual(await drafts(), ['figure baker', 'figure hero', 'place square']);
    const shows = () => game.run('running.picture.current.key');
    const before = await shows();
    await game.tap('[data-id="horseshoe"]');
    await game.until('running.state.items.includes("horseshoe") && !running.busy');
    assert.notEqual(await shows(), before, 'the horseshoe is still over the door');
    assert.ok((await drafts()).includes('thing horseshoe'));
    assert.match(await game.run('document.querySelector(".item img").src'), /^data:image\/svg/);
    await game.shot(`${folder}/starter.png`);
    // Whoever makes the game sees what is still missing.
    await game.press('F2');
    assert.match(
      await game.run('[...document.querySelectorAll(".maker details")].map((e) => e.textContent).join()'),
      /Without a picture.*figure baker/,
    );
  },
  async 'somebody who joins the others is seen at once, and whoever is in front is clicked'(game) {
    await game.until('running.drafts.has("figure baker")');
    await game.run(`(async () => {
      const { presentation: show } = await import('/starter/src/show/presentation.ts');
      const { game: def } = await import('/starter/src/game/game.ts');
      const { cast } = show;
      show.colours = { stranger: { coat: '#1030f0' } };
      show.cast = running.show.cast = (state, from) => [...cast(state, from),
        ...(state.had.includes('horseshoe') ? [{ id: 'stranger', x: 740, y: 990 }] : [])];
      // The one behind comes later in the list, and is nevertheless covered by the one in front.
      const about = (id, label) => ({ id, view: 'square', on: id, label, kind: 'look',
        area: { x: -90, y: -400, w: 180, h: 400 }, click: (turn) => turn.say('It is the ' + label + '.') });
      def.hotspots = def.hotspots.filter((h) => h.id !== 'baker');
      def.hotspots.push({ ...about('stranger', 'stranger'), when: (s) => s.had.includes('horseshoe') }, about('baker', 'baker'));
    })()`);
    await game.tap('[data-id="horseshoe"]');
    await game.until('running.state.items.includes("horseshoe") && !running.busy');
    assert.equal(await game.run('running.picture.figures.has("stranger")'), true, 'nobody has come');
    assert.deepEqual(
      await game.run(
        '[...document.querySelectorAll(".hotspots [data-id]")].slice(0, 2).map((e) => e.dataset.id)',
      ),
      ['baker', 'stranger'],
    );
    const blue = await game.run(`(() => {
      const { source } = running.puppets.stranger.parts.find(({ id }) => id === 'body').drawings.rest ?? Object.values(running.puppets.stranger.parts.find(({ id }) => id === 'body').drawings)[0];
      return [...source.getContext('2d').getImageData(source.width / 2, source.height / 2, 1, 1).data]; })()`);
    assert.ok(blue[2] > 150 && blue[0] < 60, `the coat is ${blue}`);
    await game.shot(`${folder}/joined.png`);
  },
  async 'what somebody wears is seen on a figure that the engine has drawn'(game) {
    await game.until('running.drafts.has("figure baker")');
    const worn = () => game.run('[...document.querySelectorAll(".hotspots .part")].map((e) => e.dataset.id)');
    assert.deepEqual(await worn(), []);
    await game.run(`(async () => {
      const { game: def } = await import('/starter/src/game/game.ts');
      def.hotspots.push({ id: 'scarf', view: 'square', on: 'baker', label: 'Scarf', kind: 'look',
        when: (s) => s.had.includes('horseshoe'), area: { x: -50, y: -270, w: 100, h: 60 }, click: (turn) => turn.say('Red.') });
    })()`);
    await game.tap('[data-id="horseshoe"]');
    await game.until('running.state.items.includes("horseshoe") && !running.busy');
    assert.deepEqual(await worn(), ['scarf']);
    const stroke = 'getComputedStyle(document.querySelector("[data-id=scarf]")).stroke';
    assert.notEqual(await game.run(stroke), 'rgba(0, 0, 0, 0)', 'the scarf is not seen');
    await game.shot(`${folder}/worn.png`);
  },
};

const things = workshopChecks(folder);
const places = worldChecks(folder);
const stage = { ...theatreChecks(folder), ...handsChecks(folder) };
const attic = atticChecks(folder);
const harbour = harbourChecks(folder);
const edges = edgeChecks();
Object.assign(
  checks,
  yardChecks,
  things,
  places,
  stage,
  attic,
  harbour,
  edges,
  recordChecks,
  artChecks,
  bareChecks,
  bodyChecks(folder),
  dollChecks(folder),
  starterChecks,
);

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
  ...atticWindows,
  ...edgeWindows,
  ...harbourWindows,
  ...theatreWindows,
  ...handsWindows,
  'text goes on without a click if the player wants that': {
    stored: { ...paid, ...settings({ autoText: true, form: 2 }) },
  },
  'text waits for a click': { width: 1200, height: 900, stored: paid },
  'hurried clicks skip no text': { stored: paid },
  'what happens does not look like a reply': { stored: paid },
  'a small window with the largest text': { width: 1024, height: 576, stored: settings({ textSize: 1.5 }) },
  'a still picture has the same things in it': { stored: { 'test-world.settings': { stillCamera: true } } },
  'nobody slides about in a still picture': { stored: { 'test-yard.settings': { stillCamera: true } } },
  'the yard in a small window with the largest text': {
    width: 1024,
    height: 576,
    stored: { 'test-yard.settings': { textSize: 1.5 } },
  },
};

const server = process.argv[3]
  ? undefined
  : await createServer({ root, logLevel: 'error', server: { port: 0 } });
await server?.listen();
const url = process.argv[3] ?? new URL('tests/room/index.html', server.resolvedUrls.local[0]).href;
const pageOf = (name) => {
  if (name in edges) return new URL(edgePages[name] ?? 'theatre.html', url).href;
  if (name in things) return new URL(`workshop.html${workshopPages[name] ?? ''}`, url).href;
  if (name in stage) return new URL(`theatre.html${theatrePages[name] ?? ''}`, url).href;
  if (name in places) return new URL(`world.html${worldPages[name] ?? ''}`, url).href;
  if (name in attic) return new URL(`attic.html${atticPages[name] ?? ''}`, url).href;
  if (name in harbour) return new URL(`harbour.html${harbourPages[name] ?? ''}`, url).href;
  if (name in artChecks) {
    const plan = name.startsWith('somebody is painted to both sides')
      ? 'art-both-plan'
      : name.startsWith('whoever is painted beside the finished one')
        ? 'art-beside-plan'
        : name.startsWith('what is put on is drawn over')
          ? 'art-wide-plan'
          : name.startsWith('whoever is seen in another way')
            ? 'art-rider-plan'
            : name.startsWith('whoever is only drawn')
              ? 'art-drawn-plan'
              : 'art-plan';
    return new URL(`../../tools/art/index.html?plan=/tests/room/${plan}.ts`, url).href;
  }
  if (name in recordChecks) return new URL('?record', url).href;
  if (name.startsWith('every body is drawn')) return new URL('bodies.html', url).href;
  // Every fourth step tells enough: to look at a doll takes seconds.
  if (name.startsWith('a doll with a body'))
    return new URL(
      'dolls.html?show=rest,rest/front,rest/other,rest/back,walk-1,walk-4,walk-8/other,sits,sits/other,rest~merry',
      url,
    ).href;
  if (name.startsWith('somebody cut out of paper'))
    return new URL('dolls.html?who=broker&show=rest,rest/front,rest/other,walk-3,nods,rest~cross~a', url)
      .href;
  if (name.startsWith('onlookers ')) return new URL('dolls.html?onlookers&who=hen,cob,porter', url).href;
  if (name.startsWith('grown-ups and animals made of a doll'))
    return new URL(
      'dolls.html?who=weaver,porter,sentry,cob,hen&show=rest,rest/other,rest/back,walk-2,walk-4/other',
      url,
    ).href;
  if (name in bareChecks) return new URL('bare.html', url).href;
  if (name in starterChecks) return new URL('../../starter/index.html', url).href;
  if (/^(somebody who is drawn whole|nobody vanishes|whoever (came towards us|is seen small))/.test(name))
    return new URL('yard.html?film', url).href;
  if (name.startsWith('only somebody without drawings')) return new URL('yard.html?both', url).href;
  return name in yardChecks ? new URL('yard.html', url).href : url;
};

const words = process.env.CHECKS?.split(',') ?? [''];
const wanted = Object.entries(checks).filter(([name]) => words.some((w) => name.includes(w)));
/** As many at the same time as the computer has processors, unless `AT_ONCE` says how many. One that is busy, or that has no graphics card, needs a small number. */
const atOnce = Math.max(Number(process.env.AT_ONCE) || cpus().length, 1);
let next = 0;
const worker = async () => {
  while (next < wanted.length) {
    const i = next++;
    // As they are done, so that a long run tells at once what has gone wrong.
    console.log(await runCheck(wanted[i], i));
  }
};
/** These are about something else than the text, or about voices, and look on while it goes on by itself. */
const onlookers = new Set([
  'Escape asks once before it skips a scene, and never skips a single line',
  'a voice moves the mouth and lowers the music',
  'a voice stands still while nobody looks',
  'words stand over the head of whoever says them',
  'the smallest phone has room for everything',
  'people are asked about what is known and shown what is carried',
  'with the keyboard the subjects are gone through one after another',
  'a long list of subjects takes the place of the answers',
  'names are looked up in a register',
  'a witness is caught with what is known',
  'what has been said stays in sight in a column',
  'a game without words asks with pictures',
  'everything that is known is large enough in the smallest window',
]);
const windowOf = (name) => {
  const { stored = {}, ...size } = windows[name] ?? {};
  if (!onlookers.has(name)) return { ...size, stored };
  const id = `test-${/(\w+)\.html/.exec(pageOf(name))[1]}.settings`;
  return { ...size, stored: { ...stored, [id]: { ...stored[id], autoText: true, form: 2 } } };
};
const runCheck = async ([name, check], i) => {
  const game = await openGame(pageOf(name), windowOf(name));
  try {
    if (name.startsWith('every body is drawn')) await game.until('!!document.body.dataset.ready', 30_000);
    else if (name in artChecks || pageOf(name).includes('dolls.html'))
      await game.until('document.title === "ready"', 60_000);
    else if (pageOf(name).includes('?begin=')) await game.until('!!window.running?.started && !running.busy');
    else {
      await game.until('!!document.querySelector(".title-screen .main:not(:disabled)")');
      await game.begin();
      await game.settle();
    }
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
};
await Promise.all(Array.from({ length: Math.min(atOnce, wanted.length) }, worker));
await server?.close();
