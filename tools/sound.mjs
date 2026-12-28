import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { createServer } from 'vite';
import { politely } from './politely.mjs';

/**
 * Makes every sound and every tune of a game out of recordings, and calculates a draft of those that nobody has fetched yet.
 * Run in the folder of the game, with a plan as in `core/sound-plan.ts`:
 *
 *   node src/engine/tools/sound.mjs                    what is new or has changed in art/sounds.ts
 *   node src/engine/tools/sound.mjs --again            all of them
 *   node src/engine/tools/sound.mjs knock morning      only these
 *   node src/engine/tools/sound.mjs other/plan.ts      another plan
 *
 *   node src/engine/tools/sound.mjs --moments grass    where something is heard in this recording, for `cuts`
 *
 * With `--alone` the page has the sounds in itself, so that it can be sent to somebody as one file.
 *
 * The recordings are in the folder `recordings` beside the plan. What a library lets tools load is loaded there, and what a
 * person has to fetch stands on the page with its address. `recordings/SOURCES.md` tells where everything is from.
 *
 * Needs ffmpeg. Beside the plan it writes a page on which one can hear all of them and write what is wrong with each:
 * no tool can tell whether a sound is good, only somebody who listens.
 */
const rest = process.argv.slice(2);
const file = rest.find((word) => word.endsWith('.ts')) ?? 'art/sounds.ts';
const run = promisify(execFile);
const again = rest.includes('--again');
const alone = rest.includes('--alone');
const only = rest.filter((word) => !word.startsWith('--') && word !== file);
const engine = resolve(import.meta.dirname, '..');

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
const load = (path) => server.ssrLoadModule(path);
const { plan } = await load(resolve(file));
const { soundJobs, madeOf, madeBar, recordingsIn } = await load(join(engine, 'core/sound-plan.ts'));
const { fileOf, licenceProblem, mayFetch, momentsIn, sourcesIn, trimmed } = await load(
  join(engine, 'core/recordings.ts'),
);
const { peakOf } = await load(join(engine, 'core/synth.ts'));
const kept = join(dirname(file), 'recordings');
const fetched = () => (existsSync(kept) ? readdirSync(kept) : []);

/** A recording as it came, as numbers. */
async function decoded(recording) {
  const { stdout } = await run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      join(kept, fileOf(recording, fetched())),
      '-ac',
      '2',
      '-ar',
      '48000',
      '-f',
      'f32le',
      '-',
    ],
    { encoding: 'buffer', maxBuffer: 2 ** 30 },
  );
  const all = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
  return [0, 1].map((side) => Float64Array.from({ length: all.length / 2 }, (_, i) => all[i * 2 + side]));
}

/** Makes one of them, in a program of its own when there are many. */
async function make(job) {
  const { chance, levelled, loudnessOf, wavOf } = await load(join(engine, 'core/synth.ts'));
  const { ready } = await load(join(engine, 'core/sounds.ts'));
  const { played } = await load(join(engine, 'core/tune.ts'));
  const by = chance(job.seed);
  const raw = job.from
    ? trimmed(await decoded(job.from), job.trim, job.which)
    : job.tune
      ? played(job.tune)
      : typeof job.sound.is === 'function'
        ? job.sound.is(by, job.sound)
        : ready(job.sound.is, by, job.sound);
  if (raw.some((side) => side.some((x) => !Number.isFinite(x)))) throw new Error(`${job.name} is no sound`);
  const heard = levelled(raw, job.lufs);
  const wav = join(tmpdir(), `sound-${process.pid}-${job.name}.wav`);
  writeFileSync(wav, wavOf(heard));
  const files = [];
  for (const [ending, ...how] of [
    ['ogg', '-c:a', 'libopus', '-b:a', job.bus === 'music' ? '96k' : '72k'],
    ['m4a', '-c:a', 'aac', '-b:a', job.bus === 'music' ? '128k' : '96k'],
  ]) {
    await run('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      wav,
      '-map_metadata',
      '-1',
      ...how,
      join(plan.out, `${job.name}.${ending}`),
    ]);
    files.push(`${job.name}.${ending}`);
  }
  rmSync(wav);
  return {
    files,
    bus: job.bus,
    words: job.words,
    from: job.from,
    bar: madeBar(job),
    seconds: Math.round((heard[0].length / 48_000) * 10) / 10,
    of: madeOf(job),
    lufs: Math.round(loudnessOf(heard) * 10) / 10,
    peak: Math.round(peakOf(heard) * 10) / 10,
  };
}

