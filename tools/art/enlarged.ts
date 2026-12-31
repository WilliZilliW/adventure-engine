export type Bounds = [x: number, y: number, w: number, h: number];

/** The smallest rectangle round all of them. */
export function roundAll(boxes: Bounds[]): Bounds {
  const [x, y] = [Math.min(...boxes.map(([x]) => x)), Math.min(...boxes.map(([, y]) => y))];
  return [
    x,
    y,
    Math.max(...boxes.map(([left, , w]) => left + w)) - x,
    Math.max(...boxes.map(([, top, , h]) => top + h)) - y,
  ];
}

/**
 * The part of a place that is seen on a sheet on which everything is `by` times as large, with these things in the middle of
 * it. It never goes over the edge of the place. Nothing if they and `room` round them are too large for one sheet.
 */
export function partWith(
  boxes: Bounds[],
  [w, h]: [w: number, h: number],
  by: number,
  room: number,
): Bounds | undefined {
  const [x, y, wide, high] = roundAll(boxes);
  const [across, down] = [w / by, h / by];
  if (by !== 1 && (wide + 2 * room > across || high + 2 * room > down)) return undefined;
  const within = (at: number, most: number) => Math.min(Math.max(at, 0), most);
  return [
    within(x + wide / 2 - across / 2, w - across),
    within(y + high / 2 - down / 2, h - down),
    across,
    down,
  ];
}

/** What is asked of a sheet for one thing: where it is, how many times larger it is painted, and whether it is on its own. */
export interface Wanted {
  box: Bounds;
  by?: number;
  alone?: boolean;
}

/**
 * Which things share a sheet, on as few as it takes, and the part of the place that each sheet shows. Two that are in the
 * same spot, such as an open door and a shut one, never share one. First comes what is as large as it is drawn, then what is
 * enlarged, only with others that are as much enlarged and so near that the sheet shows them all, and last what is alone.
 */
export function shareOut<Id>(
  things: [id: Id, thing: Wanted][],
  size: [w: number, h: number],
  room: number,
): { ids: Id[]; view: Bounds }[] {
  const late = ({ by = 1, alone }: Wanted) => (alone ? 2 : by === 1 ? 0 : 1);
  const sheets: { ids: Id[]; boxes: Bounds[]; by: number; alone: boolean }[] = [];
  for (const [id, { box, by = 1, alone = false }] of [...things].sort(([, a], [, b]) => late(a) - late(b))) {
    if (!partWith([box], size, by, room))
      throw new Error(`The thing ${id} does not fit on a sheet when it is ${by} times as large`);
    const apart = ([x, y, w, h]: Bounds) =>
      box[0] > x + w + room * 2 ||
      x > box[0] + box[2] + room * 2 ||
      box[1] > y + h + room * 2 ||
      y > box[1] + box[3] + room * 2;
    const sheet = sheets.find(
      (other) =>
        !alone &&
        !other.alone &&
        other.by === by &&
        other.boxes.every(apart) &&
        partWith([...other.boxes, box], size, by, room),
    );
    if (sheet) {
      sheet.ids.push(id);
      sheet.boxes.push(box);
    } else sheets.push({ ids: [id], boxes: [box], by, alone });
  }
  return sheets.map(({ ids, boxes, by }) => ({ ids, view: partWith(boxes, size, by, room) as Bounds }));
}
