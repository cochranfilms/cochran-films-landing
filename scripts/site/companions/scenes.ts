import type { CompanionPose, Trick } from './cast';
import type { MoveName } from './moves';
import type { Shot } from './stage';
import type { Who } from './pose';

/**
 * What is going on around them. `act`: they show what the page is about, rest, and now and then do it
 * again. `idle`: they are just there. `waiting`: the member has to do something first. `thinking`: they are
 * working out what was meant, and nothing is being done yet. `working`: a task is running right now. `done`:
 * it just finished.
 *
 * Four more belong to a talk with a member. `listening`: the member is typing. `reviewing`: they read the
 * account. `presenting`: here is the answer. `unsure`: they did not get it, or could not look.
 */
export type Mood = 'act' | 'idle' | 'waiting' | 'thinking' | 'working' | 'done' | TalkMood;
export type TalkMood = 'listening' | 'reviewing' | 'presenting' | 'unsure';

/** Who is in a scene, what they do, where they stand and how the camera sees it. */
export type Scene = { actors: { who: Who; move: MoveName; x: number; y: number }[]; shot: Shot };

const solo = (move: MoveName, who: Who, span: number, cz: number, cx: number, box: Shot['box']): Scene => ({
  actors: [{ who, move, x: 0, y: 0 }], shot: { span, cz, cx, elev: who === 'byte' ? 5 : 0, wide: 1, box },
});
const byte = (move: MoveName, span: number, cz: number, cx: number, ...box: [number, number, number, number]) => solo(move, 'byte', span, cz, cx, box);
const operator = (move: MoveName, cx: number, ...box: [number, number, number, number]) => solo(move, 'operator', 16, 7, cx, box);
const CREW: Scene['actors'] = [{ who: 'operator', move: 'crew-operator', x: -5.3, y: 0.2 }, { who: 'byte', move: 'crew-byte', x: 5.4, y: 0 }];

/** The camera is the one the still pictures were made with, so a still and the living one line up. */
export const SCENES: Record<CompanionPose, Scene> = {
  'byte-wave': byte('byte-wave', 14.2, 6.4, 0.7, 0.1591, 0.0409, 0.9523, 0.9955),
  'byte-invoice': byte('byte-invoice', 14.4, 6.3, 1.1, 0.125, 0.05, 0.8364, 0.9795),
  'byte-calculator': byte('byte-calculator', 14.2, 6.3, 0.4, 0.1932, 0.0455, 0.7455, 0.9841),
  'byte-finance': byte('byte-finance', 14.8, 6, 1.6, 0.1273, 0.0432, 0.9091, 0.9977),
  'byte-receive': byte('byte-receive', 14.8, 6.5, 1.2, 0.1432, 0.0705, 0.8545, 0.9818),
  'byte-confused': byte('byte-confused', 14.6, 6.3, 0.1, 0.1432, 0.05, 0.8886, 0.9727),
  'byte-paid': byte('byte-paid', 16.4, 7.2, 0.6, 0.1477, 0.0068, 0.9409, 0.9773),
  'byte-done': byte('byte-done', 16, 7.3, 0.4, 0.1364, 0.0545, 0.9227, 0.9955),
  'byte-ready': byte('byte-ready', 14.2, 6.3, 0.2, 0.2023, 0.0386, 0.7614, 0.9886),
  'byte-badge': byte('byte-badge', 15.4, 7, 0.1, 0.0409, 0.0, 0.9341, 0.9932),
  'byte-mail': byte('byte-mail', 15, 6.4, 0.5, 0.13, 0.03, 0.89, 0.99),
  'byte-contract': byte('byte-contract', 14.2, 6.3, 0, 0.13, 0.04, 0.83, 0.985),
  'byte-ask': byte('byte-ask', 15, 6.5, 0.1, 0.12, 0.03, 0.88, 0.99),
  'byte-worry': byte('byte-worry', 14.2, 6.3, 0.1, 0.16, 0.04, 0.82, 0.985),
  'operator-ask': operator('operator-ask', 0.6, 0.14, 0.02, 0.9, 0.988),
  'operator-worry': operator('operator-worry', 0.2, 0.18, 0.02, 0.85, 0.988),
  'operator-search': operator('operator-search', 0.2, 0.1864, 0.0205, 0.8568, 0.9909),
  'operator-notes': operator('operator-notes', 0.1, 0.1977, 0.0205, 0.8477, 0.9886),
  'operator-slate': operator('operator-slate', 0.9, 0.1409, 0.0227, 0.8977, 0.9886),
  'operator-photos': operator('operator-photos', 0.4, 0.175, 0.0227, 0.8682, 0.9886),
  'operator-ready': operator('operator-ready', 0.1, 0.1932, 0.0182, 0.8182, 0.9886),
  'operator-404': operator('operator-404', 0.6, 0.1636, 0.0227, 0.9205, 0.9886),
  'operator-badge': solo('operator-badge', 'operator', 17.6, 8, 0, [0.0727, 0.0, 0.9818, 1.0]),
  'duo-crew': { actors: CREW, shot: { span: 16, cz: 6.9, cx: 0, elev: 3, wide: 1.5, box: [0.0788, 0.025, 0.8939, 0.9727] } },
  'duo-ready': { actors: [{ who: 'operator', move: 'pair-operator', x: -4, y: 0.4 }, { who: 'byte', move: 'pair-byte', x: 4.4, y: 0 }], shot: { span: 15.4, cz: 7, cx: 0.1, elev: 3, wide: 1.5, box: [0.1167, 0.0114, 0.9803, 0.9955] } },
  'intro-byte': byte('byte-wave', 14.2, 6.4, 0.7, 0.165, 0.0462, 0.9475, 0.9912),
  'intro-operator': operator('operator-search', 0.2, 0.1913, 0.0262, 0.8525, 0.985),
  'intro-both': { actors: CREW, shot: { span: 16, cz: 6.9, cx: 0, elev: 3, wide: 1.5, box: [0.0817, 0.03, 0.89, 0.9688] } },
};

