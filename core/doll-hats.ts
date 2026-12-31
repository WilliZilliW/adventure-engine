/**
 * What a doll wears on its head besides the linen cap of `doll-grown.ts`. The hair under it needs nothing. Each is made of parts
 * of its own, so that a place can show the hat without the head (`only` of `standIn` in `view/doll-place.ts`): then two people
 * can change their hats, and are not painted again.
 */
import type { Bones, DollPart } from './doll';
import { egg, on, type Solid, scaled, shared } from './solid';

const worn = ({ head }: Bones, id: string, colour: string, solid: Solid, size = 1): DollPart => ({
  id,
  head: true,
  colour,
  solid: on(head, scaled(size, solid)),
  frame: head,
});
/** A hat with a round crown and a brim all round it: of straw, or of felt. */
export const hat = (
  bones: Bones,
  colour: string,
  { brim = 17, band = '#8d6d45', size = 1 } = {},
): DollPart[] => {
  const crown = shared(egg([0, 18, -1.4], [10.2, 10, 11]), (_x, y) => 18 - y);
  return [
    worn(bones, 'brim', colour, egg([0, 18.6, -1.4], [brim, 1.3, brim + 0.6]), size),
    worn(bones, 'crown', colour, crown, size),
    worn(
      bones,
      'hatband',
      band,
      shared(
        (x, y, z) => crown(x, y, z) - 0.5,
        (_x, y) => Math.abs(y - 20.6) - 1.1,
      ),
      size,
    ),
  ];
};
/** A soft cap of cloth with a rolled edge. */
export const cap = (bones: Bones, colour: string, size = 1): DollPart[] => {
  const soft = egg([0.6, 21, -2], [11.6, 6.6, 12.2]);
  const edge = shared(egg([0, 18.6, -1.2], [10.6, 9, 11.4]), (_x, y) => Math.abs(y - 18.4) - 1.7);
  return [
    worn(
      bones,
      'cap',
      colour,
      shared(soft, (_x, y) => 18.4 - y),
      size,
    ),
    worn(bones, 'capedge', colour, edge, size),
  ];
};
/** The parts of a hat, for whoever wants only the hat. */
export const HAT = ['brim', 'crown', 'hatband'];
export const CAP = ['cap', 'capedge'];
