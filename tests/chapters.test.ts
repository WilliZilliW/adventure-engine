import { describe, expect, it } from 'vitest';
import { chapterOf, chaptersOf, explore, exploreChapter, seamsOf } from '../core/explore';
import { review } from '../core/review';
import { perform, situation } from '../core/rules';
import { sealed, unsealed } from '../core/save';
import type { Action, GameDef, HotspotDef, Turn } from '../core/types';

/** In the first chapter ten bells can be rung, and one goes up. In the second ten more, and one goes out. */
type F = { rung: string; out: boolean };
const spot = (id: string, view: string, click: HotspotDef<F>['click']): HotspotDef<F> => ({
  id,
  view,
  area: { x: 0, y: 0, w: 100, h: 100 },
  label: id,
  kind: 'act',
  click,
});
const ring = (bell: string) => (t: Turn<F>) => {
  if (!t.state.flags.rung.includes(bell)) t.set({ rung: [...t.state.flags.rung, bell].sort().join('') });
  t.say(`${bell}!`);
};
const game = (up: (t: Turn<F>) => void): GameDef<F> => ({
  id: 'chapters',
  version: 1,
  start: () => ({ view: 'cellar', variant: 'day', flags: { rung: '', out: false } }),
  over: ({ flags }) => flags.out,
  chapters: ['tower'],
  situations: {
    tower: { view: 'tower', variant: 'night', items: ['lamp'], notes: ['dark'] },
    'late in the tower': { chapter: 'tower', view: 'tower', flags: { rung: 'xyz' } },
  },
  hotspots: [
    ...[...'abcdefgh'].map((bell) => spot(bell, 'cellar', ring(bell))),
    spot('key', 'cellar', (t) => {
      t.give('key');
      t.note('dark');
      t.say('A key.');
    }),
    spot('stairs', 'cellar', up),
    ...[...'stuvwxyz'].map((bell) => spot(bell, 'tower', ring(bell))),
    spot('way', 'tower', (t) => {
      t.set({ out: true });
      t.say('Out!');
    }),
  ],
  items: {
    key: { name: 'key', look: (t) => t.say('The key.') },
    lamp: { name: 'lamp', look: (t) => t.say('The lamp.') },
  },
  notes: { dark: { label: 'the dark' }, cold: { label: 'the cold' } },
  hints: [],
  useAnything: (t) => t.say('It stays as it is.'),
});
const plain = game((t) => {
  t.begin('tower');
  t.say('Up!');
});
const click = (hotspot: string): Action => ({ type: 'click', hotspot });

describe('a new chapter', () => {
  const before = [click('a'), click('key')].reduce(
    (state, action) => perform(plain, state, action).state,
    chaptersOf(plain)[0]?.from ?? situation(plain, 'tower'),
  );
  const after = perform(plain, before, click('stairs')).state;

  it('begins as its situation tells, whatever was done before', () => {
    expect(after).toMatchObject({ view: 'tower', variant: 'night', chapter: 'tower', items: ['lamp'] });
    expect(after.flags).toEqual({ rung: '', out: false });
    expect(after.had).toEqual(['lamp']);
  });

  it('leaves what the player has found out', () => {
    expect(before.notes).toEqual(['dark']);
    const cold = { ...before, notes: ['cold'] };
    expect(perform(plain, cold, click('stairs')).state.notes).toEqual(['cold', 'dark']);
  });

  it('is remembered in a saved game, and unknown to one from before', () => {
    expect(unsealed(plain, sealed(plain, after))?.chapter).toBe('tower');
    const { chapter, ...old } = after;
    expect(unsealed(plain, sealed(plain, old as typeof after))?.chapter).toBeNull();
  });

  it('has to be one of those that the game names', () => {
    const wrong = game((t) => t.begin('attic'));
    expect(() => perform(wrong, before, click('stairs'))).toThrow('Unknown chapter: attic');
  });
});

describe('the tools', () => {
  it('try one chapter after another, and not everything with everything', () => {
    const [first, second, ...more] = chaptersOf(plain);
    if (!first || !second) throw new Error('There are two');
    expect([first.name, second.name, more.length]).toEqual(['beginning', 'tower', 0]);
    const [one, two] = [exploreChapter(plain, first), exploreChapter(plain, second)];
    expect([one.deadEnds, two.deadEnds]).toEqual([[], []]);
    expect(one.visited.every(({ view, chapter }) => (view === 'tower') === (chapter !== null))).toBe(true);
    expect([seamsOf(plain, first, one), seamsOf(plain, second, two)]).toEqual([[], []]);
    // They meet in a single state, so the whole is their sum too.
    expect(explore(plain).states).toBe(one.states + two.states - 1);
  });

  it('know to which chapter a state belongs, also in the middle of it', () => {
    expect(chapterOf(plain, situation(plain, 'late in the tower')).name).toBe('tower');
  });

  it('read all of them', () => {
    const found = review(plain);
    expect(found.faults).toEqual(['never found out: cold']);
    expect(found.shortest).toBe(2);
    expect(Object.keys(found.charts)).toEqual(['beginning', 'tower']);
  });

  it('see when the next chapter begins otherwise than it is tried', () => {
    const more = game((t) => {
      t.note('cold');
      t.begin('tower');
    });
    const later = game((t) => {
      t.begin('tower');
      t.give('key');
    });
    expect(review(more).faults).toEqual(['beginning: tower begins with more notes than its situation: cold']);
    expect(review(later).faults).toContain(
      'beginning: something happens after tower has begun and before the player can do anything',
    );
  });
});