/**
 * What a talk looks like, whatever they held before. Thinking never looks like work: nothing in their
 * hands, and dots by their heads. Only reading the account puts a page in their hands.
 */
export const TALK: Partial<Record<Mood, Record<Who, MoveName>>> = {
  thinking: { byte: 'byte-think', operator: 'operator-think' },
  listening: { byte: 'byte-listen', operator: 'operator-listen' },
  reviewing: { byte: 'byte-review', operator: 'operator-review' },
  presenting: { byte: 'byte-present', operator: 'operator-present' },
  unsure: { byte: 'byte-unsure', operator: 'operator-unsure' },
};
/** What the two of them get up to: one shows off and the other enjoys it, or they dance. The Operator stands on the left. */
export const TOGETHER: readonly (readonly [MoveName, MoveName])[] = [['watch-operator', 'byte-toss'], ['operator-rewind', 'watch-byte'], ['watch-operator', 'byte-spin'], ['operator-bounce', 'watch-byte'], ['dance-operator', 'dance-byte'], ['operator-bow', 'watch-byte']];
/** What each does when a member asks for a trick (tricks.ts), alone and together. */
export const ASKED: Record<Trick, Record<Who, MoveName>> = {
  spin: { byte: 'byte-spin', operator: 'operator-rewind' },
  dance: { byte: 'byte-dance', operator: 'dance-operator' },
  wave: { byte: 'byte-wave', operator: 'operator-salute' },
  bow: { byte: 'byte-bow', operator: 'operator-bow' },
  photo: { byte: 'byte-peek', operator: 'operator-frame' },
  slide: { byte: 'byte-glide', operator: 'operator-focus' },
  glad: { byte: 'byte-glad', operator: 'operator-glad' },
};
export const ASKED_BOTH: Record<Trick, readonly [MoveName, MoveName]> = {
  spin: ['watch-operator', 'byte-spin'], dance: ['dance-operator', 'dance-byte'], wave: ['operator-salute', 'byte-wave'], bow: ['operator-bow', 'byte-bow'],
  photo: ['operator-frame', 'watch-byte'], slide: ['watch-operator', 'byte-glide'], glad: ['operator-glad', 'byte-glad'],
};
/** Seconds between two of those. */
export const TOGETHER_WAIT = [22, 52] as const;
/** These go on for as long as it takes. The others are one gesture, and then they stand easy. */
export const GOES_ON: ReadonlySet<Mood> = new Set<Mood>(['working', 'thinking', 'reviewing', 'listening']);
/** Someone is in the middle of something with them. No somersaults now. */
export const IN_TALK: ReadonlySet<Mood> = new Set<Mood>(['thinking', 'listening', 'reviewing', 'presenting', 'unsure']);
/** How they celebrate when something finishes, and what they do while it runs. */
export const CHEER: Record<Who, MoveName> = { byte: 'byte-done', operator: 'operator-badge' };
export const BUSY: Partial<Record<CompanionPose, MoveName>> = {
  // These have nothing to work on in their hands, so they get something.
  'byte-ready': 'byte-loading', 'byte-wave': 'byte-loading', 'byte-done': 'byte-loading', 'byte-paid': 'byte-loading', 'byte-badge': 'byte-loading', 'byte-confused': 'byte-loading', 'byte-ask': 'byte-mail', 'byte-worry': 'byte-loading',
  'operator-ready': 'operator-notes', 'operator-badge': 'operator-notes', 'operator-404': 'operator-notes', 'operator-ask': 'operator-notes', 'operator-worry': 'operator-notes',
};
