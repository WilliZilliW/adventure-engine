import type { ArtPlan } from '../../view/art-plan';
import { plan as both } from './art-both-plan';

/** The same figure with its positions a few at a time beside the finished one, as somebody with a doll is painted. */
export const plan: ArtPlan = {
  ...both,
  films: { ben: { words: 'Ben.', moves: { points: 1 }, sides: { front: 2 }, each: 2 } },
};
