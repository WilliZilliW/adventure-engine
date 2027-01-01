import { type Build, CHILD, type DollOf } from '../../core/doll';
import { steelArms, steelLegs, tabard } from '../../core/doll-armour';
import { beastly, hen, horse, horseWalks, reins } from '../../core/doll-beast';
import { bowler, combedHair } from '../../core/doll-character';
import { breeches, gown, rolledSleeves, shirt, shoes } from '../../core/doll-clothes';
import { cutFace, cutHands, cutMoustache, locks, shapedBuild } from '../../core/doll-cut';
import { beard, croppedHair, fallingHair, GROWN, grownFace, linenCap, sized } from '../../core/doll-grown';
import { coatSleeves, lowShoes, suit, trousers } from '../../core/doll-suit';
import { face, hands, legs, pocket, roundCollar, shortHair, sleeves, smock } from '../../core/doll-wear';
import { joined } from '../../core/solid';

/** Somebody for the tests, with a yellow tile in the one pocket: whoever looks at a picture sees at once which side it is. */
export const tiler = (build: Build = CHILD): DollOf => ({
  build,
  dressed: (bones, now) => {
    const worn = smock(bones, { colour: '#6d8fa6', placket: '#4b6577', buttons: '#26333d' });
    const arms = sleeves(bones, { colour: '#6d8fa6', cuff: '#e8e2d2' });
    const cloth = arms.filter(({ id }) => id.endsWith('sleeve')).map(({ solid }) => solid);
    return [
      worn.part,
      face(bones, { skin: '#c98f6b', eyes: '#2d2019', brows: '#33261f', lips: '#8f4a40' }, now),
      shortHair(bones, { colour: '#4a3428', strands: '#33241c' }),
      ...pocket(bones, worn, { seam: '#4b6577', holds: { id: 'tile', colour: '#e2b83c' } }),
      ...legs(
        bones,
        { breeches: '#7a5c48', stockings: '#b9b2a2', boots: '#5a4636', soles: '#2f251d' },
        worn.solid,
      ),
      ...arms,
      ...hands(bones, { colour: '#c98f6b' }),
      roundCollar(bones, { colour: '#e8e2d2', over: joined(worn.solid, ...cloth), yoke: worn.yoke }),
    ];
  },
});

const SKIN = '#c98f6b';
const FACE = { skin: SKIN, eyes: '#2d2019', brows: '#33261f', lips: '#8f4a40', shade: '#ab7452' };

/** A grown-up in a long dress with an apron, whose legs never come through the skirt. */
export const weaver: DollOf = {
  build: sized(GROWN, 168, 0.9),
  arms: 2,
  steps: 0.75,
  dressed: (bones, now) => [
    ...gown(bones, {
      colour: '#8a4f5f',
      collar: '#e8e2d2',
      apron: { colour: '#d9d3bd', band: '#8f8a76', tied: true, patch: { colour: '#e2b83c', at: [4.5, 36] } },
    }),
    grownFace(bones, FACE, now),
    ...linenCap(bones, { colour: '#f1ede0', hair: '#4a3428' }),
    ...sleeves(bones, { colour: '#8a4f5f', cuff: '#e8e2d2', wide: 4.6 }),
    ...hands(bones, { colour: SKIN, size: 0.95 }),
    ...shoes(bones, { colour: '#5a4636', stockings: '#b9b2a2' }),
  ],
};

/** A grown-up in a shirt with a belt, with bare forearms, a beard and high boots. */
export const porter: DollOf = {
  build: GROWN,
  arms: 3,
  dressed: (bones, now) => [
    ...shirt(bones, { colour: '#6d8fa6', collar: '#6d8fa6', belt: '#5a4636', buckle: '#e2b83c' }),
    ...rolledSleeves(bones, { colour: '#6d8fa6', skin: SKIN }),
    grownFace(bones, FACE, now),
    croppedHair(bones, { colour: '#4a3428', strands: '#33241c' }),
    beard(bones, { colour: '#4a3428' }, now),
    ...breeches(bones, { breeches: '#7a5c48', boots: '#3f3128', soles: '#2f251d' }),
    ...hands(bones, { colour: SKIN, size: 1.08 }),
  ],
};

