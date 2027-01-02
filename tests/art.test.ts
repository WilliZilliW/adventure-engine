import { describe, expect, it } from 'vitest';
import { BEASTS, beast } from '../core/animals';
import { bothWays, undrawn } from '../core/body';
import { apartFrom, fromLab, relit, toLab } from '../core/colour';
import { facesOf, filmed, halvingsOf, headIn, headOf, poseOf, shotNamed, shotsOf } from '../core/film';
import { person } from '../core/person';
import {
  canShow,
  layOut,
  type Move,
  missingIn,
  mouthsOf,
  type Puppet,
  poseAt,
  together,
} from '../core/puppet';
import { largestScale, layOutSheets, spread } from '../core/sheet';
import { type Bounds, partWith, roundAll, shareOut } from '../tools/art/enlarged';
import { freed } from '../tools/art/freed';
import { merged, mergedJobs, namesIn } from '../tools/art/merged';
// @ts-expect-error -- a tool of Node, without types
import { movedSheets } from '../tools/art-moved.mjs';
import {
  type ArtPlan,
  acrossOf,
  type Detail,
  type Job,
  jobsOf,
  metreAt,
  wordsTooLong,
  wordsToThinkOf,
} from '../view/art-plan';
import type { Cut } from '../view/painted';

describe('colours', () => {
  it('come back as they were', () => {
    const some: [number, number, number][] = [
      [0, 0, 0],
      [255, 255, 255],
      [200, 30, 90],
      [12, 140, 77],
    ];
    for (const rgb of some) expect(fromLab(toLab(...rgb))).toEqual(rgb);
  });

  it('are as far apart as they look', () => {
    // Known values of the colours of a screen.
    expect(toLab(255, 0, 0).map(Math.round)).toEqual([53, 80, 67]);
    const red = toLab(200, 40, 40);
    expect(apartFrom(red, toLab(204, 42, 40))).toBeLessThan(3);
    expect(apartFrom(red, toLab(40, 60, 200))).toBeGreaterThan(80);
  });
});

