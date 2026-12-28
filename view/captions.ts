import type { Line } from '../core/types';
import { el, spoken } from './dom';

/** Milliseconds in which a second click still belongs to the first one, so that it does not skip what nobody has read. */
export const SAME_CLICK = 350;

/** Milliseconds that are enough to read a text without hurry, also for someone who reads a foreign language. */
export const readingTime = (text: string): number => 1500 + 65 * text.length;

/** Spoken lines, choices in a conversation and descriptions of sounds. */
export class Captions {
  private readonly speaker = el('span', { class: 'speaker' });
  private readonly text = el('span', { class: 'text' });
  private readonly more = el('span', { class: 'more', 'aria-hidden': 'true' });
  private readonly options = el('div', { class: 'options' });
  private readonly line = el(
    'div',
    { class: 'line', 'aria-live': 'polite', hidden: true, click: () => this.close() },
    this.speaker,
    this.text,
    this.more,
  );
  private readonly sound = el('div', { class: 'sound', 'aria-live': 'polite', hidden: true });
  readonly root = el('div', { class: 'captions' }, this.sound, this.line, this.options);
  private next?: () => void;
  private readTimer = 0;
  private since = 0;
  private soundTimer = 0;
  private soundSince = 0;
  soundsOn = true;
  /** Moves on without a click when the text has had time to be read. */
  auto = true;

  /** Shows a line and waits until the player moves on, or until it has had time to be read. */
  say(line: Line): Promise<void> {
    this.put(line, true);
    return new Promise((done) => {
      this.next = done;
      this.goOnLater(line.text);
    });
  }

  /** Shows a line without waiting. It stays until something replaces it. */
  leave(line: Line): void {
    this.put(line, false);
  }

  /** Returns true if a line was waiting for the player. */
  advance(): boolean {
    const next = this.next;
    this.next = undefined;
    window.clearTimeout(this.readTimer);
    if (!next) return false;
    this.more.hidden = true;
    this.line.classList.remove('waits');
    next();
    return true;
  }

  /** Somebody who reads at an ordinary speed is not at the end of the last line yet. */
  get reading(): boolean {
    const text = this.text.textContent ?? '';
    return !this.line.hidden && performance.now() - this.since < readingTime(text);
  }

  get waiting(): boolean {
    return this.next !== undefined;
  }

  /** Makes room for the next action. A sound that has just been described stays readable. */
  clear(): void {
    this.line.hidden = true;
    if (performance.now() - this.soundSince > 2000) this.sound.hidden = true;
  }

  choose(options: string[], pick: (index: number) => void, tried: boolean[] = []): void {
    this.options.replaceChildren(
      ...options.map((text, i) =>
        el(
          'button',
          { type: 'button', class: tried[i] ? 'tried' : '', click: () => pick(i) },
          ...spoken(text),
        ),
      ),
    );
    if (options.length > 0) this.more.hidden = true;
    (this.options.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
  }

  /** Describes a sound, for players who cannot hear it. */
  describe(text: string, ms = 3500): void {
    if (!this.soundsOn) return;
    window.clearTimeout(this.soundTimer);
    this.sound.textContent = `[${text}]`;
    this.sound.hidden = false;
    this.soundSince = performance.now();
    this.soundTimer = window.setTimeout(() => {
      this.sound.hidden = true;
    }, ms);
  }

  /** The last line has nothing after it. A click on it puts it away. */
  private close(): void {
    if (this.next || performance.now() - this.since < SAME_CLICK) return;
    this.line.hidden = true;
  }

  private goOnLater(text: string): void {
    if (!this.auto) return;
    this.readTimer = window.setTimeout(() => {
      // Nobody reads a page that is not on the screen.
      if (document.hidden)
        document.addEventListener('visibilitychange', () => this.next && this.goOnLater(text), {
          once: true,
        });
      else this.advance();
    }, readingTime(text));
  }

  private put(line: Line, waits: boolean): void {
    this.since = performance.now();
    this.speaker.textContent = line.speaker ?? '';
    this.speaker.hidden = !line.speaker;
    this.text.replaceChildren(...spoken(line.text));
    this.more.hidden = !waits;
    this.line.classList.toggle('waits', waits);
    this.line.classList.toggle('apart', line.apart === true);
    this.line.hidden = false;
    // It comes out of the dark. With several in a row the change of text has to show.
    if (line.apart)
      this.line.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
  }
}
