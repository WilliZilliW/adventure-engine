import { BEASTS, beast } from '../../core/animals';
import { bothWays } from '../../core/body';
import type { ArtPlan } from '../../view/art-plan';
import { beastFigure } from '../../view/doll';
import { dressed, plain } from '../../view/plain';
import { plan as both } from './art-both-plan';
import { saddledFigure } from './doll';

const ben = both.figures?.ben as NonNullable<ArtPlan['figures']>[string];
const { walk: _none, ...cob } = saddledFigure;
/** A horse that carries a saddle in some positions, one who does nothing but stand, and an animal much longer than it is high. */
export const plan: ArtPlan = {
  ...both,
  figures: {
    cob: beastFigure({ ...cob, sides: [], tall: 300, density: 1 }),
    joe: ben,
    pup: dressed(
      bothWays(beast({ ...BEASTS.pig, tall: 60 })),
      plain({ skin: '#8a6a4c', coat: '#8a6a4c' }),
      2,
    ),
  },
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
    pup: { words: 'A long low animal.', bare: true, each: 2 },
  },
};
