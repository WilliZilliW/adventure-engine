import { type DollOf, posed } from '../../core/doll';
import { cap, HAT, hat } from '../../core/doll-hats';
import { cheers, hugsTheKnees, sitsInSkirts } from '../../core/doll-stances';
import { standIn } from '../../view/doll-place';
import { porter, weaver } from './doll';

const wears = (doll: DollOf, what: typeof cap | typeof hat, colour: string): DollOf => ({
  ...doll,
  dressed: (bones, now) => [...doll.dressed(bones, now), ...what(bones, colour)],
});
const STRAW = '#e2b83c';
/** Where the ground is under each of them. The nearer ones are larger, and one column shows a hat without the head. */
export const ONLOOKERS: Record<string, [x: number, y: number]> = {
  hugs: [150, 300],
  skirts: [450, 300],
  bare: [750, 300],
  hatted: [1050, 300],
  hat: [1350, 300],
  both: [150, 700],
  one: [450, 700],
  claps: [750, 700],
  fist: [1050, 700],
};
export function onlookers(ctx: CanvasRenderingContext2D): void {
  const at = (name: string) => {
    const [x, y] = ONLOOKERS[name] as [number, number];
    return { x, y, by: y > 400 ? 1.6 : 1.4 };
  };
  const hatted = () => posed(wears(porter, hat, STRAW), hugsTheKnees(1));
  standIn(ctx, 'hugs', () => posed(wears(porter, cap, '#8a4f5f'), hugsTheKnees(1)), at('hugs'));
  standIn(ctx, 'skirts', () => posed(weaver, sitsInSkirts(0.97)), at('skirts'));
  standIn(ctx, 'bare', () => posed(porter, hugsTheKnees(1)), at('bare'));
  standIn(ctx, 'hatted', hatted, at('hatted'));
  standIn(ctx, 'hat', hatted, { ...at('hat'), only: (part) => HAT.includes(part) });
  for (const how of ['both', 'one', 'claps', 'fist'] as const)
    standIn(ctx, how, () => posed(porter, cheers(porter.build, how), { mouth: 'a' }), at(how));
}
