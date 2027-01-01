import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME, ROOT } from './browser.mjs';

/**
 * The puzzle chart of a plan, before there is a game: tells whether it holds, and draws a picture for each part.
 *
 *   node tools/plan-chart.mjs docs/plan-chart/steps.mjs            writes part-0.svg, part-1.svg … beside it
 *   node tools/plan-chart.mjs docs/plan-chart/steps.mjs --png out  and the same as PNG into the folder `out`
 *
 * The file gives two things. What is in the way of what is written down once, and the rest follows from it:
 *
 *   export const PARTS = { a: ['The mill', 'A morning', '#f3e2c2'] };
 *   export const STEPS = [
 *     ['string', 'a', 'String,\nfrom the kite', []],
 *     ['needle', 'a', 'THE HAYSTACK\na needle', []],
 *     ['sack', 'a', 'The sack\nis mended', ['string', 'needle'], 'end'],
 *   ];
 *
 * A step has a name, its part, its text, the steps that it needs, and perhaps a kind. `gate` is a narrow place: a door shuts
 * behind it. `kept` is remembered or carried past such a door on purpose, and is drawn in yellow. `end` is the end. A line in
 * capitals is the name of a puzzle.
 *
 * `npm run review` draws the chart of the finished game out of the game itself, and the two must say the same.
 */

/** What is wrong with a plan, in words. And how many steps come one after another at least. */
export function readPlan(PARTS, STEPS) {
  const faults = [];
  const parts = Object.keys(PARTS);
  const byName = new Map();
  const level = {};
  for (const step of STEPS) {
    const [name, part, , needs, kind] = step;
    if (byName.has(name)) faults.push(`Two steps are called ${name}`);
    if (!parts.includes(part)) faults.push(`${name} belongs to ${part}, which is no part`);
    for (const need of needs) {
      const other = byName.get(need);
      if (!other) faults.push(`${name} needs ${need}, which does not come before it`);
      else if (parts.indexOf(other[1]) > parts.indexOf(part))
        faults.push(`${name} needs ${need} from a later part`);
      else if (other[1] !== part && other[4] !== 'gate' && other[4] !== 'kept')
        faults.push(`${name} reaches back to ${need}, past a door that has shut`);
    }
    if (kind !== 'end' && !STEPS.some((other) => other[3].includes(name)))
      faults.push(`${name} is for nothing`);
    byName.set(name, step);
    level[name] = Math.max(-1, ...needs.map((need) => level[need] ?? -1)) + 1;
  }
  // Who goes through the last narrow place of a part has to have done the rest of it, or it can be missed for ever.
  const missed = [];
  for (const part of parts) {
    const mine = STEPS.filter((step) => step[1] === part);
    const needed = new Set();
    const follow = (name) => {
      if (needed.has(name)) return;
      needed.add(name);
      for (const need of byName.get(name)?.[3] ?? []) follow(need);
    };
    if (mine.length) follow(mine.at(-1)[0]);
    missed.push(...mine.map(([name]) => name).filter((name) => !needed.has(name)));
  }
  return { faults, missed, level };
}

