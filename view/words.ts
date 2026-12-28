/**
 * Every word that the engine itself puts on the screen. A game changes those it wants to say in its own way, and all of
 * them in another language. A name in braces is replaced.
 */
export const WORDS = {
  // Beside the cursor
  useOn: 'Use {item} on: {on}',
  giveTo: 'Give {item} to: {on}',
  lookAt: 'Look at {item}',
  putIn: 'Put {item} in: {on}',
  takeOut: 'Take {item}',
  /** Something out of `verbs`, and what it is done to. */
  verbOn: '{verb}: {on}',
  /** The sensible thing, where a menu shows it and the hotspot has no word of its own for it. */
  sensible: 'Use',
  look: 'Look at',
  /** The name the first times, while the player may not know that the right button does something too. */
  alsoRight: '{on} (right button: {verb})',
  goOn: 'Go on',
  loading: 'Loading',
  slowLoading: 'Loading. The connection is slow',

  // The bar and the buttons
  carried: 'Carried things',
  /** Something of which there are several. */
  amount: '{item}, {count}',
  moreBefore: 'Earlier things',
  moreAfter: 'More things',
  whatToDo: 'What to do',
  empty: 'Empty',
  back: 'Step back',
  /** Another hero. */
  become: 'Be {name}',
  reveal: 'Show what can be touched (H)',
  journal: 'Journal',
  hints: 'Hints',
  journalAndHints: '{journal} and hints (J)',
  settingsButton: 'Settings (Esc)',
  lookButton: 'Look: {look} (L)',
  lookFailed: '{look}: could not be loaded',

  // Pages
  close: 'Close',
  settings: 'Settings',
  start: 'Start',
  goOnFromSave: 'Continue',
  sureToStart: 'Really? The saved game will be lost.',
  loadingPart: 'Loading {part} %',
  loadingFailed: 'The pictures could not be loaded. Please reload the page.',
  readAgain: 'Read again what was said',
  toDo: 'To do',
  done: 'Done: {text}',
  firstHint: 'Give me a hint',
  nextHint: 'A little more',
  answer: 'Tell me the answer',

  // Settings
  soft: 'Gentler scares',
  softHelp: 'Sudden sounds and pictures come slowly instead. Nothing is left out.',
  captions: 'Describe sounds',
  captionsHelp: 'Shows important sounds as text.',
  autoText: 'Text goes on by itself',
  autoTextHelp: 'After time enough to read it. A click anywhere is faster.',
  stillCamera: 'Still picture',
  stillCameraHelp: 'No camera movement, no shaking and no flickering grain.',
  plainText: 'Plain letters',
  plainTextHelp: 'Handwriting is shown in an ordinary typeface.',
  systemCursor: 'Normal cursor',
  systemCursorHelp: 'Uses the cursor of your computer.',
  textSize: 'Text size',
  textNormal: 'Normal',
  textLarge: 'Large',
  textLarger: 'Larger',
  volume: 'Volume',
  ambience: 'Background',
  effects: 'Sounds',
};

export type Words = { [Word in keyof typeof WORDS]: string };

/** Puts values in the places in braces. */
export const fill = (words: string, values: Record<string, string | number>): string =>
  words.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? ''));
