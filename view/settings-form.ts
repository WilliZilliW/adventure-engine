import type { Settings } from '../core/settings';
import { el } from './dom';

type Numeric = 'volume' | 'ambience' | 'effects';
type Switch = 'captions' | 'autoText' | 'soft' | 'stillCamera' | 'plainText' | 'systemCursor';

/** The settings, used both on the opening screen and during the game. */
export function settingsForm(
  settings: Settings,
  change: (changes: Partial<Settings>) => void,
  /** The settings that the game has use for. All of them without a list. */
  only?: (keyof Settings)[],
): HTMLElement {
  const has = (name: keyof Settings) => !only || only.includes(name);
  const slider = (name: Numeric, label: string) =>
    has(name) &&
    el(
      'label',
      { class: 'slider' },
      el('span', {}, label),
      el('input', {
        type: 'range',
        min: '0',
        max: '1',
        step: '0.05',
        value: String(settings[name]),
        input: (event: Event) => change({ [name]: Number((event.target as HTMLInputElement).value) }),
      }),
    );
  const toggle = (name: Switch, label: string, help: string) =>
    has(name) &&
    el(
      'label',
      { class: 'switch' },
      el('input', {
        type: 'checkbox',
        checked: settings[name],
        change: (event: Event) => change({ [name]: (event.target as HTMLInputElement).checked }),
      }),
      el('span', {}, el('b', {}, label), el('small', {}, help)),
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
    toggle('soft', 'Gentler scares', 'Sudden sounds and pictures come slowly instead. Nothing is left out.'),
    toggle('captions', 'Describe sounds', 'Shows important sounds as text.'),
    toggle('autoText', 'Text goes on by itself', 'After time enough to read it. A click anywhere is faster.'),
    toggle('stillCamera', 'Still picture', 'No camera movement, no shaking and no flickering grain.'),
    toggle('plainText', 'Plain letters', 'Handwriting is shown in an ordinary typeface.'),
    toggle('systemCursor', 'Normal cursor', 'Uses the cursor of your computer.'),
    has('textSize') &&
      el(
        'fieldset',
        { class: 'sizes' },
        el('legend', {}, 'Text size'),
        size(1, 'Normal'),
        size(1.25, 'Large'),
        size(1.5, 'Larger'),
      ),
    slider('volume', 'Volume'),
    slider('ambience', 'Background'),
    slider('effects', 'Sounds'),
  );
}
