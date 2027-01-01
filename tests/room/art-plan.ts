import { person } from '../../core/person';
import type { ArtPlan } from '../../view/art-plan';
import type { Paint } from '../../view/look';
import { dressed, plain } from '../../view/plain';

const rect =
  (colour: string, x: number, y: number, w: number, h: number): Paint =>
  (ctx) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w, h);
  };
const table = [rect('#6b4a2c', 500, 700, 900, 60), rect('#5a3d24', 560, 760, 60, 240)];

/** A room with a table in front of it and somebody in it, for trying out `tools/art.mjs`. */
export const plan: ArtPlan = {
  folder: 'tests/room/art',
  out: 'tests/room/art/out',
  cut: 'tests/room/art/cut.json',
  style: 'a painting',
  bleed: [48, 32],
  figures: {
    ann: dressed(person({ heads: 5 }), plain({ skin: '#d8a27a', coat: '#7a3b4b', legs: '#39465e' }), 2),
  },
  sheets: { ann: { who: ['ann'], words: 'Ann, in parts.' } },
  films: { ann: { words: 'Ann.', moves: { walk: 4 }, moods: ['cross'], mouths: ['a'] } },
  items: {
    key: { words: 'a key', paint: [rect('#b08d3c', 80, 20, 30, 160), rect('#b08d3c', 110, 150, 40, 30)] },
    bag: { words: 'a bag', paint: [rect('#5c4a2f', 20, 60, 160, 120)] },
    lamp: { words: 'a lamp', paint: [rect('#e8d9a0', 32, 10, 136, 180)] },
  },
  // The lamp on the wall is the one that one can carry.
  pairs: { lamp: [{ place: 'hall', box: [1400, 150, 290, 220], things: ['lamp'] }, 'lamp'] },
  places: {
    hall: {
      words: 'A hall.',
      metre: { eye: 400, at: [900, 250] },
      draw: [rect('#c9b48c', 0, 0, 1920, 760), rect('#8a6c46', 0, 760, 1920, 320)],
      layers: [{ id: 'table', foot: 1000, paint: table }],
      // An open door is where the shut one is, so they are in two pictures.
      things: {
        shut: { words: 'a shut door', paint: [rect('#7a4a24', 200, 360, 200, 400)] },
        open: { words: 'an open door', paint: [rect('#1c1510', 200, 360, 200, 400)] },
        lamp: { words: 'a lamp', paint: [rect('#e8d9a0', 1500, 200, 90, 120)] },
        // Far too small for a painter on a sheet of the whole hall, so it gets one of its own, four times as large.
        mouse: { words: 'a small mouse', paint: [rect('#2f3f8c', 1000, 640, 40, 24)], enlarged: 4 },
        // It would fit beside the lamp, and is on a sheet of its own all the same.
        tub: {
          words: 'a tub',
          paint: [rect('#5d7a4a', 1500, 860, 300, 80)],
          alone: true,
          foot: 940,
          keep: 1,
        },
        // Nobody has agreed to its drawing yet.
        cat: { words: 'a sleeping cat', paint: [rect('#4a4a52', 1200, 640, 120, 60)], waits: true },
      },
    },
    // The same hall by night, with a chest that was not there by day, and the wide light of a lantern on the wall.
    'hall-night': {
      words: 'A hall by night.',
      draw: [
        rect('#2c3350', 0, 0, 1920, 760),
        rect('#1c2036', 0, 760, 1920, 320),
        rect('#8a3a2c', 300, 640, 260, 180),
        rect('#c89a48', 620, 100, 560, 400),
      ],
      after: { place: 'hall' },
    },
    // Later that night. Only the chest is new. The green cloth is not told of, so it is not drawn into the painting.
    'hall-late': {
      words: 'A hall late at night.',
      draw: [
        rect('#2c3350', 0, 0, 1920, 760),
        rect('#1c2036', 0, 760, 1920, 320),
        rect('#8a3a2c', 300, 640, 260, 180),
        rect('#3fae4c', 1300, 560, 60, 60),
      ],
      after: { place: 'hall', anew: [rect('#000', 290, 630, 280, 200)], only: true },
    },
  },
};
