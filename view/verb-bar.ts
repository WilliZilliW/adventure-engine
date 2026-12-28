import { el } from './dom';

/** All verbs in sight, as in the adventures of the early nineties. One of them is taken first, and then a thing. */
export class VerbBar {
  readonly root: HTMLElement;
  taken: string | undefined;

  constructor(
    label: string,
    private readonly events: { point: (label: string | undefined) => void; take: (verb?: string) => void },
  ) {
    this.root = el('div', { class: 'verb-bar', role: 'toolbar', 'aria-label': label });
  }

  render(verbs: { verb: string; label: string }[]): void {
    this.root.replaceChildren(
      ...verbs.map(({ verb, label }) =>
        el(
          'button',
          {
            type: 'button',
            'data-verb': verb,
            'aria-pressed': String(verb === this.taken),
            click: () => this.take(verb === this.taken ? undefined : verb),
            pointerenter: () => this.events.point(label),
            pointerleave: () => this.events.point(undefined),
          },
          label,
        ),
      ),
    );
  }

  take(verb: string | undefined): void {
    if (verb === this.taken) return;
    this.taken = verb;
    for (const button of this.root.children)
      button.setAttribute('aria-pressed', String(button.getAttribute('data-verb') === verb));
    this.events.take(verb);
  }
}
