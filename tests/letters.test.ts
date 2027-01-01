import { expect, it } from 'vitest';
import { lettersOn } from '../tools/art/letters';
import { jobsOf } from '../view/art-plan';

const grey = (value: number, seen = 255) => [value, value, value, seen];

it('writes on a painting as strongly as on its drawing, and leaves the strokes of the painter', () => {
  // A pale sign with dark letters, painted in the shade; a dark slate with white ones; and a place where nothing is.
  const painting = Uint8ClampedArray.from([...grey(120), ...grey(100), ...grey(40), ...grey(90, 0)]);
  const blank = [...grey(240), ...grey(240), ...grey(30), ...grey(0, 0)];
  const spelt = [...grey(60), ...grey(240), ...grey(232), ...grey(50, 255)];
  expect(lettersOn(painting, spelt, blank)).toBe(true);
  expect([...painting]).toEqual([...grey(30), ...grey(100), ...grey(233), ...grey(90, 0)]);
});

it('has nothing to do where nothing is written', () => {
  const painting = Uint8ClampedArray.from(grey(120));
  expect(lettersOn(painting, grey(200), grey(200))).toBe(false);
  expect([...painting]).toEqual(grey(120));
});

it('asks the painter to leave signs blank only where there are any', () => {
  const place = { words: 'A street.', draw: [] };
  const [street, lane] = jobsOf(
    { folder: '', out: '', cut: '', style: 'a picture', places: { street: place, lane: place } },
    { blank: ['place-street'] },
  );
  expect(street?.prompt).toContain('stays blank');
  expect(lane?.prompt).not.toContain('blank');
});
