import { type Build, CHILD, type DollOf } from '../../core/doll';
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