const STEEL = { steel: '#a9b2ba', darker: '#87919a', leather: '#7a5c48' };
/** Somebody in plain steel. */
export const sentry: DollOf = {
  build: GROWN,
  dressed: (bones, now) => [
    ...tabard(bones, STEEL, { colour: '#8a4f5f', belt: '#5a4636', buckle: '#e2b83c' }),
    grownFace(bones, FACE, now),
    fallingHair(bones, { colour: '#4a3428', strands: '#33241c' }),
    ...steelLegs(bones, STEEL),
    ...steelArms(bones, STEEL),
    ...hands(bones, { colour: SKIN, size: 1.08 }),
  ],
};

/** Somebody cut out of paper: three heads tall, with flat sides and without a line round him. */
const CUT_HEAD = 2.1;
export const broker: DollOf = {
  build: shapedBuild({ tall: 170, head: CUT_HEAD, legs: 58, shoulders: 13, throat: 13 }),
  dressed: (bones, now) => [
    ...suit(bones, {
      colour: '#6d8fa6',
      sides: 8,
      waistcoat: { colour: '#e2b83c' },
      shirt: '#f1ede0',
      collar: '#f1ede0',
      tie: { colour: '#8a4f5f' },
    }),
    ...coatSleeves(bones, { colour: '#6d8fa6', cuff: '#f1ede0', sides: 8 }),
    ...trousers(bones, { colour: '#4a3428' }),
    ...lowShoes(bones, { colour: '#2f251d', pointed: 2 }),
    ...cutHands(bones, { colour: SKIN }),
    ...cutFace(bones, { ...FACE, shade: '#ab7452', size: CUT_HEAD }, now),
    cutMoustache(bones, { colour: '#4a3428', size: CUT_HEAD }),
    combedHair(bones, { colour: '#4a3428', strands: '#33241c', size: CUT_HEAD, cut: true }),
    locks(bones, { colour: '#4a3428', size: CUT_HEAD, at: [[[3, 17, 7], [7, 14, 9], 2]] }),
    ...bowler(bones, { colour: '#3f3a4a', band: '#8a4f5f', size: CUT_HEAD, cut: true }),
  ],
};

const COB = {
  coat: '#8d6a4c',
  mane: '#3f3128',
  nose: '#5e4634',
  hoof: '#33291f',
  hair: '#d8cdb8',
  eyes: '#20160e',
  blanket: '#6d8fa6',
  stripe: '#e2b83c',
  leather: '#5a4636',
};
const { blanket: _none, ...BARE } = COB;
const cob = (step?: number, look: Parameters<typeof horse>[0] = COB) => {
  const made = horse(look, step === undefined ? {} : horseWalks(step));
  return beastly([...made.parts, reins(made, undefined, COB.leather)], made.body);
};
const steps = [0, 1, 2, 3];
/** Animals, as `beastFigure` wants them. */
export const cobFigure = {
  tall: 400,
  high: 200,
  positions: { rest: () => cob(), ...Object.fromEntries(steps.map((i) => [`walk-${i + 1}`, () => cob(i)])) },
  reach: { left: 150, right: 150, up: 222, down: 26 },
  deep: 130,
  walk: { steps: 4, ms: 1200, stride: 84 },
};
/** The same one, who first carries nothing, and then a saddle on a blanket, standing and going. */
export const saddledFigure = {
  ...cobFigure,
  positions: { rest: () => cob(undefined, BARE), saddled: () => cob(), goes: () => cob(1) },
  walk: undefined,
  moves: { saddled: { ms: 1000, shows: ['saddled'] }, goes: { ms: 1000, shows: ['goes'] } },
};
const PLUMAGE = { body: '#b9b2a2', wings: '#7f796b', comb: '#c2503a', legs: '#e2b83c' };
export const henFigure = {
  tall: 160,
  high: 42,
  positions: {
    rest: () => hen(PLUMAGE),
    ...Object.fromEntries(steps.map((step) => [`walk-${step + 1}`, () => hen(PLUMAGE, { step })])),
    pecks: () => hen(PLUMAGE, { pecks: true }),
  },
  reach: { left: 32, right: 32, up: 48, down: 8 },
  walk: { steps: 4, ms: 500, stride: 18 },
  moves: { pecks: { ms: 800, shows: ['pecks'] } },
};
