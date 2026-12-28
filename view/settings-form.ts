import type { Settings } from '../core/settings';
import { el } from './dom';
import { WORDS, type Words } from './words';

type Numeric = 'volume' | 'ambience' | 'effects';
type Switch = 'captions' | 'autoText' | 'soft' | 'stillCamera' | 'plainText' | 'systemCursor';

/** The settings, used both on the opening screen and during the game. */
export function settingsForm(
  settings: Settings,
  change: (changes: Partial<Settings>) => void,
  /** The settings that the game has use for. All of them without a list. */
  only?: (keyof Settings)[],
  words: Words = WORDS,
): HTMLElement {
  const has = (name: keyof Settings) => !only || only.includes(name);
  const slider = (name: Numeric) =>
    has(name) &&
    el(
      'label',
      { class: 'slider' },
      el('span', {}, words[name]),
      el('input', {
        type: 'range',
        min: '0',
        max: '1',
        step: '0.05',
        value: String(settings[name]),
        input: (event: Event) => change({ [name]: Number((event.target as HTMLInputElement).value) }),
      }),
    );
  const toggle = (name: Switch) =>
    has(name) &&
    el(
      'label',
      { class: 'switch' },
      el('input', {
        type: 'checkbox',
        checked: settings[name],
        change: (event: Event) => change({ [name]: (event.target as HTMLInputElement).checked }),
      }),
      el('span', {}, el('b', {}, words[name]), el('small', {}, words[`${name}Help`])),
    );
  const size = (value: Settings['textSize'], label: string) =>
    el(
      'label',
      {},
      el('input', {
        type: 'radio',
        name: 'text-size',
        checked: settings.textSize === value,
        change: () => change({ textSize: value }),
      }),
      el('span', {}, label),
    );
  return el(
    'div',
    { class: 'settings' },
    toggle('soft'),
    toggle('captions'),
    toggle('autoText'),
    toggle('stillCamera'),
    toggle('plainText'),
    toggle('systemCursor'),
    has('textSize') &&
      el(
        'fieldset',
        { class: 'sizes' },
        el('legend', {}, words.textSize),
        size(1, words.textNormal),
        size(1.25, words.textLarge),
        size(1.5, words.textLarger),
      ),
    slider('volume'),
    slider('ambience'),
    slider('effects'),
  );
}
