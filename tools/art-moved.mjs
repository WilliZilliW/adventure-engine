/**
 * The things of a place are painted on numbered sheets, and one more thing in the plan can give the others another number. A
 * painting that is there already would then be cut as something else, and nobody would see it before the game shows a hat where
 * a pie was. So `sources` tells which paintings have to get a new name. `before` and `after` are the lists of what is asked for,
 * and `painted` the names of the paintings that are there. Whatever was only told in other words is not among them.
 */
export function movedSheets(before, after, painted) {
  const now = new Map(after.map(({ out, prompt }) => [out, prompt]));
  return before.flatMap(({ out, prompt }) => {
    if (!painted.includes(out) || now.get(out) === prompt) return [];
    const to = after.find((one) => one.prompt === prompt && one.out !== out);
    return to ? [{ from: out, to: to.out }] : [];
  });
}
