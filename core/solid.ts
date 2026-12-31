/**
 * Shapes with a body. Each one is told by how far a point is from it, and less than nothing is inside. Shapes that are told
 * like this can be melted together, cut and grown with a line of arithmetic, and whoever looks along a ray finds them without
 * any triangles. Only numbers here, no screen.
 *
 * How the distances are worked out and melted together: https://iquilezles.org/articles/distfunctions/
 */

/** x goes to the left hand of somebody who looks at us, which is to our right. y goes up, and z towards us. */
export type Vec = readonly [x: number, y: number, z: number];
/** How far the point is from the shape. */
export type Solid = (x: number, y: number, z: number) => number;
/** Where the three directions of something that has been turned go. */
export type Turn = readonly [x: Vec, y: Vec, z: Vec];
/** The place of a bone, and how it is turned. What hangs on it is told as seen from it. */
export interface Frame {
  at: Vec;
  turn: Turn;
}

export const plus = (a: Vec, b: Vec, times = 1): Vec => [
  a[0] + b[0] * times,
  a[1] + b[1] * times,
  a[2] + b[2] * times,
];
export const minus = (a: Vec, b: Vec): Vec => plus(a, b, -1);
export const times = (a: Vec, by: number): Vec => [a[0] * by, a[1] * by, a[2] * by];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const long = (a: Vec): number => Math.hypot(...a);
export const unit = (a: Vec): Vec => times(a, 1 / Math.max(long(a), 1e-6));
/** Between two points: 0 is the first one, and 1 the second. */
export const between = (a: Vec, b: Vec, part: number): Vec => plus(a, minus(b, a), part);

const angle = (degrees: number) => (degrees * Math.PI) / 180;
export const UPRIGHT: Turn = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
/** Turned forward: what is above goes towards where it looks. */
export const bowed = (degrees: number): Turn => {
  const [c, s] = [Math.cos(angle(degrees)), Math.sin(angle(degrees))];
  return [
    [1, 0, 0],
    [0, c, s],
    [0, -s, c],
  ];
};
/** Turned round where it stands, towards its own left. */
export const swung = (degrees: number): Turn => {
  const [c, s] = [Math.cos(angle(degrees)), Math.sin(angle(degrees))];
  return [
    [c, 0, -s],
    [0, 1, 0],
    [s, 0, c],
  ];
};
/** A direction that is told as seen from something turned, as it is seen from outside. */
export const out = ([x, y, z]: Turn, of: Vec): Vec => plus(plus(times(x, of[0]), y, of[1]), z, of[2]);
/** First turned like `first`, and that turned like `then`. */
export const both = (then: Turn, first: Turn): Turn => [
  out(then, first[0]),
  out(then, first[1]),
  out(then, first[2]),
];
/** A point that is told as seen from a bone, as it is seen from outside. */
export const from = ({ at, turn }: Frame, point: Vec): Vec => plus(at, out(turn, point));
/** The other way round. */
export const seenFrom = ({ at, turn }: Frame, point: Vec): Vec => {
  const far = minus(point, at);
  return [dot(far, turn[0]), dot(far, turn[1]), dot(far, turn[2])];
};

/** A limb from one point to another, with round ends, as thick as is told at each of them. */
export function cone([ax, ay, az]: Vec, b: Vec, thick: number, end = thick): Solid {
  const dx = b[0] - ax;
  const dy = b[1] - ay;
  const dz = b[2] - az;
  const by = 1 / Math.max(dx * dx + dy * dy + dz * dz, 1e-6);
  return (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    const t = Math.min(Math.max((px * dx + py * dy + pz * dz) * by, 0), 1);
    const qx = px - dx * t;
    const qy = py - dy * t;
    const qz = pz - dz * t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - (thick + (end - thick) * t);
  };
}

/** An egg, with how far it reaches in each direction. */
export function egg([cx, cy, cz]: Vec, [rx, ry, rz]: Vec): Solid {
  return (x, y, z) => {
    const px = (x - cx) / rx;
    const py = (y - cy) / ry;
    const pz = (z - cz) / rz;
    const far = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px / rx;
    const qy = py / ry;
    const qz = pz / rz;
    return (far * (far - 1)) / Math.max(Math.sqrt(qx * qx + qy * qy + qz * qz), 1e-6);
  };
}

/** A box with round edges, told by the half of each side. */
export function block([hx, hy, hz]: Vec, round = 0.5): Solid {
  return (x, y, z) => {
    const kx = Math.abs(x) - hx + round;
    const ky = Math.abs(y) - hy + round;
    const kz = Math.abs(z) - hz + round;
    const mx = Math.max(kx, 0);
    const my = Math.max(ky, 0);
    const mz = Math.max(kz, 0);
    return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(kx, ky, kz), 0) - round;
  };
}

/** A shape made larger or smaller, seen from its own middle. */
export const scaled =
  (by: number, solid: Solid): Solid =>
  (x, y, z) =>
    by * solid(x / by, y / by, z / by);

/** Everything that lies behind a wall through a point. `way` is to where the wall looks. */
export function behind([ax, ay, az]: Vec, way: Vec): Solid {
  const [wx, wy, wz] = unit(way);
  return (x, y, z) => (x - ax) * wx + (y - ay) * wy + (z - az) * wz;
}

/** Two distances melted into one, as clay is. `soft` is how wide the place is where they meet. */
export const melted = (a: number, b: number, soft: number): number => {
  const h = Math.min(Math.max(0.5 + (0.5 * (b - a)) / soft, 0), 1);
  return b * (1 - h) + a * h - soft * h * (1 - h);
};
/** Shapes melted together, one after the other. */
export const melt =
  (soft: number, first: Solid, ...rest: Solid[]): Solid =>
  (x, y, z) => {
    let far = first(x, y, z);
    for (const one of rest) far = melted(far, one(x, y, z), soft);
    return far;
  };
/** All of them. */
export const joined =
  (...all: Solid[]): Solid =>
  (x, y, z) => {
    let far = 1e6;
    for (const one of all) far = Math.min(far, one(x, y, z));
    return far;
  };
/** Only where all of them are. */
export const shared =
  (...all: Solid[]): Solid =>
  (x, y, z) => {
    let far = -1e6;
    for (const one of all) far = Math.max(far, one(x, y, z));
    return far;
  };
/** What is left of a shape when another one is taken out of it. */
export const without =
  (one: Solid, hole: Solid): Solid =>
  (x, y, z) =>
    Math.max(one(x, y, z), -hole(x, y, z));
/** A shape that is told as seen from a bone. */
export function on({ at: [ax, ay, az], turn }: Frame, solid: Solid): Solid {
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = turn;
  return (x, y, z) => {
    const px = x - ax;
    const py = y - ay;
    const pz = z - az;
    return solid(px * xx + py * xy + pz * xz, px * yx + py * yy + pz * yz, px * zx + py * zy + pz * zz);
  };
}
/** The same on both sides: what is told is told for the left one. */
export const mirrored =
  (solid: Solid): Solid =>
  (x, y, z) =>
    solid(Math.abs(x), y, z);
