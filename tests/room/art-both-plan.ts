import { bothWays } from '../../core/body';
import { person } from '../../core/person';
import type { ArtPlan } from '../../view/art-plan';
import { type DrawBone, dressed, plain } from '../../view/plain';

const coat = plain({ skin: '#d8a27a', coat: '#3f6b7a', legs: '#5a4632' });
/** A yellow pocket on the right hip. Of whoever looks to the left one sees the other hip, and this one only at the front edge. */
const pocketed: DrawBone = (ctx, bone, shows, view, other) => {
  coat(ctx, bone, shows, view, other);
  if (bone.id !== 'body' || view === 'back') return;
  const { w, h } = bone.box;
  const [left, wide] = other ? [0.78, 0.14] : view === 'front' ? [0.14, 0.3] : [0.36, 0.3];
  ctx.fillStyle = '#c4b450';
  ctx.fillRect(w * left, h * 0.56, w * wide, h * 0.2);
};

/** Somebody who is painted as they look to the right, and once more as they look to the left. */
export const plan: ArtPlan = {
  folder: 'tests/room/art',
  out: 'tests/room/art/out',
  cut: 'tests/room/art/cut.json',
  style: 'a painting',
  figures: { ben: dressed(bothWays(person({ heads: 5 })), pocketed, 2) },
  films: { ben: { words: 'Ben.', moves: { points: 1 }, sides: { front: 2 }, mouths: ['a'] } },
};
