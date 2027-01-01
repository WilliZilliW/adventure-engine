import { bothWays } from '../../core/body';
import { person } from '../../core/person';
import type { ArtPlan } from '../../view/art-plan';
import { dressed, plain } from '../../view/plain';
import { plan as both } from './art-both-plan';

/** Ben, and the same Ben in another coat, who has the head of the first one. */
export const plan: ArtPlan = {
  ...both,
  figures: {
    ben: dressed(
      bothWays(person({ heads: 5 })),
      plain({ skin: '#d8a27a', coat: '#3f6b7a', legs: '#5a4632' }),
      2,
    ),
    tim: dressed(
      bothWays(person({ heads: 5 })),
      plain({ skin: '#d8a27a', coat: '#a03c34', legs: '#5a4632' }),
      2,
    ),
  },
  films: {
    ben: { words: 'Ben.', mouths: ['a'] },
    tim: { words: 'Ben in a red coat.', mouths: ['a'], headOf: 'ben', moves: { points: 1 } },
  },
};
