import { describe, expect, it } from 'vitest';
import { bonesOf, type DollOf, type DollPart, posed, stands, WALK, walks } from '../core/doll';
import { HORSE_RUNS, type Horse, horse, horseWalks, WHOLE } from '../core/doll-beast';
import { GROWN, sized } from '../core/doll-grown';
import { lookedAt, PARTLY, type Picture, roomFor } from '../core/doll-look';
import { poseOf } from '../core/film';
import { layOut, missingIn } from '../core/puppet';
import { egg, from, UPRIGHT, type Vec } from '../core/solid';
import { beastFigure } from '../view/doll';
import { cobFigure, henFigure, porter, sentry, weaver } from './room/doll';

const SCALE = 1.2;
const inkIn = (picture: Picture | undefined): number =>
  picture ? picture.data.filter((value, i) => i % 4 === 3 && value > 128).length : 0;
const stepsOf = ({ build, steps = 1 }: DollOf) =>
  Array.from({ length: WALK }, (_, i) => walks(build, i, { longer: 1.25 * steps }));
/** How low a part goes. A solid tells how far away it is, so whoever goes down by that never goes past it. */
const lowest = (part: DollPart, at: Vec): number => {
  let least = Infinity;
  for (let x = -14; x <= 14; x += 2)
    for (let z = -18; z <= 18; z += 2)
      for (let y = -4; y < least && y < 60; y += 0.25)
        if (part.solid(at[0] + x, y, at[2] + z) <= 0) {
          least = y;
          break;
        }
  return least;
};

describe('grown-ups', () => {
  it('are taller or shorter in all of their parts', () => {
    const small = sized(GROWN, 160, 1.2);
    expect(small.tall).toBeCloseTo(160);
    expect(small.hip / small.tall).toBeCloseTo(GROWN.hip / GROWN.tall);
    expect(small.shoulders / small.tall).toBeCloseTo((GROWN.shoulders / GROWN.tall) * 1.2);
  });

  it.each([
    ['weaver', weaver],
    ['porter', porter],
    ['sentry', sentry],
  ])('have everything they wear in every step: %s', (_, doll) => {
    const all = posed(doll, stands(doll.build)).parts.map(({ id }) => id);
    expect(new Set(all).size).toBe(all.length);
    for (const step of stepsOf(doll)) expect(posed(doll, step).parts.map(({ id }) => id)).toEqual(all);
  });

  it('hold their arms farther from the body if they are told to', () => {
    const wide = (arms: number) => {
      const { bones } = posed({ ...porter, arms }, stands(GROWN));
      return bones.arms[1].end[0] - bones.arms[0].end[0];
    };
    expect(wide(12)).toBeGreaterThan(wide(0) + 8);
  });

  // A knee through the cloth is painted as a hole with a leg in it.
  it('never put a knee or a shin through a skirt', () => {
    for (const step of [stands(weaver.build), ...stepsOf(weaver)]) {
      const doll = posed(weaver, step);
      const reach = roomFor(weaver.build.tall);
      const { parts, ground } = lookedAt(doll, { turned: PARTLY, scale: SCALE, reach });
      for (const id of ['left-stocking', 'right-stocking']) {
        const picture = parts.get(id);
        if (!picture) continue;
        const top = Math.floor(
          picture.data.findIndex((value, i) => i % 4 === 3 && value > 128) / 4 / picture.w,
        );
        // Below the hem a stocking may be seen.
        expect((ground[1] - top) / SCALE).toBeLessThan(18);
      }
    }
  }, 30_000);

  it('never put a thigh through a shirt', () => {
    for (const step of [stands(GROWN), ...stepsOf(porter)]) {
      const { parts, bones } = posed(porter, step);
      const cloth = parts.filter(({ id }) => /shirt|belt/.test(id)).map(({ solid }) => solid);
      // A hand under the belt, all round the hips.
      for (const { id, solid } of parts.filter((part) => part.id.endsWith('breeches')))
        for (let around = 0; around < 360; around += 15)
          for (let far = 0; far < 24; far += 0.5) {
            const [x, z] = [
              far * Math.sin((around * Math.PI) / 180),
              far * Math.cos((around * Math.PI) / 180),
            ];
            const at = from(bones.body, [x, -6, z]);
            if (solid(...at) < 0)
              expect(Math.min(...cloth.map((one) => one(...at))), `${id} ${around}`).toBeLessThan(0);
          }
    }
  });

  it('have no line where a bare arm goes over into its hand', () => {
    const doll = posed(porter, stands(GROWN));
    const wrist = doll.bones.arms[0].end;
    const linesAt = (one: boolean): number => {
      const parts = doll.parts
        .filter(({ id }) => /^right-(arm|hand)$/.test(id))
        .map((part) => ({ ...part, drawn: undefined, ...(!one && { one: undefined }) }));
      const { parts: seen, w } = lookedAt(
        { ...doll, parts },
        { turned: 0, scale: 4, reach: { left: 60, right: 0, up: wrist[1] + 6, down: 6 - wrist[1] } },
      );
      let lines = 0;
      for (const { data } of seen.values())
        for (let i = 0; i < data.length; i += 4)
          if ((data[i + 3] as number) > 128 && (data[i] as number) < 110) lines++;
      expect(w).toBeGreaterThan(0);
      return lines;
    };
    expect(linesAt(true)).toBeLessThan(linesAt(false) - 10);
  });
});