const jobsNow = () => soundJobs(plan, (one) => fileOf(one, fetched()) !== undefined);
if (process.env.ONE_SOUND) {
  const made = await make(jobsNow().find(({ name }) => name === process.env.ONE_SOUND));
  process.stdout.write(JSON.stringify(made));
  await server.close();
  process.exit(0);
}

const recordings = recordingsIn(plan);
const refused = recordings.flatMap(([name, one]) => {
  const why = licenceProblem(one);
  return why ? [`${name}: ${why}`] : [];
});
if (refused.length > 0) throw new Error(`These recordings can not go into a game:\n${refused.join('\n')}`);
for (const [name, one] of recordings) {
  if (fileOf(one, fetched()) || !mayFetch(one.file)) continue;
  mkdirSync(kept, { recursive: true });
  const answer = await politely(one.file);
  const to = decodeURIComponent(new URL(one.file).pathname.split('/').at(-1));
  writeFileSync(join(kept, to), Buffer.from(await answer.arrayBuffer()));
  console.log(`${name}: loaded ${to}`);
}
if (rest.includes('--moments')) {
  for (const [name, one] of recordings.filter(([name]) => only.length === 0 || only.includes(name))) {
    if (!fileOf(one, fetched())) continue;
    const whole = await decoded(one);
    const found = momentsIn(whole);
    console.log(
      `${name}, ${(whole[0].length / 48_000).toFixed(1)} s:\n${found.map(([a, b]) => `  [${Math.max(0, a - 0.01).toFixed(2)}, ${(b + 0.05).toFixed(2)}],  peak ${peakOf(whole.map((side) => side.slice(a * 48_000, b * 48_000))).toFixed(0)} dB`).join('\n')}`,
    );
  }
  await server.close();
  process.exit(0);
}
const wanted = recordings.filter(([, one]) => !fileOf(one, fetched()));

const { tuneProblems } = await load(join(engine, 'core/tune.ts'));
const wrong = Object.entries(plan.music ?? {}).flatMap(([name, one]) => {
  const tune = 'is' in one ? one.draft : one;
  return tune ? tuneProblems(tune).map((what) => `${name}: ${what}`) : [];
});
if (wrong.length > 0) throw new Error(`These tunes can not be played:\n${wrong.join('\n')}`);
await run('ffmpeg', ['-version']).catch(() => {
  throw new Error('ffmpeg is missing. It turns the sounds into files that browsers can play');
});

const jobs = jobsNow();
mkdirSync(plan.out, { recursive: true });
const before = existsSync(plan.made) ? JSON.parse(readFileSync(plan.made, 'utf8')) : {};
const there = (name) => before[name]?.files.every((one) => existsSync(join(plan.out, one)));
const todo = jobs.filter((job) =>
  only.length > 0
    ? only.includes(job.name)
    : again || !there(job.name) || before[job.name].of !== madeOf(job),
);
const made = {};
const waiting = [...todo];
await Promise.all(
  Array.from({ length: Math.min(availableParallelism(), todo.length) }, async () => {
    for (let job = waiting.shift(); job; job = waiting.shift()) {
      const { stdout } = await run(process.execPath, [import.meta.filename, file], {
        env: { ...process.env, ONE_SOUND: job.name },
        maxBuffer: 1e7,
      });
      const { lufs, peak, ...one } = JSON.parse(stdout);
      made[job.name] = one;
      const short =
        lufs < job.lufs - 1 ? `  softer than ${job.lufs}, because its peaks can not be higher` : '';
      console.log(
        `${job.name.padEnd(18)} ${String(one.seconds).padStart(5)} s  ${lufs} LUFS  peak ${peak} dB${short}`,
      );
    }
  }),
);
const all = Object.fromEntries(
  jobs.flatMap(({ name }) => ((made[name] ?? before[name]) ? [[name, made[name] ?? before[name]]] : [])),
);
mkdirSync(dirname(plan.made), { recursive: true });
writeFileSync(plan.made, `${JSON.stringify(all, null, 2)}\n`);
for (const name of Object.keys(before).filter((name) => !(name in all)))
  for (const one of before[name].files) rmSync(join(plan.out, one), { force: true });

