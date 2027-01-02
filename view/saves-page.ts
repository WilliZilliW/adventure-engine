import { el } from './dom';
import type { Tongue } from './tongue';

export interface SavedGame {
  number: number;
  /** Nothing is there without this. */
  title?: string;
  at?: Date;
  picture?: string;
}

export interface SavesEvents {
  /** Not there on the opening screen, where there is nothing to save yet. */
  save?: (number: number) => void;
  /** Not there as long as the pictures are on their way. The button is, and can not be pressed yet. */
  open?: (number: number) => void;
  erase: (number: number) => void;
}

/** A button for something that can not be undone. It does it only when it is pressed again. */
export function sureButton(label: string, sure: string, act: () => void, name = ''): HTMLButtonElement {
  const ask = (asks: boolean) => {
    button.classList.toggle('sure', asks);
    button.textContent = asks ? sure : label;
  };
  const click = () => {
    const isSure = button.classList.contains('sure');
    // It asks again the next time, also when nothing came of it.
    ask(!isSure);
    if (isSure) act();
  };
  const button = el('button', { type: 'button', class: name, click, blur: () => ask(false) }, label);
  return button;
}

/** The places in which the player saves by hand. */
export function savesPage(
  games: SavedGame[],
  { save, open, erase }: SavesEvents,
  { word, id }: Tongue,
): HTMLElement {
  const time = new Intl.DateTimeFormat(id, { dateStyle: 'medium', timeStyle: 'short' });
  return el(
    'div',
    { class: 'saves' },
    ...games.map(({ number, title, at, picture }) => {
      const free = title === undefined;
      const name = word('slot', { number });
      return el(
        'section',
        { class: `saved${free ? ' free' : ''}`, 'data-slot': String(number), 'aria-label': name },
        el('div', { class: 'picture' }, picture ? el('img', { src: picture, alt: '' }) : String(number)),
        el(
          'div',
          { class: 'what' },
          el('b', {}, free ? word('freeSlot') : title || name),
          at && el('small', {}, time.format(at)),
        ),
        el(
          'div',
          { class: 'deeds' },
          save &&
            (free
              ? el('button', { type: 'button', class: 'save', click: () => save(number) }, word('save'))
              : sureButton(word('save'), word('sure'), () => save(number), 'save')),
          // What the player is doing now is lost when another game is opened, unless it has been saved.
          !free &&
            (save
              ? sureButton(word('open'), word('sure'), () => open?.(number), 'open')
              : el(
                  'button',
                  { type: 'button', class: 'open', disabled: !open, click: () => open?.(number) },
                  word('open'),
                )),
          !free && sureButton(word('erase'), word('sure'), () => erase(number), 'erase'),
        ),
      );
    }),
  );
}
