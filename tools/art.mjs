import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { createServer } from 'vite';
import { movedSheets } from './art-moved.mjs';
import { openGame } from './browser.mjs';

/**
 * Pictures in any style, in three steps. Run in the folder of the game, with a plan as in `view/art-plan.ts`:
 *
 *   node src/engine/tools/art.mjs sources art/plan.ts    draws what is painted over, and writes down what is asked for
 *   (whoever paints makes paintings/<name>.webp out of sources/<name>.png, for example src/engine/tools/art/paint.py)
 *   node src/engine/tools/art.mjs cut art/plan.ts        cuts the paintings for the game, and compares them with the plan
 *   node src/engine/tools/art.mjs cut hero yard items    only this figure, this place and the carried things
 *   node src/engine/tools/art.mjs sources yard           only what is needed to paint this one
 *
 * Without a painter, for a game that is played as it is drawn (`drawn` in the plan):
 *
 *   node src/engine/tools/art.mjs draw                   draws the figures into files of the game. Places need none
 *   node src/engine/tools/art.mjs draw hero dog          only these. Several runs can go on at the same time
 *
 * While drawing and painting:
 *
 *   node src/engine/tools/art.mjs see hero rest walk-3 rest~cross~a rest/back    one figure in these positions
 *   node src/engine/tools/art.mjs see hero,dog rest                              several beside each other, in their sizes
 *   node src/engine/tools/art.mjs see yard                                       a place with sticks of a metre in it
 *   node src/engine/tools/art.mjs see pairs                                      what is seen from afar and from near by (`pairs`)
 *   node src/engine/tools/art.mjs again film-hero-2                              puts a painting aside
 *
 *   node src/engine/tools/art.mjs faces hero ../versions     lays every version of a face on the calm head, to choose from
 *
 * The versions are `film-hero-face-glad-s4.png` and so on, in any folder. `look/tries-hero.png` has them side by side, those
 * that fit best first, and `look/best.json` the first of each. What is put aside goes into `turned-down/`, to compare. `paint.py` then paints it anew with another seed.
 *
 * `cut` writes the pictures into `out` of the plan, and pages to look at into `look/` of its folder. What it says is a
 * hint where to look, and not a verdict: the eye decides.
 */
const [step, ...rest] = process.argv.slice(2);
const file = rest.find((word) => word.endsWith('.ts')) ?? 'art/plan.ts';
const words = rest.filter((word) => word !== file);
if (!['sources', 'cut', 'draw', 'see', 'again', 'faces'].includes(step))
  throw new Error('sources, cut, draw, see, again or faces?');