const size = (kind) =>
  Object.values(all)
    .flatMap(({ files }) => files.filter((one) => one.endsWith(kind)))
    .reduce((sum, one) => sum + statSync(join(plan.out, one)).size, 0) / 1024;
console.log(
  `${todo.length} of ${jobs.length} made. A player loads ${Math.round(size('.ogg'))} kB, on older iPhones ${Math.round(size('.m4a'))} kB`,
);

const sources = sourcesIn(all);
if (sources.length > 0)
  writeFileSync(
    join(kept, 'SOURCES.md'),
    `# Where the recordings are from\n\nWritten by \`tools/sound.mjs\`. Each of them has been cut and made louder or softer.\n\n| What | By | Licence | Heard in the game as |\n|---|---|---|---|\n${sources
      .map(
        ({ page: at, title, by, licence }) =>
          `| [${title}](${at}) | ${by} | ${licence} | ${Object.entries(all)
            .filter(([, { from }]) => from?.page === at)
            .map(([name]) => name)
            .join(', ')} |`,
      )
      .join('\n')}\n`,
  );
const drafts = jobs.filter(({ from }) => !from).map(({ name }) => name);
if (drafts.length > 0) console.log(`Only calculated, as a draft: ${drafts.join(', ')}`);
if (wanted.length > 0)
  console.log(
    `Somebody has to fetch these into ${kept}:\n${wanted.map(([name, { page: at, title }]) => `- ${name}: ${title}, ${at}`).join('\n')}`,
  );

const page = resolve(plan.page ?? join(dirname(file), 'sounds.html'));
const folder = relative(dirname(page), resolve(plan.out)).replaceAll('\\', '/');
const heard = ({ files }) =>
  alone
    ? files
        .filter((one) => one.endsWith('.m4a'))
        .map((one) => `data:audio/mp4;base64,${readFileSync(join(plan.out, one)).toString('base64')}`)
    : files.map((one) => `${folder}/${one}`);
const safe = (text) => String(text ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
writeFileSync(
  page,
  `<!doctype html><html lang="en"><meta charset="utf-8"><title>Sounds</title>
<meta name="viewport" content="width=device-width">
<style>body{font:16px/1.5 system-ui;margin:2rem auto;max-width:62rem;padding:0 1rem;background:#fbfaf7;color:#222}
td,th{padding:.4rem .8rem .4rem 0;text-align:left;vertical-align:middle}input{width:16rem;font:inherit}audio{height:2.2rem}button{font:inherit;padding:.4rem 1rem}</style>
<h1>Sounds</h1><p>Listen, and write beside a sound what is wrong with it. The button copies what you have written.</p>
${
  wanted.length > 0
    ? `<h2>Still to be fetched</h2><p>These libraries ask tools not to load their files. Open each page, download the sound, and put it into <code>${safe(kept)}</code>.</p><ul>${wanted
        .map(
          ([name, { page: at, title }]) =>
            `<li><b>${safe(name)}</b>: <a href="${safe(at)}">${safe(title)}</a></li>`,
        )
        .join('')}</ul>`
    : ''
}
<table><tr><th>Name<th>What it is<th>Listen<th>What is wrong</tr>
${Object.entries(all)
  .map(
    ([name, one]) =>
      `<tr><td><b>${safe(name)}</b><td>${safe(one.words)} <small>${one.seconds} s, ${one.from ? `<a href="${safe(one.from.page)}">${safe(one.from.title)}</a>` : 'calculated'}</small><td><audio controls preload="none"${one.bus === 'effects' ? '' : ' loop'}>${heard(
        one,
      )
        .map((url) => `<source src="${safe(url)}">`)
        .join(
          '',
        )}</audio><td><input data-name="${safe(name)}" aria-label="What is wrong with ${safe(name)}"></tr>`,
  )
  .join('\n')}
</table><p><button>Copy what I wrote</button> <output></output></p>
<script>document.querySelector('button').onclick=async()=>{const all=[...document.querySelectorAll('input')].filter(i=>i.value.trim()).map(i=>i.dataset.name+': '+i.value.trim()).join('\\n');await navigator.clipboard.writeText(all);document.querySelector('output').textContent=all?'Copied':'Nothing is written yet'}</script></html>
`,
);
console.log(`Listen to them: ${relative(process.cwd(), page)}`);
await server.close();
process.exit(0);
