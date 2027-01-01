import { describe, expect, it } from 'vitest';
import { bendOf } from '../view/stage';

const STAGE = { yaw: 0.08, lean: 60, seed: 1.4 };

describe('a stage', () => {
  it('leaves a place as it is without being told anything else', () => {
    const [x, y] = bendOf({ lean: 0, tilt: 0 })(700, 420);
    expect(x).toBeCloseTo(700);
    expect(y).toBeCloseTo(420);
  });

  it('is nearer on the side that it is turned to', () => {
    const bend = bendOf({ yaw: 0.08, lean: 0, tilt: 0 });
    // What is level in front of us goes down to the right below the eye, and up above it.
    expect(bend(1800, 640)[1]).toBeGreaterThan(bend(120, 640)[1] + 50);
    expect(bend(1800, 60)[1]).toBeLessThan(bend(120, 60)[1]);
    expect(bend(960, 640)).toEqual([960, 640]);
  });

  it('has nothing upright on its wall, and leaves the floor where people stand', () => {
    const bend = bendOf(STAGE);
    const leans = [200, 500, 900, 1300, 1700].map((x) => {
      const [[top], [foot]] = [bend(x, 100), bend(x, 640)];
      return Math.abs(top - foot);
    });
    expect(Math.max(...leans)).toBeGreaterThan(30);
    const plain = bendOf({ ...STAGE, lean: 0 });
    for (const x of [200, 900, 1700]) expect(bend(x, 640)[0]).toBeCloseTo(plain(x, 640)[0]);
  });

  it('never lets an edge of the picture come into it', () => {
    for (const seed of [0, 1, 2, 3, 4, 5])
      for (const yaw of [-0.08, 0, 0.08]) {
        const bend = bendOf({ yaw, lean: 62, seed });
        for (let i = 0; i <= 20; i++) {
          expect(bend(0, i * 54)[0]).toBeLessThan(0);
          expect(bend(1920, i * 54)[0]).toBeGreaterThan(1920);
          expect(bend(i * 96, 0)[1]).toBeLessThan(0);
          expect(bend(i * 96, 1080)[1]).toBeGreaterThan(1080);
        }
      }
  });
});
