import type { ArtPlan, Job } from '../../view/art-plan';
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

/** Whose picture it is: `paintings/film-ann-other-2.webp` belongs to `ann`, unless there is an `ann-other`. */
function ownerOf(plan: ArtPlan, out: string): string | undefined {
  const [, kind, rest] = out.match(/(place|things|items|sheet|film)-([^/]*)\.\w+$/) ?? [];
  if (!kind || !rest) return undefined;
  if (kind === 'items') return 'items';
  const all = { place: plan.places, things: plan.places, sheet: plan.sheets, film: plan.films }[kind] ?? {};
  return Object.keys(all)
    .filter((name) => rest === name || rest.startsWith(`${name}-`))
    .sort((a, b) => b.length - a.length)[0];
}

/** What was asked of the painter before, with what is asked anew under these names, in the order that it had. */
export function mergedJobs(plan: ArtPlan, before: Job[], now: Job[], names: readonly string[]): Job[] {
  const anew = new Map(now.map((job) => [job.out, job]));
  const stay = before.flatMap((job) => {
    const fresh = anew.get(job.out);
    anew.delete(job.out);
    const owner = ownerOf(plan, job.out);
    // Whatever is not in the plan any more goes too.
    return fresh ? [fresh] : owner === undefined || names.includes(owner) ? [] : [job];
  });
  return [...stay, ...anew.values()];
}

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
