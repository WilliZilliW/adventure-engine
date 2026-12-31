import type { ArtPlan } from '../../view/art-plan';
import { plan as both } from './art-both-plan';

const ben = both.figures?.ben as NonNullable<ArtPlan['figures']>[string];
/** One who is painted with the finished figure on a picture of its own, and one who does nothing but stand. */
export const plan: ArtPlan = {
  ...both,
  figures: { ben, joe: ben },
  films: {
    ben: { words: 'Ben.', moves: { points: 1 }, each: 1, apart: true },
    joe: { words: 'Joe.', each: 2 },
  },
};