describe('animals', () => {
  const COAT = {
    coat: '#8d6a4c',
    mane: '#3f3128',
    nose: '#5e4634',
    hoof: '#33291f',
    hair: '#d8cdb8',
    eyes: '#20160e',
  };
  const hooves = ({ parts }: Horse) =>
    parts
      .filter(({ id }) => id.endsWith('-hoof'))
      .map((part) => {
        const [side, end] = part.id.split('-');
        return { part, at: [side === 'left' ? 12 : -12, 0, end === 'fore' ? 38 : -62] as Vec };
      });
  const lows = (made: Horse, ahead: readonly number[] = [0, 0, 0, 0]) =>
    hooves(made).map(({ part, at }, i) => lowest(part, [at[0], 0, at[2] + (ahead[i] as number)]));

  it('stand on all their hooves', () => {
    for (const low of lows(horse(COAT))) {
      expect(low).toBeGreaterThan(-1);
      expect(low).toBeLessThan(1.5);
    }
  });

  it('walk with at least two hooves on the ground, and never below it', () => {
    for (const step of [0, 1, 2, 3]) {
      const stance = horseWalks(step);
      const low = lows(
        horse(COAT, stance),
        stance.hooves?.map(([ahead]) => ahead),
      );
      expect(Math.min(...low)).toBeGreaterThan(-1);
      expect(low.filter((one) => one < 1.5).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('run with one moment in which no hoof is on the ground', () => {
    const inTheAir = HORSE_RUNS.map(({ hooves: all = [] as never }) => all.every(([, up]) => up > 0));
    expect(inTheAir.filter(Boolean)).toHaveLength(1);
  });

  it('are all in the picture, however long they are', () => {
    // Whatever is farther before or behind than `deep` is not seen at all. Without it there is room for how large it is.
    const at = (deep?: number) =>
      lookedAt(cobFigure.positions.rest(), {
        turned: 0,
        scale: 0.6,
        reach: cobFigure.reach,
        ...(deep && { deep }),
      });
    const whole = inkIn(at(cobFigure.deep).parts.get('head'));
    expect(whole).toBeGreaterThan(100);
    expect(inkIn(at(75).parts.get('head'))).toBeLessThan(whole);
    expect(inkIn(at().parts.get('head'))).toBe(whole);
  });

  it('peck with the beak at the ground', () => {
    const beak = henFigure.positions.pecks().parts.find(({ id }) => id === 'beak') as DollPart;
    const low = lowest(beak, [0, 0, 22]);
    expect(low).toBeGreaterThan(-1);
    expect(low).toBeLessThan(4);
  });
});

describe('two parts of one skin', () => {
  const pair = (one?: string, leg?: 'left') =>
    lookedAt(
      {
        bones: bonesOf(GROWN, stands(GROWN)),
        parts: [
          { id: 'a', colour: '#c98f6b', solid: egg([-3, 10, 0], [5, 5, 5]), folds: 9, ...(one && { one }) },
          {
            id: 'b',
            colour: '#c98f6b',
            solid: egg([3, 10, 0], [5, 5, 5]),
            folds: 9,
            ...(one && { one }),
            ...(leg && { leg }),
          },
        ],
      },
      { turned: PARTLY, scale: 6, reach: { left: 12, right: 12, up: 18, down: 0 } },
    );
  const dark = ({ parts }: ReturnType<typeof pair>) =>
    [...parts.values()].reduce(
      (sum, { data }) =>
        sum + data.filter((value, i) => i % 4 === 0 && value < 120 && (data[i + 3] as number) > 128).length,
      0,
    );

  it('have no line between them, but one round the farther leg', () => {
    expect(dark(pair('skin'))).toBeLessThan(dark(pair()) - 20);
    expect(dark(pair('skin', 'left'))).toBeGreaterThan(dark(pair('skin')) + 20);
  });
});

describe('the head of an animal made of a doll', () => {
  const at = (id: string, y: number, head = false) => ({
    id,
    colour: '#808080',
    solid: egg([0, y, 0], [5, 5, 5]),
    ...(head && { head }),
  });
  // Whoever makes an animal gives it a jaw and eyes that are parts of their own, and a tongue that is only seen in an open mouth.
  const puppet = beastFigure({
    tall: 100,
    high: 100,
    reach: { left: 20, right: 20, up: 100, down: 5 },
    sides: [],
    speaks: ['a'],
    feels: { sad: { eyes: 'half' } },
    positions: {
      rest: (_, now) => ({
        bones: { body: WHOLE, head: { at: [0, 80, 0], turn: UPRIGHT } } as never,
        parts: [
          at('body', 40),
          at('head', 85, true),
          at('jaw', 80, true),
          at('eyes', 88, true),
          ...(now.mouth ? [at('tongue', 78, true)] : []),
        ],
      }),
    },
  });
  const shown = (words: { mood?: string; mouth?: string; shut?: boolean }) => {
    const { seen, pose } = poseOf(puppet, { name: 'rest', move: 'rest', at: 0, ...words });
    return Object.fromEntries(layOut(seen, pose).map(({ id, shows }) => [id, shows]));
  };

  it('changes as a whole with its face', () => {
    const whole = (shows: string) => ({ head: shows, jaw: shows, eyes: shows, tongue: shows, body: 'rest' });
    expect(shown({ shut: true })).toEqual(whole('rest~blink'));
    expect(shown({ mouth: 'a' })).toEqual(whole('rest~a'));
    expect(shown({ mood: 'sad', shut: true })).toEqual(whole('rest~sad~blink'));
    expect(shown({})).toEqual(whole('rest'));
    expect(missingIn(puppet)).toEqual([]);
  });
});