describe('a sheet', () => {
  const pieces = [
    { w: 30, h: 20 },
    { w: 50, h: 60 },
    { w: 40, h: 10 },
    { w: 60, h: 50 },
  ];
  const size = { w: 160, h: 140, gap: 10 };

  it('holds every piece with paper round it', () => {
    const lying = layOutSheets(pieces, size);
    lying.forEach(({ sheet, at: [x, y] }, i) => {
      const { w, h } = pieces[i] as { w: number; h: number };
      expect(x >= 10 && y >= 10 && x + w <= 150 && y + h <= 130, `${i} is outside`).toBe(true);
      lying.slice(i + 1).forEach((other, n) => {
        const { w: ow, h: oh } = pieces[i + 1 + n] as { w: number; h: number };
        const [ox, oy] = other.at;
        const apart = x + w + 10 <= ox || ox + ow + 10 <= x || y + h + 10 <= oy || oy + oh + 10 <= y;
        expect(sheet !== other.sheet || apart, `${i} and ${i + 1 + n}`).toBe(true);
      });
    });
  });

  it('keeps the order if that is wanted', () => {
    const lying = layOutSheets(pieces, { ...size, inOrder: true });
    const order = lying.map(({ sheet, at: [x, y] }) => sheet * 1e6 + y * 1e3 + x);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('leaves no large empty corner', () => {
    const lying = spread(layOutSheets(pieces, { ...size, w: 400 }), pieces, { ...size, w: 400 });
    const rights = lying.map(({ at: [x] }, i) => x + (pieces[i]?.w ?? 0));
    expect(400 - Math.max(...rights)).toBeLessThan(60);
    expect(Math.min(...lying.map(({ at: [x] }) => x))).toBeLessThan(60);
    // Still in the same order, and still apart.
    const order = [1, 3, 0, 2].map((i) => lying[i]?.at[0] ?? 0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('is filled as well as it goes', () => {
    const scale = largestScale(pieces, size, 1, 3);
    expect(layOutSheets(pieces, size, scale).every(({ sheet }) => sheet === 0)).toBe(true);
    expect(() => layOutSheets(pieces, size, 3)).toThrow(/does not fit/);
  });
});

/** An arm that waves, and a head with a face. */
const doll: Puppet<string> = {
  parts: [
    { id: 'arm', at: [0, -50], drawings: { plain: { source: 'arm', joint: [0, 0] } } },
    { id: 'head', at: [0, -80], drawings: { plain: { source: 'head', joint: [0, 0] } } },
    {
      id: 'eyes',
      parent: 'head',
      at: [0, -15],
      drawings: Object.fromEntries(['open', 'shut'].map((n) => [n, { source: n, joint: [0, 0] }])),
    },
    {
      id: 'mouth',
      parent: 'head',
      at: [0, -10],
      drawings: Object.fromEntries(['shut', 'a', 'o', 'down'].map((n) => [n, { source: n, joint: [0, 0] }])),
    },
  ],
  tall: 100,
  stride: 80,
  moves: {
    rest: { ms: 1000, loop: true, frames: [[0, {}]] },
    walk: {
      ms: 800,
      loop: true,
      flows: true,
      frames: [
        [0, {}],
        [1, { arm: { turn: 80 }, head: { turn: 12, y: 4 } }],
      ],
    },
    waves: {
      ms: 600,
      at: 0.5,
      frames: [
        [0, {}],
        [0.5, { arm: { turn: -90 } }],
        [1, {}],
      ],
    },
    sits: {
      ms: 400,
      stays: true,
      frames: [
        [0, {}],
        [1, { arm: { turn: 10 } }],
      ],
    },
  },
  moods: { cross: { mouth: { shows: 'down' }, head: { turn: 5 }, arm: { turn: 3 } } },
  talk: { part: 'mouth', shows: ['a', 'o', 'shut'] },
  blink: { eyes: { shows: 'shut' } },
};

describe('a figure that is drawn frame by frame', () => {
  const of = { moves: { walk: 4, waves: 1, sits: 1 }, moods: ['cross'], mouths: ['a', 'o'] };
  const shots = shotsOf(doll, of);
  const faces = facesOf(doll, of);
  const joint: [number, number] = [0, 0];
  const film = filmed(
    doll,
    shots,
    (shot) => {
      const head = headIn(doll, shot) as { at: [number, number]; turn: number };
      return { source: shot.name, joint, holds: { head } };
    },
    Object.fromEntries(faces.map(({ name }) => [name, { source: name, joint }])),
  );
  const [walk, rest] = [film.moves.walk, film.moves.rest] as [
    Puppet['moves'][string],
    Puppet['moves'][string],
  ];
  const laid = (...poses: Parameters<typeof together>) =>
    Object.fromEntries(layOut(film, together(...poses)).map((one) => [one.id, one]));
  const face = (...poses: Parameters<typeof together>) => laid(...poses).head?.shows;

  it('has a drawing for every position, and a head for every mood, mouth and shut eye', () => {
    expect(shots.map(({ name }) => name)).toEqual([
      'rest',
      'walk-1',
      'walk-2',
      'walk-3',
      'walk-4',
      'waves',
      'sits',
    ]);
    expect(faces.map(({ name }) => name)).toEqual([
      'rest',
      'rest~a',
      'rest~o',
      'rest~blink',
      'rest~cross',
      'rest~cross~a',
      'rest~cross~o',
      'rest~cross~blink',
    ]);
    // A gesture is drawn where the hand is there, and whoever sits down has sat down.
    expect(shots.filter(({ name }) => ['waves', 'sits'].includes(name)).map(({ at }) => at)).toEqual([
      0.5, 1,
    ]);
    expect(missingIn(film)).toEqual([]);
  });

  it('is drawn in the position of the one with joints', () => {
    expect(poseOf(doll, shots.find(({ name }) => name === 'waves') as never).pose.arm?.turn).toBe(-90);
  });

  it('has its heads painted upright, with nothing below the neck', () => {
    const head = headOf(doll);
    expect(head.parts.map(({ id }) => id)).toEqual(['head', 'eyes', 'mouth']);
    const { seen, pose } = poseOf(head, faces.find(({ name }) => name === 'rest~cross~o') as never);
    expect(
      Object.fromEntries(layOut(seen, pose).map(({ id, shows, x, y, turn }) => [id, [shows, x, y, turn]])),
    ).toEqual({
      head: ['plain', 0, 0, 0],
      eyes: ['open', 0, -15, 0],
      mouth: ['o', 0, -10, 0],
    });
    const shut = poseOf(head, faces.find(({ name }) => name === 'rest~cross~blink') as never);
    expect(shut.pose.eyes?.shows).toBe('shut');
  });

  it('walks in as many steps as there are drawings', () => {
    expect([0, 199, 201, 450, 799, 801].map((ms) => laid(poseAt(walk, ms)).body?.shows)).toEqual([
      'walk-1',
      'walk-1',
      'walk-2',
      'walk-3',
      'walk-4',
      'walk-1',
    ]);
    expect([film.stride, walk.ms]).toEqual([80, 800]);
  });

  it('carries its head along, in steps as well', () => {
    const at = (ms: number, ...more: Parameters<typeof together>) => {
      const { x, y, turn } = laid(poseAt(walk, ms), ...more).head as { x: number; y: number; turn: number };
      return [x, y, turn];
    };
    expect([0, 199, 201, 450].map((ms) => at(ms))).toEqual([
      [0, -80, 0],
      [0, -80, 0],
      [0, -79, 3],
      [0, -78, 6],
    ]);
    // A mood holds the head in its own way, whatever the body does.
    expect(at(450, film.moods?.cross)).toEqual([0, -78, 11]);
    expect(film.parts.map(({ id }) => id)).toEqual(['head', 'body']);
  });

  it('speaks and blinks in its mood, also while it walks', () => {
    const talks = mouthsOf(film.talk as NonNullable<Puppet['talk']>);
    for (const body of [poseAt(rest, 0), poseAt(walk, 300)]) {
      expect(talks.map((mouth) => face(body, film.moods?.cross, mouth))).toEqual([
        'rest~cross~a',
        'rest~cross~o',
        'rest~cross',
      ]);
      expect(face(body, talks[0])).toBe('rest~a');
      expect([face(body, film.blink), face(body, film.moods?.cross, film.blink)]).toEqual([
        'rest~blink',
        'rest~cross~blink',
      ]);
      // Nobody has drawn somebody who speaks with shut eyes.
      expect(face(body, film.moods?.cross, talks[0], film.blink)).toBe('rest~cross~a');
    }
  });

  it('can be an animal that speaks with its jaw', () => {
    const cat = undrawn(beast(BEASTS.cat));
    const heads = facesOf(cat, { moods: ['cross'], mouths: ['a', 'e'] });
    const turnOf = (name: string) => {
      const { seen, pose } = poseOf(headOf(cat), heads.find((shot) => shot.name === name) as never);
      return layOut(seen, pose).find(({ id }) => id === 'jaw')?.turn ?? 0;
    };
    expect(turnOf('rest~a') - turnOf('rest')).toBe(20);
    expect(turnOf('rest~cross~e') - turnOf('rest~cross')).toBe(10);
    const painted = filmed(
      cat,
      shotsOf(cat, {}),
      ({ name }) => ({ source: name, joint, holds: { head: { at: [40, -60] } } }),
      Object.fromEntries(heads.map(({ name }) => [name, { source: name, joint }])),
    );
    // Wide open, a little, and shut in between.
    expect(painted.talk).toEqual({ part: 'head', adds: ['a', 'e', 'a', 'e', 'e', ''] });
    expect(missingIn(painted)).toEqual([]);
  });

  it('is whole in every position as long as nobody has painted its faces', () => {
    const plain = filmed(doll, shots, ({ name }) => ({ source: name, joint }));
    expect(plain.parts.map(({ id }) => id)).toEqual(['body']);
    expect([plain.moods, plain.talk, plain.blink]).toEqual([undefined, undefined, undefined]);
    expect(missingIn(plain)).toEqual([]);
  });

  it('is seen from the front too when it does what nobody has drawn from there', () => {
    const ann = undrawn(person());
    const film = filmed(
      ann,
      shotsOf(ann, { moves: { points: 1, walk: 2 }, sides: { front: 0, back: 2 } }),
      ({ name }) => ({ source: name, joint }),
    );
    const [front, back] = [film.sides?.front, film.sides?.back] as [Puppet<string>, Puppet<string>];
    const { points, walk } = film.moves as Record<string, Move>;
    if (!points || !walk) throw new Error('Nobody points and walks');
    expect(layOut(film, poseAt(points, points.ms / 2))[0]?.shows).toBe('points');
    expect(layOut(front, poseAt(points, points.ms / 2))[0]?.shows).toBe('rest');
    // Whoever has no steps from there walks as they are seen from the side.
    expect([film, front, back].map((one) => canShow(one, walk))).toEqual([true, false, true]);
  });

  describe('and looks the other way', () => {
    const both = undrawn(bothWays(person()));
    const asked = { moves: { points: 1 }, moods: ['cross'], mouths: ['a'], sides: { front: 0 } };
    const all = shotsOf(both, asked);
    const headsOf = (side?: 'other') =>
      Object.fromEntries(
        facesOf(both, asked, side).map(({ name }) => [name, { source: `${name}/${side}`, joint }]),
      );
    const make = (shots: typeof all, others = headsOf('other')) =>
      filmed(
        both,
        shots,
        (shot) => ({
          source: `${shot.name}/${shot.side}`,
          joint,
          // From the front the head is drawn on the body.
          ...(shot.side !== 'front' && {
            holds: { head: headIn(both, shot) as { at: [number, number]; turn: number } },
          }),
        }),
        headsOf(),
        others,
      );

    it('is painted there in every position and with every face', () => {
      expect(all.map(({ name, side }) => `${name}/${side}`)).toEqual([
        'rest/undefined',
        'points/undefined',
        'rest/front',
        'rest/other',
        'points/other',
      ]);
      expect(facesOf(both, asked, 'other').every(({ side }) => side === 'other')).toBe(true);
      const film = make(all);
      expect(missingIn(film)).toEqual([]);
      const { other } = film.sides ?? {};
      expect(other?.parts.map(({ id, drawings }) => [id, Object.values(drawings)[0]?.source])).toEqual([
        ['head', 'rest/other'],
        ['body', 'rest/other'],
      ]);
      expect([other?.faces, other?.stride]).toEqual(['left', film.stride]);
      expect(Object.keys(other?.moods ?? {})).toEqual(['cross']);
      // The head goes where the neck is on that side.
      const points = poseOf(both, { name: 'points', move: 'points', at: 0.5, side: 'other' });
      expect(points.seen.faces).toBe('left');
      expect(headIn(both, all.at(-1) as never)?.at[0]).toBeLessThan(0);
    });

    it('is turned over until every position is painted, and is calm there until the faces are', () => {
      const half = make(all.filter(({ name, side }) => !(name === 'points' && side === 'other')));
      expect(Object.keys(half.sides ?? {})).toEqual(['front']);
      const { rest } = headsOf('other');
      const calm = make(all, rest && { rest });
      expect([calm.sides?.other?.moods, calm.sides?.other?.talk]).toEqual([undefined, undefined]);
      expect(missingIn(calm)).toEqual(['other: no mood cross']);
    });

    it('opens a jaw to the other side too', () => {
      const cat = undrawn(bothWays(beast(BEASTS.cat)));
      const [open, still] = ['rest~a', 'rest'].map((name) => {
        const shot = facesOf(cat, { mouths: ['a'] }, 'other').find((one) => one.name === name) as never;
        const { seen, pose } = poseOf(cat, shot);
        return layOut(seen, pose).find(({ id }) => id === 'jaw')?.turn ?? 0;
      }) as [number, number];
      expect(open - still).toBe(-20);
    });
  });

  it('is not begun with what nobody has', () => {
    expect(() => facesOf(doll, { moods: ['merry'] })).toThrow('No mood merry');
    expect(() => shotsOf(doll, { moves: { flies: 3 } })).toThrow('No move flies');
    const ghost = { ...doll, parts: doll.parts.filter(({ id }) => id === 'arm') };
    expect(() => facesOf(ghost, { mouths: ['a'] })).toThrow(/name `head`/);
    expect(facesOf(ghost, {})).toEqual([]);
    expect(() => facesOf(doll, { moods: ['cross'], mouths: ['cross'] })).toThrow(
      'Two faces with the name cross',
    );
  });
});

describe('what is asked of whoever paints', () => {
  it('has the same words about the style in every picture', () => {
    const faces = facesOf(doll, { moods: ['cross'], mouths: ['o'] });
    const ask = (feelings?: Record<string, string>) =>
      jobsOf(
        {
          folder: 'art/ink',
          out: 'out',
          cut: 'cut.json',
          style: 'an ink drawing',
          places: { hall: { words: 'A hall.', draw: [] } },
          sheets: { all: { who: ['ann'], words: 'Ann in parts.', like: ['paintings/place-hall.webp'] } },
          films: { ann: { words: 'Ann.' } },
          feelings,
        },
        {
          sheets: { all: ['all-1', 'all-2'] },
          films: { ann: ['ann-1'] },
          heads: { ann: faces.map((face) => ({ name: face.name.replace('rest', 'ann-face'), face })) },
        },
      );
    const jobs = ask();
    const wordsOf = (name: string) =>
      jobs.find(({ out }) => out === `paintings/film-ann-face${name}.webp`)?.prompt;
    expect(jobs.at(-1)).toMatchObject({ images: ['sources/film-ann-face.png'], w: 512, h: 512 });
    // The calm face is there already.
    expect(wordsOf('')).toBeUndefined();
    expect(wordsOf('~o')).toMatch(
      /^Change only the expression.*calm.*speaks.*small and round.*very same one.*just as old\. The eyes.*nothing below them/,
    );
    // What is told about all of her would bring the shoes into the picture.
    expect(wordsOf('~o')).not.toContain('Ann.');
    expect(wordsOf('~cross')).toMatch(/angry.*mouth is shut/);
    // A game tells how its own feelings look.
    expect(ask({ cross: 'cold as ice' }).find(({ out }) => /cross\.webp$/.test(out))?.prompt).toMatch(
      /Now it is cold as ice\./,
    );
    expect(wordsOf('~cross~blink')).toMatch(/angry.*Both eyes are shut/);
    // A mouth is laid on the calm head, so whoever opens it must not turn the head on the way. From the front there is no farther eye.
    expect(wordsOf('~o')).toContain('turned the same way and exactly as far as in the picture');
    // A face keeps the style of the head that it is painted from.
    expect(jobs.every(({ out, prompt }) => / an ink drawing[.,]/.test(prompt) !== /-face/.test(out))).toBe(
      true,
    );
    expect(jobs.map(({ out, images }) => [out, images.length])).toEqual([
      ['paintings/place-hall.webp', 1],
      ['paintings/sheet-all-1.webp', 2],
      ['paintings/sheet-all-2.webp', 2],
      ['paintings/film-ann-look.webp', 1],
      ['paintings/film-ann-1.webp', 1],
      ...['~o', '~blink', '~cross', '~cross~o', '~cross~blink'].map((name) => [
        `paintings/film-ann-face${name}.webp`,
        1,
      ]),
    ]);
  });

  it('names every detail that has to stay the same, in every picture of the whole figure', () => {
    const ask = (details?: string[]) =>
      jobsOf(
        {
          folder: 'art/ink',
          out: 'out',
          cut: 'cut.json',
          style: 'an ink drawing',
          films: { ann: { words: 'Ann.', ...(details && { details }) } },
        },
        { films: { ann: ['ann-1', 'ann-2'] } },
      ).map(({ prompt }) => prompt);
    const all = ask(['three brass buttons', 'plain wool on the chest']);
    expect(all).toHaveLength(3);
    for (const one of all) expect(one).toMatch(/details.*: three brass buttons; plain wool on the chest\./);
    // Whoever has nothing to say about them says nothing.
    for (const one of ask()) expect(one).not.toMatch(/details/);
  });

  it('asks for the drawings of the positions to be painted over, and leaves the painter what is free', () => {
    const ask = (film: object) =>
      jobsOf(
        {
          folder: 'a',
          out: 'o',
          cut: 'c',
          style: 'an ink drawing',
          films: { ann: { words: 'Ann.', ...film } },
        },
        { films: { ann: ['ann-1'] } },
      ).at(-1)?.prompt ?? '';
    for (const film of [{}, { bare: true }, { made: 'dented tin plates with rivets' }]) {
      expect(ask(film)).toMatch(
        /The first one is finished and stays exactly as it is\..*Paint each of them, also the last one.*stays exactly where it is drawn, at the same angle and of the same length\. What is hidden in a drawing stays hidden\./,
      );
      // Words for what is free forbid it, and words for the movement bring another one.
      expect(ask(film)).not.toMatch(/\b(plain|smooth|only|walk\w*|step\w*)\b/);
    }
    expect(ask({})).toContain('Every arm, leg, hand and shoe and every pocket');
    expect(ask({ bare: true })).not.toMatch(/pocket|collar|shoe/);
  });

  it('does not count the eyes of an animal', () => {
    const rest = { name: 'rest', move: 'rest', at: 0 };
    const ask = (film: object, looks: object[]) =>
      jobsOf(
        {
          folder: 'a',
          out: 'o',
          cut: 'c',
          style: 'an ink drawing',
          films: { ann: { words: 'Ann.', each: 2, ...film } },
        },
        {
          looks: { ann: looks as (typeof rest)[] },
          films: { ann: ['ann-1'] },
          seen: { 'ann-1': 'side' },
        },
      ).map(({ prompt }) => prompt);
    const both = [rest, { ...rest, side: 'other' }];
    for (const one of ask({}, both)) expect(one).toContain('both eyes');
    const [look = '', page = ''] = ask({ bare: true }, both);
    expect(look).toContain(
      'seen two times: whole from the head to the feet, turned to the right and partly towards us, then turned to the left in the same way.',
    );
    expect(page).toContain('Each is seen turned to the right and partly towards us.');
    expect(look + page).not.toMatch(/eye|nose|shoulder/);
    // Whoever is as white as paper stands on the green of the drawing.
    for (const one of ask({ bare: true, pale: true }, both)) expect(one).toContain('sage green');
    expect(look + page).toContain('one flat even colour');
    // Also whoever is painted to one side only is told where it looks.
    expect(ask({ bare: true }, [rest])[0]).toContain('turned to the right and partly towards us');
  });

  it('tells on a sheet of one side only what is seen from there', () => {
    const pocket: Detail = { words: 'one pocket over the right hip', seen: ['side', 'front', 'other'] };
    const film = {
      words: 'Ann.',
      details: [pocket, 'brown shoes'],
      face: ['freckles', 'brown eyes'],
      each: 2,
    };
    const rest = { name: 'rest', move: 'rest', at: 0 };
    const all = [rest, ...(['front', 'other', 'back'] as const).map((side) => ({ ...rest, side }))];
    const [look, side, back, other] = jobsOf(
      { folder: 'a', out: 'o', cut: 'c', style: 'an ink drawing', films: { ann: film } },
      {
        looks: { ann: all },
        films: { ann: ['ann-1', 'ann-2'] },
        others: { ann: ['ann-other-1'] },
        seen: { 'ann-1': 'side', 'ann-2': 'back', 'ann-other-1': 'other' },
      },
    ).map(({ prompt }) => prompt);
    expect(look).toContain('one pocket over the right hip, on the front of the body; brown shoes.');
    expect(side).toMatch(
      /turned towards the right.*freckles; brown eyes; one pocket over the right hip; brown shoes\./,
    );
    expect(other).toMatch(/turned towards the left.*one pocket over the right hip;/);
    // Whoever hears of a pocket sews it on the back, and whoever hears of eyes paints them there.
    expect(back).toMatch(/Each is seen from behind\./);
    expect(back).not.toMatch(/pocket|eyes|freckles|button/);
    for (const one of [side, back, other])
      expect(one).toMatch(/^The same figure stands in a row .* The one on the left is painted already/);
  });

  it('halves a drawing that is much larger than it is seen, but never so far that it gets soft', () => {
    expect([1, 2.7, 2.9, 5.5, 5.7, 12].map((drawn) => halvingsOf(drawn, 1))).toEqual([0, 0, 1, 1, 2, 3]);
    // Seen larger than it was drawn, or not at all.
    expect([halvingsOf(1, 3), halvingsOf(4, 0)]).toEqual([0, 0]);
  });

  it('calls many equal animals on one page a flock, and not a painting with drawings beside it', () => {
    const film = { words: 'It is a hen.', bare: true, each: 3, flock: 'a flock of equal hens' };
    const [, page] = jobsOf(
      { folder: 'a', out: 'o', cut: 'c', style: 'an ink drawing', films: { hen: film } },
      {
        looks: { hen: [{ name: 'rest', move: 'rest', at: 0 }] },
        films: { hen: ['hen-1'] },
        seen: { 'hen-1': 'side' },
      },
    ).map(({ prompt }) => prompt);
    expect(page).toMatch(/^A flock of equal hens stands in a row, every one of them complete/);
    expect(page).toMatch(/just like the first one: an ink drawing/);
    expect(page).not.toMatch(/finished painting|simple drawings/);
  });

  it('tells from which side a detail is seen, and leaves it out where that side is not', () => {
    const ask = (sides: ('front' | 'back' | undefined)[], details: Detail[]) =>
      jobsOf(
        {
          folder: 'a',
          out: 'o',
          cut: 'c',
          style: 'an ink drawing',
          films: { ann: { words: 'Ann.', details } },
        },
        {
          looks: { ann: sides.map((side) => ({ name: 'rest', move: 'rest', at: 0, ...(side && { side }) })) },
        },
      )[0]?.prompt;
    const pocket: Detail = { words: 'one pocket on the chest', seen: ['side', 'front'] };
    const bow: Detail = { words: 'a bow', seen: ['back'] };
    expect(ask([undefined, 'front', 'back'], [pocket, bow, 'brown shoes'])).toContain(
      'one pocket on the chest, which is seen only from the side and from the front; a bow, which is seen only from behind; brown shoes.',
    );
    // What is named is painted, so nobody hears of a bow that no figure on the picture shows.
    expect(ask([undefined], [pocket, bow])).not.toContain('a bow');
    expect(ask([undefined], [bow])).not.toContain('details');
  });

  it('asks for the whole figure to be turned towards us, and not only the face', () => {
    const rest = { name: 'rest', move: 'rest', at: 0 };
    const ask = (...shots: ({ side?: 'front' | 'back' } & typeof rest)[]) =>
      jobsOf(
        { folder: 'a', out: 'o', cut: 'c', style: 'an ink drawing', films: { ann: { words: 'Ann.' } } },
        { looks: { ann: shots } },
      )[0]?.prompt;
    const side = 'from the side with the whole body, from the head to the feet, turned partly towards us';
    expect(ask(rest)).toContain(`${side}, so that the chest, both shoulders and both eyes are seen`);
    // Another position keeps the angle: a face must not change in the middle of a step.
    expect(ask(rest, { ...rest, name: 'walk-1' })).toContain('the whole body turned just as far towards us');
    // From the front and from behind there is nothing to turn.
    expect(ask({ ...rest, side: 'front' }, { ...rest, side: 'back' })).not.toContain('turned');
  });

  it('tells somebody who is painted to both sides where they look, and what is seen there', () => {
    const rest = { name: 'rest', move: 'rest', at: 0 };
    const patch: Detail = { words: 'a patch on the right sleeve', seen: ['side', 'front'] };
    const pocket: Detail = { words: 'one pocket on the chest', seen: ['side', 'front', 'other'] };
    const ask = (figures?: ArtPlan['figures']) =>
      jobsOf(
        {
          folder: 'a',
          out: 'o',
          cut: 'c',
          style: 'an ink drawing',
          ...(figures && { figures }),
          films: { ann: { words: 'Ann.', details: [patch, pocket, 'brown shoes'] } },
        },
        {
          looks: { ann: [rest, { ...rest, side: 'front' }, { ...rest, side: 'other' }] },
          films: { ann: ['ann-1'] },
          others: { ann: ['ann-other-1'] },
          heads: {
            ann: [
              { name: 'ann-face-a', face: { ...rest, name: 'rest~a', mouth: 'a' } },
              { name: 'ann-other-face-a', face: { ...rest, name: 'rest~a', mouth: 'a', side: 'other' } },
            ],
          },
        },
      );
    const [look, right, left, ...faces] = ask();
    expect(look?.prompt).toMatch(
      /three times: in a three-quarter view turned towards the right, .* then from the front, then in a three-quarter view turned towards the left/,
    );
    expect(look?.prompt).toContain(
      'a patch on the right sleeve, which is seen only where the figure is turned towards the right and from the front; one pocket on the chest; brown shoes.',
    );
    expect(right?.prompt).toContain('a patch on the right sleeve');
    // On a sheet where all of them look to the left nobody hears of what is on the right sleeve.
    expect([
      left?.out,
      left?.prompt.includes('patch'),
      left?.prompt.includes('one pocket on the chest;'),
    ]).toEqual(['paintings/film-ann-other-1.webp', false, true]);
    expect(faces.map(({ images }) => images[0])).toEqual([
      'sources/film-ann-face.png',
      'sources/film-ann-other-face.png',
    ]);
    // Somebody who was drawn looking to the left looks to the right on the other side.
    const drawn = { ann: { parts: [], tall: 1, moves: {}, faces: 'left' as const } };
    expect(ask(drawn)[0]?.prompt).toMatch(/turned towards the left, .* turned towards the right/);
  });

  it('tells what the face has with every expression', () => {
    const eyes = 'large round eyes with black pupils';
    const faces = [
      { name: 'a-face-sad', face: { name: 'sad', move: 'rest', at: 0, mood: 'sad' } },
      { name: 'a-face-blink', face: { name: 'blink', move: 'rest', at: 0, shut: true } },
    ];
    const ask = (face?: string[]) =>
      jobsOf(
        {
          folder: 'a',
          out: 'o',
          cut: 'c',
          style: 'an ink drawing',
          films: { ann: { words: 'Ann.', face, details: ['a red belt'] } },
        },
        { looks: { ann: [{ name: 'rest', move: 'rest', at: 0 }] }, heads: { ann: faces } },
      ).map(({ prompt }) => prompt);
    const [look, sad, blink] = ask(['freckles on both cheeks', eyes]);
    expect(look).toContain(`looks the same: freckles on both cheeks; ${eyes}; a red belt.`);
    expect(sad).toContain(`just as clear: freckles on both cheeks; ${eyes}.`);
    // Whoever hears of eyes opens them, and whoever hears of a belt paints the whole of Ann.
    expect(blink).toContain('just as clear: freckles on both cheeks.');
    expect(sad).not.toContain('belt');
    for (const one of ask()) expect(one).not.toContain('what this face has');
  });

  it('say how large a metre is, near and far', () => {
    const metre = { eye: 400, at: [900, 250] as [number, number] };
    expect(metreAt(metre, 900)).toBe(250);
    expect(metreAt(metre, 650)).toBe(125);
    // Nothing stands on the ground above the height of the eye.
    expect(metreAt(metre, 300)).toBe(0);
  });

  it('are told when they are longer than a painter reads', () => {
    const job = { out: 'paintings/a.webp', images: [], w: 16, h: 16, seed: 1 };
    expect(wordsTooLong([{ ...job, prompt: 'word '.repeat(400) }])).toEqual([]);
    expect(wordsTooLong([{ ...job, prompt: 'word '.repeat(500) }])).toEqual([
      expect.stringContaining('paintings/a.webp: 2500 letters'),
    ]);
  });

  it('tells what somebody is made of who is not of flesh and blood', () => {
    const face = { name: 'rest~cross', move: 'rest', at: 0, mood: 'cross' };
    const jobs = jobsOf(
      {
        folder: 'art/ink',
        out: 'out',
        cut: 'cut.json',
        style: 'an ink drawing',
        films: { tin: { words: 'A tin man.', made: 'dented tin plates with rivets' } },
      },
      { films: { tin: ['tin-1'] }, heads: { tin: [{ name: 'tin-face-cross', face }] } },
    );
    expect(jobs).toHaveLength(3);
    for (const { prompt } of jobs) expect(prompt).not.toMatch(/anatomy|muscles|skin|hair|pocket/);
    for (const { prompt } of jobs.slice(0, 2)) expect(prompt).toMatch(/dented tin plates with rivets/);
  });

  it('are told when a painter is known to take them the wrong way', () => {
    const plan = {
      folder: '',
      out: '',
      cut: '',
      style: 'an ink drawing',
      places: {
        yard: {
          words: 'A yard, with nobody in it.',
          draw: [],
          things: { kennel: { words: 'an empty kennel', draw: [], foot: 0 } },
        },
      },
      feelings: { sleepy: 'about to fall asleep, with one eye shut' },
      films: {
        ann: {
          words: 'Ann.',
          details: ['three brass buttons', 'no pocket on the chest', 'hair like a bush'],
          moods: ['sad', 'frosty', 'sleepy'],
        },
      },
    };
    expect(wordsToThinkOf(plan as unknown as Parameters<typeof wordsToThinkOf>[0])).toEqual([
      expect.stringMatching(/^yard: "with nobody in it"/),
      expect.stringMatching(/^ann: "no pocket on the chest"/),
      expect.stringMatching(/^ann: "hair like a bush"/),
      expect.stringMatching(/^ann: nobody tells how "frosty" looks/),
    ]);
    // The words of the tool itself keep to it.
    for (const { prompt } of jobsOf({ ...plan, films: { ann: { words: 'Ann.' } } } as never, {
      looks: {
        ann: [
          { name: 'rest', move: 'rest', at: 0 },
          { name: 'rest', move: 'rest', at: 0, side: 'back' },
        ],
      },
      films: { ann: ['ann-1'] },
      items: [['x']],
    }))
      expect(prompt.replace(plan.places.yard.words, '')).not.toMatch(/\b(no|not|without|never)\b/);
  });
});

describe('the sheet of a place', () => {
  const plan = {
    folder: '',
    out: '',
    cut: '',
    style: 'a watercolour',
    size: [1344, 752] as [number, number],
    places: { yard: { words: 'A yard.', draw: [], things: { key: { words: 'a key', paint: [] } } } },
  };
  const sizes = (bleed?: [number, number]) =>
    jobsOf({ ...plan, ...(bleed && { bleed }) }, { things: { yard: [['key']] }, items: [['x']] }).map(
      ({ out, w, h }) => [out, w, h],
    );
  it('is wider than the picture where the plan wants it, and only for the place itself', () => {
    expect(sizes([48, 32])).toEqual([
      ['paintings/place-yard.webp', 1440, 816],
      ['paintings/things-yard-1.webp', 1344, 752],
      ['paintings/items-1.webp', 1344, 752],
    ]);
  });
  it('is as large as the picture without it', () => {
    expect(new Set(sizes().map(([, w, h]) => `${w} x ${h}`))).toEqual(new Set(['1344 x 752']));
  });
});

describe('something small that has been painted from near by', () => {
  const sheetOf = (like?: string) =>
    jobsOf(
      {
        folder: '',
        out: '',
        cut: '',
        style: 'a watercolour',
        places: {
          yard: {
            words: 'A yard.',
            draw: [],
            things: { scarecrow: { words: 'a scarecrow in a red coat', paint: [], ...(like && { like }) } },
          },
        },
      },
      { things: { yard: [['scarecrow']] } },
    ).find(({ out }) => out.includes('things')) as { images: string[]; prompt: string };

  it('is painted after that painting, which the painter gets as a second picture', () => {
    const { images, prompt } = sheetOf('paintings/place-scarecrow.webp');
    expect(images).toEqual(['sources/things-yard-1.png', 'paintings/place-scarecrow.webp']);
    expect(prompt).toMatch(/^Finish the first picture, a watercolour\. /);
    expect(prompt).toContain('a scarecrow in a red coat. It is the very same thing as in the second picture');
  });

  it('is told in words alone where there is no such painting', () => {
    const { images, prompt } = sheetOf();
    expect(images).toEqual(['sources/things-yard-1.png']);
    expect(prompt).toMatch(/^Finish this watercolour\. /);
    expect(prompt).not.toContain('second picture');
  });
});

describe('the sheet of carried things', () => {
  const named = [
    'cup',
    'rope',
    'bell',
    'boot',
    'kite',
    'loaf',
    'drum',
    'coin',
    'fern',
    'lamp',
    'bone',
    'key',
  ];
  const wordsOf = (count: number) => {
    const ids = named.slice(0, count);
    const items = Object.fromEntries(ids.map((id) => [id, { words: `a ${id}`, paint: [] }]));
    const plan = { folder: '', out: '', cut: '', style: 'a watercolour', items };
    return jobsOf(plan, { items: [ids] })[0]?.prompt ?? '';
  };
  it('is told row by row, as its things stand on it', () => {
    expect(acrossOf(12, [1344, 752])).toBe(4);
    const prompt = wordsOf(12);
    expect(prompt).toContain('each of its twelve things becomes the real thing, as a watercolour');
    expect(prompt).toContain('Top row, from left to right: a cup; a rope; a bell; a boot. Middle row, from');
    expect(prompt).toContain(
      'a coin. Bottom row, from left to right: a fern; a lamp; a bone; a key. Everything',
    );
  });
  it('speaks of no rows when there is one, and of one thing as one', () => {
    expect(acrossOf(2, [1344, 752])).toBe(2);
    expect(wordsOf(2)).toContain(', in soft even light. From left to right: a cup; a rope. Everything');
    expect(wordsOf(1)).toContain('so that the thing becomes the real thing');
  });
});

describe('cutting only some of the paintings', () => {
  const thing = { words: 'a key', foot: 1, paint: () => {} };
  const plan = {
    films: { ann: { words: '' }, bob: { words: '' } },
    sheets: { crowd: { who: [], words: '' }, 'crowd-far': { who: [], words: '' } },
    places: {
      yard: { words: '', things: { key: thing } },
      'yard-old': { words: '', things: { key: thing } },
    },
    items: { rope: 'a rope' },
  } as unknown as ArtPlan;
  const film = (name: string) => [{ name, film: { size: [1, 1], scale: 1, shots: [] } }] as never;
  const place = (w: number) => ({ size: [w, 1] as [number, number], layers: {} });
  const before: Cut = {
    sheets: { 'crowd-1': 'old', 'crowd-2': 'old', 'crowd-far': 'old' } as never,
    places: { yard: place(1), 'yard-old': place(1) },
    films: { ann: film('ann-old'), bob: film('bob-old') },
    items: ['rope'],
    open: ['thing-yard-key', 'thing-yard-old-key'],
  };
  const now = (some: Partial<Cut>): Cut => ({ sheets: {}, places: {}, ...some });

  it('knows what there is to cut', () => {
    expect(namesIn(plan)).toEqual(['ann', 'bob', 'crowd', 'crowd-far', 'yard', 'yard-old', 'items']);
  });
  it('leaves everything else as it was', () => {
    const after = merged(plan, before, now({ films: { ann: film('ann-new') } }), ['ann']);
    expect(after).toEqual({ ...before, films: { ann: film('ann-new'), bob: film('bob-old') } });
  });
  it('takes away what is not there any more, and nothing with a similar name', () => {
    const after = merged(plan, before, now({ sheets: { crowd: 'new' } as never }), ['crowd']);
    expect(after.sheets).toEqual({ crowd: 'new', 'crowd-far': 'old' });
    const yard = merged(plan, before, now({ places: { yard: place(2) } }), ['yard']);
    expect(yard.open).toEqual(['thing-yard-old-key']);
    expect(yard.places).toEqual({ yard: place(2), 'yard-old': place(1) });
    expect(merged(plan, before, now({ open: ['item-rope'] }), ['items'])).toMatchObject({
      open: ['thing-yard-key', 'thing-yard-old-key', 'item-rope'],
    });
  });
});

describe('asking a painter only for some of the paintings', () => {
  const plan = {
    films: { ann: { words: '' }, 'ann-old': { words: '' } },
    places: { yard: { words: '' }, 'yard-old': { words: '' } },
    items: { rope: 'a rope' },
  } as unknown as ArtPlan;
  const job = (name: string, prompt = 'old') => ({ out: `paintings/${name}.webp`, prompt }) as never as Job;
  const before = ['place-yard', 'place-yard-old', 'things-yard-1', 'things-yard-old-1', 'items-1'].map(
    (name) => job(name),
  );
  const asked = (now: Job[], names: string[], old = before) =>
    mergedJobs(plan, old, now, names).map(({ out, prompt }) => `${out.slice(10, -5)} ${prompt}`);

  it('leaves the words for the others, in their order', () => {
    expect(asked([job('place-yard', 'new'), job('things-yard-1', 'new')], ['yard'])).toEqual([
      'place-yard new',
      'place-yard-old old',
      'things-yard-1 new',
      'things-yard-old-1 old',
      'items-1 old',
    ]);
  });
  it('takes away what is not asked for any more, and nothing with a similar name', () => {
    expect(asked([job('place-yard', 'new')], ['yard'])).not.toContain('things-yard-1 old');
    const films = [job('film-ann-look'), job('film-ann-2'), job('film-ann-old-look'), job('film-bob-look')];
    expect(asked([job('film-ann-look', 'new'), job('film-ann-face')], ['ann'], films)).toEqual([
      'film-ann-look new',
      'film-ann-old-look old',
      'film-ann-face old',
    ]);
  });
});

describe('a position that somebody wants to look at', () => {
  const ann = undrawn(person({}));
  it('is named like the drawings', () => {
    expect(shotNamed(ann, 'rest')).toMatchObject({ move: 'rest', at: 0 });
    expect(shotNamed(ann, 'walk-3', { walk: 4 })).toMatchObject({ move: 'walk', at: 0.5, name: 'walk-3' });
    expect(shotNamed(ann, 'rest~cross~a/front')).toMatchObject({ mood: 'cross', mouth: 'a', side: 'front' });
    expect(shotNamed(ann, 'rest~blink')).toMatchObject({ shut: true });
    expect(() => shotNamed(ann, 'flies')).toThrow(/No move flies/);
    expect(() => shotNamed(ann, 'rest/above')).toThrow(/No side above/);
  });
});

describe('a small thing on a sheet of its own', () => {
  const size: [number, number] = [1920, 1080];
  const sheep: Bounds = [400, 640, 160, 60];

  it('is in the middle of the part that the sheet shows', () => {
    expect(partWith([sheep], size, 4, 14)).toEqual([240, 535, 480, 270]);
  });
  it('is on a sheet of the whole place if it is not enlarged, however large it is', () => {
    expect(partWith([[0, 0, 1920, 1080]], size, 1, 14)).toEqual([0, 0, 1920, 1080]);
  });
  it('is shown without anything that lies beyond the edge of the place', () => {
    expect(partWith([[0, 1050, 40, 30]], size, 4, 14)).toEqual([0, 810, 480, 270]);
    expect(partWith([[1900, 0, 20, 30]], size, 4, 14)).toEqual([1440, 0, 480, 270]);
  });
  it('is not enlarged so much that it and its shadow no longer fit', () => {
    expect(partWith([[400, 640, 460, 60]], size, 4, 14)).toBeUndefined();
    expect(partWith([[400, 640, 452, 60]], size, 4, 14)).toBeDefined();
  });
  it('shares a sheet only with what is near enough', () => {
    const beside: Bounds = [600, 660, 40, 40];
    expect(roundAll([sheep, beside])).toEqual([400, 640, 240, 60]);
    expect(partWith([sheep, beside], size, 4, 14)).toBeDefined();
    expect(partWith([sheep, [1200, 660, 40, 40]], size, 4, 14)).toBeUndefined();
  });
});

describe('things that are shared out on sheets', () => {
  const size: [number, number] = [1920, 1080];
  const door: Bounds = [200, 360, 200, 400];
  const lamp: Bounds = [1500, 200, 90, 120];
  const on = (things: Parameters<typeof shareOut<string>>[0]) =>
    shareOut(things, size, 14).map(({ ids }) => ids);

  it('share one if they are in different spots', () => {
    const things: Parameters<typeof on>[0] = [
      ['shut', { box: door }],
      ['open', { box: door }],
      ['lamp', { box: lamp }],
    ];
    expect(on(things)).toEqual([['shut', 'lamp'], ['open']]);
  });
  it('come after the others if they are enlarged, and last if they are alone', () => {
    const things: Parameters<typeof on>[0] = [
      ['mist', { box: [0, 300, 1920, 90], alone: true }],
      ['sheep', { box: [400, 640, 160, 60], by: 6 }],
      ['shut', { box: door }],
      ['mouse', { box: [1000, 640, 40, 24], by: 6 }],
      ['lamp', { box: lamp }],
    ];
    expect(on(things)).toEqual([['shut', 'lamp'], ['sheep'], ['mouse'], ['mist']]);
  });
  it('are alone with nobody, also not with another that is', () => {
    const things: Parameters<typeof on>[0] = [
      ['shut', { box: door, alone: true }],
      ['lamp', { box: lamp, alone: true }],
    ];
    expect(on(things)).toEqual([['shut'], ['lamp']]);
  });
  it('say which one is too large to be enlarged', () => {
    expect(() => on([['mist', { box: [0, 300, 1920, 90], by: 4 }]])).toThrow(/thing mist does not fit/);
  });
});

describe('a thing that is cut free of its place', () => {
  type Colour = [number, number, number];
  const GRASS: Colour = [110, 140, 70];
  const IRON: Colour = [40, 38, 44];
  const SMOKE: Colour = [240, 240, 236];
  /** A row of points, or some rows of them one below another. */
  const row = (...colours: number[][]) =>
    new Uint8ClampedArray(colours.flatMap((c) => [...c, ...(c.length === 3 ? [255] : [])]));
  /** A drawing in one colour, and how thick it is in each point. */
  const drawing = (colour: Colour, ...thick: number[]) => row(...thick.map((part) => [...colour, part]));
  const point = (pixels: Uint8ClampedArray, n: number) => [...pixels.slice(n * 4, n * 4 + 4)];

  it('leaves the ground round it behind, also where it was painted a little differently', () => {
    const free = freed(
      row(GRASS, [116, 146, 78], IRON, [104, 136, 60]),
      row(GRASS, GRASS, GRASS, GRASS),
      drawing(IRON, 0, 0, 255, 0),
      4,
    );
    expect([0, 1, 3].map((n) => point(free, n)[3])).toEqual([0, 0, 0]);
    expect(point(free, 2)).toEqual([...IRON, 255]);
  });
  it('keeps of thin smoke only the smoke, if somebody can be seen behind it', () => {
    const thin = GRASS.map((c, n) => Math.round((c + (SMOKE[n] as number)) / 2)) as Colour;
    const free = freed(
      row(GRASS, thin, SMOKE),
      row(GRASS, GRASS, GRASS),
      drawing(SMOKE, 0, 128, 255),
      3,
      true,
    );
    const [r, g, b, part] = point(free, 1) as [number, number, number, number];
    expect(point(free, 2)).toEqual([...SMOKE, 255]);
    // Lighter than it looked on the grass, seen through, and laid on the grass it is what was painted.
    expect(part).toBeGreaterThan(110);
    expect(part).toBeLessThan(220);
    expect(g).toBeGreaterThan(thin[1]);
    for (const [now, ground, painted] of [
      [r, GRASS[0], thin[0]],
      [g, GRASS[1], thin[1]],
      [b, GRASS[2], thin[2]],
    ] as const)
      expect(Math.abs(ground + ((now - ground) * part) / 255 - painted)).toBeLessThan(3);
  });
  it('takes no single point and no blade of grass along that the painter has moved', () => {
    const wide = 7;
    const field = Array.from({ length: wide * 5 }, () => GRASS);
    const [drawn, painted] = [field.map(() => 0), [...field]];
    // A thing of three by three on the left, a single dark point beside it, and a dark blade far on the right.
    for (const y of [1, 2, 3])
      for (const x of [0, 1, 2]) [painted[y * wide + x], drawn[y * wide + x]] = [IRON, 255];
    painted[3] = IRON;
    for (const y of [0, 1, 2, 3, 4]) for (const x of [5, 6]) painted[y * wide + x] = IRON;
    const free = freed(row(...painted), row(...field), drawing(IRON, ...drawn), wide);
    expect(point(free, 2 * wide + 1)).toEqual([...IRON, 255]);
    expect([3, 2 * wide + 5, 4 * wide + 6].map((n) => point(free, n)[3])).toEqual([0, 0, 0]);
  });
  it('is not there where only the drawing had smoke, but fern on grass is, if somebody can be seen behind it', () => {
    const fern: Colour = [104, 136, 62];
    const [meadow, drawn] = [row(GRASS, GRASS), [255, 255]];
    expect(point(freed(row(GRASS, GRASS), meadow, drawing(SMOKE, ...drawn), 2, true), 0)[3]).toBe(0);
    expect(point(freed(row(fern, fern), meadow, drawing(fern, ...drawn), 2, true), 0)).toEqual([
      ...fern,
      255,
    ]);
  });
  it('is left as it was painted where it was drawn, if nobody can be seen behind it', () => {
    // Grey smoke before a grey wall.
    const wall: Colour = [150, 140, 130];
    const grey: Colour = [152, 146, 140];
    const free = freed(row(grey, grey, wall), row(wall, wall, wall), drawing(SMOKE, 255, 255, 0), 3);
    expect(point(free, 0)).toEqual([...grey, 255]);
    expect(point(free, 2)[3]).toBe(0);
  });
  it('has no hole where it is as green as the grass, but one where the grass is seen between its parts', () => {
    const wide = 7;
    const inside = (n: number) => n % wide > 1 && n % wide < 5 && n > wide * 2 && n < wide * 5;
    const ring = Array.from({ length: wide * wide }, (_, n) => (inside(n) ? GRASS : IRON));
    const meadow = row(...ring.map(() => GRASS));
    const middle = 3 * wide + 3;
    // As if it had been drawn in the colour that it was painted in.
    const patched = new Uint8ClampedArray(row(...ring));
    expect(point(freed(row(...ring), meadow, patched, wide), middle)).toEqual([...GRASS, 255]);
    const loop = drawing(IRON, ...ring.map((_, n) => (inside(n) ? 0 : 255)));
    expect(point(freed(row(...ring), meadow, loop, wide), middle)[3]).toBe(0);
  });
});

describe('a thing whose ground gets its old colour back', () => {
  it('gives the ground the whole change', () => {
    const [light, a, b] = relit([85, -10, 40], 85, [-15, 4, -12]);
    expect(light).toBeCloseTo(70, 5);
    expect([a, b]).toEqual([-6, 28]);
  });
  it('leaves white wool white and a black face black', () => {
    const [wool, , yellow] = relit([97, 0, 4], 85, [-15, 4, -12]);
    expect(wool).toBeGreaterThan(92);
    expect(yellow).toBeGreaterThan(1);
    expect(relit([0, 0, 0], 85, [-15, 4, -12])).toEqual([0, 0, 0]);
    expect(relit([100, 0, 0], 40, [20, 4, -12])[0]).toBe(100);
  });
  it('never turns light and dark round', () => {
    const lights = [5, 20, 40, 60, 80, 95].map((light) => relit([light, 0, 0], 98, [-60, 0, 0])[0]);
    expect(lights).toEqual([...lights].sort((one, other) => one - other));
  });
});

describe('a sheet that gets another number', () => {
  const job = (out: string, prompt: string) => ({ out: `paintings/${out}.webp`, prompt });
  const before = [job('things-yard-1', 'a pie'), job('things-yard-2', 'mist'), job('film-ann-look', 'Ann')];
  const after = [
    job('things-yard-1', 'a hat'),
    job('things-yard-2', 'a pie'),
    job('things-yard-3', 'mist'),
    job('film-ann-look', 'Ann, a little older'),
  ];
  const all = before.map(({ out }) => out);
  it('is told with its new name, and what only got other words is not', () => {
    expect(movedSheets(before, after, all)).toEqual([
      { from: 'paintings/things-yard-1.webp', to: 'paintings/things-yard-2.webp' },
      { from: 'paintings/things-yard-2.webp', to: 'paintings/things-yard-3.webp' },
    ]);
  });
  it('says nothing about what nobody has painted, and nothing when all is as before', () => {
    expect(movedSheets(before, after, [])).toEqual([]);
    expect(movedSheets(before, before, all)).toEqual([]);
  });
});