const BOX = { w: 214, h: 72 };
const GAP = 116;
/** So much room a line takes that goes past a row. */
const LANE = 26;
const INK = '#3b2f25';
const escaped = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** One part as a picture: who needs nothing stands at the top, and everything stands below what it needs. */
export function drawPart(PARTS, STEPS, part) {
  const { level } = readPlan(PARTS, STEPS);
  const [title, when, colour] = PARTS[part];
  const mine = STEPS.filter((step) => step[1] === part);
  const kinds = new Map(STEPS.map(([name, , , , kind]) => [name, kind]));
  const first = Math.min(...mine.map(([name]) => level[name]));
  const rows = [];
  const put = (row, item) => {
    rows[row] ??= [];
    rows[row].push(item);
  };
  for (const [name] of mine) put(level[name] - first, { name, near: new Set(), w: BOX.w + 16 });
  const items = new Map(rows.flat().map((item) => [item.name, item]));
  // A line that passes a row gets a place in it, so that it goes between the boxes and not behind them.
  const lines = [];
  for (const [name, , , needs] of mine)
    for (const need of needs) {
      if (!items.has(need)) continue;
      const way = [items.get(need)];
      for (let row = level[need] + 1; row < level[name]; row++) {
        const lane = { near: new Set(), w: LANE, row: row - first };
        put(row - first, lane);
        way.push(lane);
      }
      way.push(items.get(name));
      for (let i = 1; i < way.length; i++) {
        way[i].near.add(way[i - 1]);
        way[i - 1].near.add(way[i]);
      }
      lines.push(way);
    }
  for (const [name] of mine) items.get(name).row = level[name] - first;
  const wide = (row) => row.reduce((sum, item) => sum + item.w, 0);
  const W = Math.max(900, ...rows.map((row) => wide(row) + 60));
  const place = (row) => {
    let x = (W - wide(row)) / 2;
    for (const item of row) {
      item.x = x + item.w / 2;
      x += item.w;
    }
  };
  rows.forEach(place);
  // Each row in the order that keeps its lines short: some times down and up again.
  for (let round = 0; round < 40; round++) {
    const down = round % 2 === 0;
    for (const row of down ? rows : [...rows].reverse()) {
      const wish = (item) => {
        const near = [...item.near].filter((other) => (down ? other.row < item.row : other.row > item.row));
        return near.length ? near.reduce((sum, other) => sum + other.x, 0) / near.length : item.x;
      };
      const wishes = new Map(row.map((item) => [item, wish(item)]));
      row.sort((a, b) => wishes.get(a) - wishes.get(b));
      place(row);
    }
  }
  const H = 96 + rows.length * GAP;
  const yOf = (item) => 138 + item.row * GAP;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Georgia, serif">`,
    `<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="${INK}"/></marker></defs>`,
    `<rect width="${W}" height="${H}" fill="#fffdf7"/>`,
    `<rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="12" fill="${colour}" opacity="0.6"/>`,
    `<text x="30" y="44" font-size="27" font-weight="bold" fill="${INK}">${escaped(title)}</text>`,
    `<text x="30" y="72" font-size="18" font-style="italic" fill="${INK}">${escaped(when)}</text>`,
  ];
  for (const way of lines) {
    let path = `M${way[0].x} ${yOf(way[0]) + BOX.h / 2}`;
    for (let i = 1; i < way.length; i++) {
      const from = yOf(way[i - 1]) + BOX.h / 2;
      const last = i === way.length - 1;
      const to = yOf(way[i]) - BOX.h / 2 - (last ? 3 : 0);
      const half = (from + to) / 2;
      path += ` C ${way[i - 1].x} ${half}, ${way[i].x} ${half}, ${way[i].x} ${to}`;
      if (!last) path += ` V ${yOf(way[i]) + BOX.h / 2}`;
    }
    out.push(`<path d="${path}" fill="none" stroke="${INK}" stroke-width="1.5" marker-end="url(#a)"/>`);
  }
  for (const [name, , text, needs, kind] of mine) {
    const item = items.get(name);
    const y = yOf(item);
    const strong = kind === 'gate' || kind === 'end';
    out.push(
      `<rect x="${item.x - BOX.w / 2}" y="${y - BOX.h / 2}" width="${BOX.w}" height="${BOX.h}" rx="${strong ? 32 : 6}" fill="${kind === 'kept' ? '#fff1b8' : '#fffdf7'}" stroke="${INK}" stroke-width="${strong ? 3 : 1.4}"/>`,
    );
    if (needs.some((need) => !items.has(need) && kinds.get(need) === 'kept'))
      out.push(
        `<circle cx="${item.x + BOX.w / 2 - 4}" cy="${y - BOX.h / 2 + 4}" r="9" fill="#ffd84d" stroke="${INK}" stroke-width="1.4"/>`,
      );
    const words = text.split('\n');
    words.forEach((line, i) => {
      const caps = line === line.toUpperCase() && /\p{Lu}{3}/u.test(line);
      // A long line is pressed together rather than cut off.
      const tight =
        line.length * (caps ? 11 : 7.2) > BOX.w - 12
          ? ` textLength="${BOX.w - 14}" lengthAdjust="spacingAndGlyphs"`
          : '';
      out.push(
        `<text x="${item.x}" y="${y + 5 + (i - (words.length - 1) / 2) * 19}" font-size="15" text-anchor="middle" fill="#2a211a"${caps ? ' font-weight="bold"' : ''}${tight}>${escaped(line)}</text>`,
      );
    });
  }
  out.push('</svg>');
  return { svg: `${out.join('\n')}\n`, width: Math.ceil(W), height: H };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [file, option, folder] = process.argv.slice(2);
  if (!file || (option && (option !== '--png' || !folder)))
    throw new Error('Which plan? node tools/plan-chart.mjs docs/plan-chart/steps.mjs [--png folder]');
  const { PARTS, STEPS } = await import(pathToFileURL(resolve(file)).href);
  const { faults, missed, level } = readPlan(PARTS, STEPS);
  for (const fault of faults) console.error(fault);
  if (faults.length) process.exit(1);
  const long = (steps) => {
    const levels = steps.map(([name]) => level[name]);
    return Math.max(...levels) - Math.min(...levels) + 1;
  };
  Object.keys(PARTS).forEach((part, i) => {
    const mine = STEPS.filter((step) => step[1] === part);
    if (!mine.length) return;
    const { svg, width, height } = drawPart(PARTS, STEPS, part);
    const to = join(dirname(resolve(file)), `part-${i}.svg`);
    writeFileSync(to, svg);
    if (folder) {
      mkdirSync(folder, { recursive: true });
      const profile = mkdtempSync(join(tmpdir(), 'plan-'));
      const png = resolve(folder, `part-${i}.png`);
      execFileSync(
        CHROME,
        [
          '--headless=new',
          ...ROOT,
          '--hide-scrollbars',
          `--user-data-dir=${profile}`,
          `--window-size=${width},${height}`,
          `--screenshot=${png}`,
          pathToFileURL(to).href,
        ],
        { stdio: 'ignore', timeout: 60_000 },
      );
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    }
    console.log(`${PARTS[part][0]}: ${mine.length} steps, ${long(mine)} one after another`);
  });
  console.log(`${STEPS.length} steps in all, ${long(STEPS)} one after another`);
  if (missed.length) console.log(`Can be missed, because the way on does not need it: ${missed.join(', ')}`);
}
