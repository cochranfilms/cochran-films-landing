/** The moves Byte and The Operator know that this site uses the names of, and the tricks they do when asked. */
export type CompanionPose =
  | 'byte-wave' | 'byte-invoice' | 'byte-calculator' | 'byte-finance' | 'byte-receive' | 'byte-confused' | 'byte-paid' | 'byte-done' | 'byte-ready' | 'byte-badge' | 'byte-mail' | 'byte-contract' | 'byte-ask' | 'byte-worry'
  | 'operator-ask' | 'operator-worry' | 'operator-search' | 'operator-notes' | 'operator-slate' | 'operator-photos' | 'operator-ready' | 'operator-404' | 'operator-badge'
  | 'duo-crew' | 'duo-ready' | 'intro-byte' | 'intro-operator' | 'intro-both';

export const TRICKS = ['spin', 'dance', 'wave', 'bow', 'photo', 'slide', 'glad'] as const;
export type Trick = (typeof TRICKS)[number];
export const isTrick = (value: unknown): value is Trick => typeof value === 'string' && (TRICKS as readonly string[]).includes(value);
export const TRICK_EVENT = 'companions-trick';
