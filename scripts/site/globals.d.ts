/** What the site's scripts leave for each other, on the window and on elements. */
interface Window {
  /** Flare: js/cue.js */
  CFCue?: any;
  /** The 3D scenes: js/scenes.js */
  CFScenes?: any;
  /** When a scene last drew, so Flare doesn't blame itself for slow frames */
  cxBusy?: number;
  /** Tests only: allow drawing without a graphics card */
  cxSoft?: boolean;
  [more: `cx${string}` | `cf${string}` | `CF${string}`]: any;
}
interface Element { cxScene?: any; cueStage?: any; cxBoard?: number; cxIris?: any; dataset?: DOMStringMap }
interface Navigator { connection?: { saveData?: boolean } }
interface Event { detail?: any }
/** On these pages an event always comes from an element. */
interface EventTarget {
  closest?(s: string): any;
  matches?(s: string): boolean;
}
/** The site's own files, loaded by address with a version on the end. */
declare module '/js/*';
declare module 'playwright';

