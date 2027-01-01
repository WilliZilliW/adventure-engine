import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, expect, it } from 'vitest';
// @ts-expect-error -- a tool of Node, without types
import { drawPart, readPlan } from '../tools/plan-chart.mjs';

type Step = [name: string, part: string, text: string, needs: string[], kind?: string];
const PARTS = { a: ['Morning', 'The mill', '#f3e2c2'], b: ['Evening', 'The <square>', '#dfe8cf'] };
const GOOD: Step[] = [
  ['name', 'a', 'The dog’s name', [], 'kept'],
  ['string', 'a', 'String', []],
  ['needle', 'a', 'THE HAYSTACK\na needle', []],
  ['mended', 'a', 'The sack is mended', ['string', 'needle']],
  ['flour', 'a', 'Flour', ['mended', 'name'], 'gate'],
  ['call', 'b', 'The dog & its name', ['flour', 'name']],
  ['bread', 'b', 'Bread', ['call'], 'end'],
];
const faults = (...more: Step[]) => readPlan(PARTS, [...GOOD.slice(0, -1), ...more, GOOD.at(-1)]).faults;

it('has nothing to say about a plan that holds', () => {
  const read = readPlan(PARTS, GOOD);
  expect(read.faults).toEqual([]);
  expect(read.missed).toEqual([]);
  expect(read.level).toMatchObject({ string: 0, mended: 1, flour: 2, call: 3, bread: 4 });
});

it('tells what does not hold', () => {
  expect(faults(['hat', 'b', 'A hat', ['flour']])).toEqual(['hat is for nothing']);
  expect(faults(['hat', 'b', 'A hat', ['wool']], ['shop', 'b', 'Sold', ['hat'], 'end'])).toEqual([
    'hat needs wool, which does not come before it',
  ]);
  expect(faults(['hat', 'b', 'A hat', ['needle']], ['shop', 'b', 'Sold', ['hat'], 'end'])).toEqual([
    'hat reaches back to needle, past a door that has shut',
  ]);
  expect(faults(['hat', 'a', 'A hat', ['call']], ['shop', 'b', 'Sold', ['hat'], 'end'])).toContain(
    'hat needs call from a later part',
  );
  expect(faults(['call', 'b', 'Again', ['flour']])).toContain('Two steps are called call');
  expect(faults(['hat', 'c', 'A hat', ['flour'], 'end'])).toContain('hat belongs to c, which is no part');
});

it('tells what can be missed', () => {
  const more: Step[] = [
    ...GOOD.slice(0, -1),
    ['look', 'b', 'The view', ['flour'], 'end'],
    ['bread', 'b', 'Bread', ['call'], 'end'],
  ];
  expect(readPlan(PARTS, more).missed).toEqual(['look']);
});

it('draws every step once, nothing over another, and no line behind a box', () => {
  // `name` is needed two rows below: its line has to go past the row between.
  const { svg, width, height } = drawPart(PARTS, GOOD, 'a');
  const boxes = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="214" height="72"/g)].map(
    ([, x, y]) => ({
      x: Number(x),
      y: Number(y),
    }),
  );
  expect(boxes).toHaveLength(5);
  for (const [i, box] of boxes.entries()) {
    expect(box.x).toBeGreaterThan(0);
    expect(box.x + 214).toBeLessThan(width);
    expect(box.y + 72).toBeLessThan(height);
    for (const other of boxes.slice(i + 1))
      if (other.y === box.y) expect(Math.abs(other.x - box.x)).toBeGreaterThanOrEqual(214);
  }
  const passing = [...svg.matchAll(/, ([\d.]+) ([\d.]+) V ([\d.]+)/g)].map(([, x, top]) => ({
    x: Number(x),
    top: Number(top),
  }));
  expect(passing).toHaveLength(1);
  for (const { x, top } of passing)
    for (const box of boxes) if (box.y === top) expect(x < box.x || x > box.x + 214).toBe(true);
  expect(svg).toContain('font-weight="bold">THE HAYSTACK<');
});

it('writes safely, and marks what comes back from an earlier part', () => {
  const { svg } = drawPart(PARTS, GOOD, 'b');
  expect(svg).toContain('The &lt;square>');
  expect(svg).toContain('The dog &amp; its name');
  expect(svg.match(/<circle/g)).toHaveLength(1);
});

const at = mkdtempSync(join(tmpdir(), 'plan-chart-'));
afterAll(() => rmSync(at, { recursive: true, force: true }));

it('is run on a file, and stops at a plan that does not hold', () => {
  const file = join(at, 'steps.mjs');
  const run = () =>
    execFileSync(process.execPath, [resolve(import.meta.dirname, '../tools/plan-chart.mjs'), file], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
  const write = (steps: Step[]) =>
    writeFileSync(
      file,
      `export const PARTS = ${JSON.stringify(PARTS)};\nexport const STEPS = ${JSON.stringify(steps)};\n`,
    );
  write(GOOD);
  expect(run()).toContain('7 steps in all, 5 one after another');
  expect(readFileSync(join(at, 'part-1.svg'), 'utf8')).toContain('Evening');
  write([...GOOD, ['hat', 'b', 'A hat', ['flour']]]);
  expect(run).toThrow(/hat is for nothing/);
});
