import type { ArtPlan } from '../../view/art-plan';
import { beastFigure } from '../../view/doll';
import { plan as both } from './art-both-plan';
import { saddledFigure } from './doll';

const ben = both.figures?.ben as NonNullable<ArtPlan['figures']>[string];
const { walk: _none, ...cob } = saddledFigure;
/** A horse that carries a saddle in some positions, and one who does nothing but stand. */
export const plan: ArtPlan = {
  ...both,
  figures: { cob: beastFigure({ ...cob, sides: [], tall: 300, density: 1 }), joe: ben },
  films: {
    cob: {
      words: 'A horse.',
      bare: true,
      each: 1,
      wide: true,
      moves: { saddled: 1, goes: 1 },
      dressed: { saddled: { over: 'rest', words: 'a blue blanket under a brown saddle', also: ['goes'] } },
    },
    joe: { words: 'Joe.', each: 2 },
  },
};
