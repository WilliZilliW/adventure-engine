import { expect, it } from 'vitest';
import { explore } from '../core/explore';
import { textsOf, untranslated } from '../core/texts';
import { hardToHit } from '../view/targets';
import { FINNISH, theatre } from './room/theatre';

const { visited, deadEnds, silent, texts, papers, rewards } = explore(theatre, ({ flags }) => flags.shown);

it('the theatre has no dead ends, and an answer to everything', () => {
  expect([deadEnds, silent]).toEqual([[], []]);
  expect(hardToHit(theatre, visited)).toEqual([]);
  expect([papers.size, rewards.size]).toEqual([1, 2]);
});

it('every text of the theatre is there in the other language, and no more', () => {
  const all = textsOf(theatre, visited, texts);
  expect(untranslated(FINNISH, all)).toEqual([]);
  expect(untranslated({}, all)).toHaveLength(Object.keys(FINNISH).length);
});
