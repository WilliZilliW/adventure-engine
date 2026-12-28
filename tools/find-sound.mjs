import { politely } from './politely.mjs';

/**
 * Looks for recordings in libraries whose licences let a game use them, and prints what goes into `art/sounds.ts`:
 *
 *   node src/engine/tools/find-sound.mjs "creaking door"         what there is, with its length, its maker and its licence
 *   node src/engine/tools/find-sound.mjs "creaking door" --under 5   nothing longer than five seconds
 *   node src/engine/tools/find-sound.mjs 3211 3205                whether these of BigSoundBank are really free
 *
 * BigSoundBank is searched on its pages, and its files are fetched by a person, because it asks for that. Wikimedia Commons
 * lets a tool load them. It has rules about how often one may ask, so a search can take a minute: see `politely.mjs`.
 */
const rest = process.argv.slice(2);
const under = rest.includes('--under') ? Number(rest[rest.indexOf('--under') + 1]) : Number.POSITIVE_INFINITY;
const words = rest.filter((word, i) => !word.startsWith('--') && rest[i - 1] !== '--under');
if (words.length === 0) throw new Error('What are you looking for?');

const plain = (html) =>
  String(html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
const seconds = (length) => length.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
const said = (one) => `'${one.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

if (words.every((word) => /^\d+$/.test(word))) {
  for (const id of words) {
    const page = await (await politely(`https://bigsoundbank.com/s${id}.html`)).text();
    const free = /Free and Royalty Free/i.test(plain(page));
    const title = plain(page.match(/<h1[^>]*>(.*?)<\/h1>/s)?.[1]);
    console.log(`${id} ${title}: ${free ? 'free and royalty free' : 'NOT free for a game'}`);
  }
  process.exit(0);
}

async function bigSoundBank(what) {
  const page = await (await politely(`https://bigsoundbank.com/search?q=${encodeURIComponent(what)}`)).text();
  return [
    ...page.matchAll(
      /<h2[^>]*><a href='\/[^']*-s(\d+)\.html'>(.*?)<\/a>.*?<\/button><\/div><\/div><div>(.*?)<\/div>/gs,
    ),
  ].map(([, id, title, about]) => {
    const text = plain(about);
    return {
      title: plain(title),
      about: text.replace(/ ?UCS Category.*/, ''),
      seconds: seconds(text.match(/Length: ([\d:]+)/)?.[1] ?? '0'),
      licence: 'CC0',
      page: `https://bigsoundbank.com/s${id}.html`,
      as: `bigSoundBank(${Number(id)}, ${said(plain(title))})`,
    };
  });
}

async function commons(what) {
  const ask = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrsearch: `filetype:audio ${what}`,
    gsrnamespace: '6',
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|size',
  });
  const { query } = await (await politely(`https://commons.wikimedia.org/w/api.php?${ask}`)).json();
  return Object.values(query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .flatMap(({ title, imageinfo: [info] }) => {
      const { LicenseShortName, Artist, ImageDescription } = info.extmetadata ?? {};
      const licence = plain(LicenseShortName?.value).replace(/^CC0.*/, 'CC0');
      // Somebody who says the word is not the sound of the thing.
      if (/^File:(LL-|[A-Z][a-z]-.*-)/.test(title)) return [];
      if (!/^(CC0|Public domain|CC BY \d\.\d)$/i.test(licence)) return [];
      const one = {
        page: info.descriptionurl,
        title: title.replace(/^File:|\.\w+$/g, ''),
        by: plain(Artist?.value),
        licence: licence.replace(/^Public/, 'public'),
        file: info.url.split('?')[0],
      };
      return [
        {
          ...one,
          about: plain(ImageDescription?.value).slice(0, 120),
          seconds: Math.round(info.duration ?? 0),
          as: `{ ${Object.entries(one)
            .map(([key, value]) => `${key}: ${said(value)}`)
            .join(', ')} }`,
        },
      ];
    });
}

for (const [library, search] of [
  ['BigSoundBank', bigSoundBank],
  ['Wikimedia Commons', commons],
]) {
  console.log(`\n${library}`);
  const found = await search(words.join(' ')).catch((error) => {
    console.log(`  ${error.message}`);
    return [];
  });
  const short = found.filter((one) => one.seconds <= under);
  if (short.length === 0) console.log('  nothing');
  for (const one of short)
    console.log(
      `  ${one.title}, ${one.seconds} s, ${one.licence}. ${one.about}\n    ${one.page}\n    is: ${one.as},`,
    );
}
