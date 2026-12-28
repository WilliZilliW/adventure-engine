import { gapsIn, type Texts } from './phrase';
import { hotspotsFor, pagesOf, talkOptions } from './rules';
import type { Flags, GameDef, GameState, Text } from './types';

/**
 * For the tables of other languages: every text of the rules of a game that the player can meet in these states. `spoken`
 * is `texts` of `explore`. What stands only in the `Presentation`, like the title and the journal, is not among them.
 */
export function textsOf<F extends Flags>(
  def: GameDef<F>,
  states: Iterable<Readonly<GameState<F>>>,
  spoken: Iterable<string> = [],
): Set<string> {
  const all = new Set(spoken);
  const always = [
    ...Object.values(def.verbs ?? {}).map(({ label }) => label),
    ...Object.values(def.containers ?? {}).map(({ label }) => label),
    ...Object.values(def.heroes ?? {}).map(({ name }) => name),
    ...Object.values(def.papers ?? {}).map(({ title }) => title),
    ...Object.values(def.rewards ?? {}).flatMap(({ title, text }) => [title, text]),
  ];
  for (const state of states) {
    const add = (text: Text<F> | undefined) => {
      if (text !== undefined) all.add(typeof text === 'function' ? text(state) : text);
    };
    for (const text of always) add(text);
    for (const { label, does } of hotspotsFor(def, state)) {
      add(label);
      add(does);
    }
    for (const item of state.items) add(def.items[item]?.name);
    for (const { text } of talkOptions(def, state)) add(text);
    for (const paper of Object.values(def.papers ?? {}))
      for (const { text, shows } of pagesOf(paper, state))
        for (const one of [text, shows]) if (one) all.add(one);
  }
  for (const { title, lines } of def.hints) for (const text of [title, ...lines]) all.add(text);
  all.delete('');
  return all;
}

/** For tests: what is missing or wrong in the table of a language. Must be empty before it is offered to players. */
export const untranslated = (texts: Texts, needed: Iterable<string>): string[] => gapsIn(texts, needed);
