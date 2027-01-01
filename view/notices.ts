import { el } from './dom';

/** What these tell can wait until the player has put a board away. */
const PATIENT = ['news', 'reward'];

/** Small messages in the corner that come and go: a reward, or that something went wrong. */
export class Notices {
  readonly root = el('div', { class: 'notices', role: 'status' });
  private waiting = false;
  /** Those that can wait, how long each is seen, and what takes it away. */
  private readonly patient = new Map<HTMLElement, { ms: number; timer: number }>();

  /** `kind` is a class for the style sheet. The player can put it away sooner. */
  tell(text: string, { kind = '', ms = 6000, picture = '' } = {}): void {
    const notice = el(
      'button',
      { type: 'button', class: `notice ${kind}`, click: () => this.take(notice) },
      picture !== '' && el('img', { src: picture, alt: '' }),
      el('span', {}, text),
    );
    this.root.append(notice);
    const first = this.root.firstElementChild;
    if (this.root.children.length > 3 && first instanceof HTMLElement) this.take(first);
    if (!PATIENT.includes(kind)) {
      window.setTimeout(() => this.take(notice), ms);
      return;
    }
    this.patient.set(notice, { ms, timer: 0 });
    this.show(notice);
  }

  /** As long as a board is open, nothing lies over it that can wait. Then it has its whole time. */
  wait(waiting: boolean): void {
    if (waiting === this.waiting) return;
    this.waiting = waiting;
    for (const notice of this.patient.keys()) this.show(notice);
  }

  private show(notice: HTMLElement): void {
    const one = this.patient.get(notice);
    if (!one) return;
    window.clearTimeout(one.timer);
    notice.hidden = this.waiting;
    if (!this.waiting) one.timer = window.setTimeout(() => this.take(notice), one.ms);
  }

  private take(notice: HTMLElement): void {
    window.clearTimeout(this.patient.get(notice)?.timer);
    this.patient.delete(notice);
    notice.remove();
  }
}