if (words.length === 0 && (step === 'see' || step === 'again')) throw new Error(`${step} what?`);
if (words.length !== 2 && step === 'faces') throw new Error('Whose faces, and in which folder?');
const root = process.cwd();
const server = await createServer({ root, logLevel: 'error', server: { port: 0 } });
await server.listen();
const here = (path) => `/${relative(root, resolve(path)).replaceAll('\\', '/')}`;
const url = new URL(
  `${here(join(import.meta.dirname, 'art/index.html'))}?plan=${here(file)}`,
  server.resolvedUrls.local[0],
);
const page = await openGame(url.href);
try {
  await page.until('document.title === "ready"', 60_000);
  const { cut, out, folder } = await page.run('window.out');
  // Without anything cut before, a part of it would be a game with nearly nothing in it.
  const before =
    (step === 'draw' || step === 'see' || (step === 'cut' && words.length > 0)) && existsSync(cut)
      ? readFileSync(cut, 'utf8')
      : 'undefined';
  const jobs = join(folder, 'jobs.json');
  const asBefore = existsSync(jobs) ? readFileSync(jobs, 'utf8') : '[]';
  const told = words.length > 0 && existsSync(jobs) ? asBefore : 'undefined';
  if (step === 'again') {
    const [from, to] = [join(folder, 'paintings'), join(folder, 'turned-down')];
    const found = readdirSync(from).filter((one) => words.includes(one.replace(/\.\w+$/, '')));
    if (found.length < words.length)
      throw new Error(`Only these are painted: ${readdirSync(from).join(', ')}`);
    mkdirSync(to, { recursive: true });
    for (const one of found) {
      let n = 1;
      while (existsSync(join(to, one.replace(/(\.\w+)$/, `-${n}$1`)))) n++;
      renameSync(join(from, one), join(to, one.replace(/(\.\w+)$/, `-${n}$1`)));
      console.log(join(to, one.replace(/(\.\w+)$/, `-${n}$1`)));
    }
  }
  if (step === 'faces') {
    await page.run('window.tries = {}');
    for (const one of readdirSync(words[1])) {
      const [, name, version] = one.match(/^(film-.+-face-.+)-(s?\d+)\.(?:png|webp)$/) ?? [];
      if (!name?.startsWith(`film-${words[0]}-`)) continue;
      const type = one.endsWith('png') ? 'png' : 'webp';
      const data = `data:image/${type};base64,${readFileSync(join(words[1], one)).toString('base64')}`;
      await page.run(
        `(window.tries[${JSON.stringify(name)}] ??= {})[${JSON.stringify(version)}] = ${JSON.stringify(data)}; 0`,
      );
    }
  }
  const asked =
    step === 'see'
      ? `see(${JSON.stringify(words[0])}, ${JSON.stringify(words.slice(1))}, ${before})`
      : step === 'faces'
        ? `tried(${JSON.stringify(words[0])}, window.tries)`
        : step === 'cut'
          ? `cut(${JSON.stringify(words)}, ${before})`
          : step === 'draw'
            ? `draw(${JSON.stringify(words)}, ${before})`
            : `sources(${JSON.stringify(words)}, ${told})`;
  if (step !== 'again') await page.run(`Promise.resolve(${asked}).then((made) => { window.made = made; })`);
  // One at a time: all of them at once are too much for one answer.
  for (const name of await page.run('Object.keys(window.made)')) {
    const data = await page.run(`window.made[${JSON.stringify(name)}]`);
    if (name === 'notes') {
      const notes = JSON.parse(data);
      if (step === 'see') continue;
      if (step === 'faces') {
        console.log(notes.join('\n'));
        continue;
      }
      console.log(
        notes.length > 0 ? `Look at these:\n- ${notes.join('\n- ')}` : 'Everything is as it was asked for',
      );
      continue;
    }
    const path =
      name === 'look/see.png' && process.env.AS
        ? process.env.AS
        : name === 'cut'
          ? cut
          : name.startsWith('out/')
            ? join(out, name.slice(4))
            : join(folder, name);
    // Two runs at the same time write the same list, and what the first one has put into it would be gone.
    if (name === 'cut' && step === 'draw') {
      // Several figures are drawn at the same time, and each run only knows its own.
      const now = () => (existsSync(path) ? readFileSync(path, 'utf8') : 'undefined');
      for (;;) {
        const was = now();
        const all = await page.run(`together(${was})`);
        if (now() !== was) continue;
        mkdirSync(dirname(resolve(path)), { recursive: true });
        writeFileSync(path, all);
        break;
      }
      console.log(path);
      continue;
    }
    const was = { cut: before, 'jobs.json': told }[name];
    if (was && was !== 'undefined' && readFileSync(path, 'utf8') !== was)
      throw new Error(`Another run has written ${path} meanwhile. Run this one again, one after the other`);
    if (name === 'jobs.json') {
      const paintings = join(folder, 'paintings');
      const painted = existsSync(paintings) ? readdirSync(paintings).map((one) => `paintings/${one}`) : [];
      for (const { from, to } of movedSheets(JSON.parse(asBefore), JSON.parse(data), painted))
        console.log(`${from} has become ${to}. Give the painting that name, the highest number first`);
    }
    mkdirSync(dirname(resolve(path)), { recursive: true });
    writeFileSync(path, data.startsWith('data:') ? Buffer.from(data.split(',')[1], 'base64') : data);
    console.log(path);
  }
} catch (error) {
  console.log(page.problems.join('\n'));
  throw error;
} finally {
  await page.close();
  await server.close();
}
