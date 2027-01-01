import type { ArtPlan } from '../../view/art-plan';
import { dollFigure } from '../../view/doll';
import { broker } from './doll';

/** Somebody who goes into the game as he is drawn, without a painter. */
export const plan: ArtPlan = {
  style: 'Cut out of paper.',
  folder: 'tests/room/art',
  out: 'tests/room/art/out',
  cut: 'tests/room/art/cut.json',
  figures: {
    broker: dollFigure({
      ...broker,
      tall: 240,
      density: 1,

      drawn: { ink: 'own', outline: 'inside', shade: { from: [-0.62, 0.55, 0.56], keeps: 0.7, under: 0.34 } },
    }),
  },
  drawn: {
    broker: { density: 1, moves: { walk: 8 }, moods: ['cross'], mouths: ['a', 'o'], sides: { front: 2 } },
  },
};
