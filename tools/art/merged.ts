import type { ArtPlan } from '../../view/art-plan';
import type { Cut } from '../../view/painted';

/** What can be cut by itself: a figure, a sheet of parts, a place, and all carried things together. */
export const namesIn = ({ films, sheets, places, items }: ArtPlan): string[] => [
  ...new Set([
    ...Object.keys(films ?? {}),
    ...Object.keys(sheets ?? {}),
    ...Object.keys(places ?? {}),
    ...(items ? ['items'] : []),
  ]),
];

/** What was cut before, with what has been cut anew under these names. */
export function merged(plan: ArtPlan, before: Cut, now: Cut, names: readonly string[]): Cut {
  const isNew = (sheet: string) =>
    names.some(
      (name) =>
        plan.sheets?.[name] &&
        (sheet === name || /^-\d+$/.test(sheet.slice(name.length))) &&
        sheet.startsWith(name),
    );
  const looked = new Set(
    names.flatMap((name) => [
      ...(plan.places?.[name] ? [`place-${name}`] : []),
      ...Object.keys(plan.places?.[name]?.things ?? {}).map((id) => `thing-${name}-${id}`),
      ...(name === 'items' ? Object.keys(plan.items ?? {}).map((id) => `item-${id}`) : []),
    ]),
  );
  const open = [...(before.open ?? []).filter((one) => !looked.has(one)), ...(now.open ?? [])];
  const items = names.includes('items') ? now.items : before.items;
  const films = { ...before.films, ...now.films };
  return {
    sheets: {
      ...Object.fromEntries(Object.entries(before.sheets).filter(([name]) => !isNew(name))),
      ...now.sheets,
    },
    places: { ...before.places, ...now.places },
    ...(items && { items }),
    ...(Object.keys(films).length > 0 && { films }),
    ...(open.length > 0 && { open }),
  };
}
