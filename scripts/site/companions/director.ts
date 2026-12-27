import { isTrick, TRICK_EVENT, type CompanionPose, type Trick } from './cast';
import { Show, type World } from './life';
import { SCENES, type Mood } from './scenes';
import { CannotDraw, Stage } from './stage';

/**
 * Runs every character on the page from one loop, with one drawing surface. A spot that is out of view
 * is not drawn and not moved. When nobody is in view the loop stops, and after a while the graphics
 * memory is given back. If the device can't keep up, the picture gets a bit smaller, and in the end the
 * page goes back to the short films.
 */

/**
 * Extra room around a spot, as a share of its size, so a jump or an arm is never cut off. `up` is the room
 * above: enough for the tallest hat at the top of the highest jump. Two of them already fill the width and do
 * no tricks, so they get less. The numbers are in companions.css too, and the Ask button is sized by `up`.
 */
export const spareFor = (pose: CompanionPose) => (SCENES[pose].actors.length > 1 ? { x: 0.08, y: 0.15, up: 0.15 } : { x: 0.5, y: 0.2, up: 0.3 });
const IDLE_MS = 1000 / 30;
const LET_GO_MS = 30_000;
/** Raise a file's number when it changes, and give the new file that name. Browsers keep the old one for good. */
const VERSION = { both: 1, byte: 1, operator: 2, mark: 1 } as const;

type Look = { pose: CompanionPose; mood: Mood; theme: 'light' | 'dark' };
type Spot = Look & {
  canvas: HTMLCanvasElement; paper: CanvasRenderingContext2D; show: Show; seen: boolean; last: number; drawn: boolean;
  /** One picture and no more, for a member who asked for less motion but dressed them. */
  frozen: boolean;
  rect: DOMRect | null; rectAt: number; onReady: () => void; onFail: () => void;
};

const spots = new Set<Spot>();
let stage: Stage | null = null;
let opening: Promise<void> | null = null;
let broken = false;
let frame = 0;
let letGo: ReturnType<typeof setTimeout> | undefined;
let sharp = 1;
let watcher: IntersectionObserver | null = null;

/* What is happening around them. */
let pointer: { x: number; y: number; at: number } | null = null;
/** Set by a page while someone types: `window.dispatchEvent(new CustomEvent('companions-look', { detail: { x, y } }))`. */
let focus: { x: number; y: number; at: number } | null = null;
let press: { x: number; y: number; id: number } | null = null;
let presses = 0;
/** A trick a member asked for, until the one in front of them can start it. */
let wish: { trick: Trick; at: number } | null = null;
const WISH_MS = 8_000;
let speed = 0;
let scrolledAt = 0;
let scrolledTo = 0;

const files = new Map<string, Promise<ArrayBuffer>>();
function models(name: 'both' | 'byte' | 'operator'): Promise<ArrayBuffer> {
  let file = files.get(name);
  if (!file) {
    file = fetch(`/assets/companions/${name}-${VERSION[name]}.bin`).then((response) => {
      if (!response.ok || !response.body) throw new CannotDraw(`No ${name} models`);
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    });
    // A dropped connection may be tried again later.
    file.catch(() => files.delete(name));
    files.set(name, file);
  }
  return file;
}

/** Whether this device should try at all. */
export function canPerform(): boolean {
  if (broken || typeof DecompressionStream === 'undefined' || typeof IntersectionObserver === 'undefined') return false;
  const device = navigator as Navigator & { deviceMemory?: number };
  return !(device.deviceMemory && device.deviceMemory < 2) && typeof WebGL2RenderingContext !== 'undefined';
}

async function open(): Promise<void> {
  const next = new Stage(slowCheck());
  try {
    const [mark] = await Promise.all([picture(`/assets/companions/mark-${VERSION.mark}.png`), next.ready()]);
    next.setMark(mark);
    next.addParts(await models('both'));
    stage = next;
  } catch (error) {
    next.destroy();
    throw error;
  }
}
/** Our own checks run without a graphics card. They set this. */
const slowCheck = () => Boolean((window as unknown as { __companionsAnyDevice?: boolean }).__companionsAnyDevice);

async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** Everything one scene needs: the drawing surface and the models of who is in it. */
async function prepare(pose: CompanionPose) {
  opening ??= open().catch((error) => { opening = null; throw error; });
  await opening;
  for (const who of new Set(SCENES[pose].actors.map((actor) => actor.who))) {
    if (stage?.has(who === 'byte' ? 'byte-head' : 'op-body')) continue;
    const file = await models(who);
    if (stage && !stage.has(who === 'byte' ? 'byte-head' : 'op-body')) stage.addParts(file);
  }
}

function giveUp() {
  broken = true;
  cancelAnimationFrame(frame);
  frame = 0;
  for (const spot of [...spots]) { spots.delete(spot); watcher?.unobserve(spot.canvas); spot.onFail(); }
  listen(false);
  close();
}
function close() {
  stage?.destroy();
  stage = null;
  opening = null;
}

/* ---------------------------------------------------------------- the loop */

let before = 0;
let slow = 0;
let steady = 0;

/** Drops the size of the picture when the page can't keep up. The first second after a start doesn't count. */
function keepPace(gap: number) {
  if (gap > 400) { steady = 0; return; } // The tab was away.
  steady += gap;
  if (steady < 1500) return;
  slow = slow * 0.96 + (gap > 48 ? 0.04 : 0);
  if (slow < 0.6) return;
  slow = 0;
  steady = 0;
  if (stage?.fine) stage.fine = false;
  else if (sharp > 0.55) sharp -= 0.25;
  else giveUp();
}

function loop(now: number) {
  frame = 0;
  if (!stage || stage.lost) { if (stage) giveUp(); return; }
  if (before) keepPace(now - before);
  if (broken) return;
  before = now;
  if (now - scrolledAt > 90) speed = 0;
  let any = false;
  if (wish) {
    // One of them does it, never everyone on the page: whoever came last, like the one in an open panel.
    const front = [...spots].filter((spot) => spot.seen && !spot.frozen).pop();
    if (now - wish.at > WISH_MS || front?.show.ask(wish.trick)) wish = null;
  }
  for (const spot of spots) {
    if (!spot.seen) continue;
    if (spot.frozen) { if (!spot.drawn) { around(spot, now); paint(spot); } continue; }
    any = true;
    const gap = now - spot.last;
    // Quiet moments need fewer pictures than a jump does.
    if (spot.drawn && gap < (spot.show.busy ? 0 : IDLE_MS - 4)) continue;
    spot.last = now;
    spot.show.step(Math.min(gap, 100) / 1000, around(spot, now));
    paint(spot);
  }
  if (any) frame = requestAnimationFrame(loop);
  else before = 0;
}
function wake() {
  clearTimeout(letGo);
  if (!frame && stage && !broken && [...spots].some((spot) => spot.seen)) { before = 0; steady = 0; frame = requestAnimationFrame(loop); }
}

const heard = new WeakMap<Spot, number>();
function around(spot: Spot, now: number): World {
  if (!spot.rect || now - spot.rectAt > 500) { spot.rect = spot.canvas.getBoundingClientRect(); spot.rectAt = now; }
  const { left, top, width, height } = spot.rect;
  const { y, up } = spareFor(spot.pose);
  const tall = Math.max(1, height / (1 + y + up));
  const place = (p: { x: number; y: number }) => ({ x: (p.x - left - width / 2) / tall, y: (top + tall * (up + 0.36) - p.y) / tall });
  const news = press && heard.get(spot) !== press.id ? press : null;
  if (press) heard.set(spot, press.id);
  return { pointer: pointer && now - pointer.at < 1600 ? place(pointer) : null, focus: focus && now - focus.at < 1400 ? place(focus) : null, press: news ? place(news) : null, scroll: speed / tall };
}

function paint(spot: Spot) {
  const { canvas, paper, show } = spot;
  const { shot } = show.scene;
  const box = spot.rect!;
  const spare = spareFor(spot.pose);
  // The canvas keeps its shape inside its frame, so the size comes from the tighter side.
  const shape = ((shot.box[2] - shot.box[0]) * shot.wide * (1 + 2 * spare.x)) / ((shot.box[3] - shot.box[1]) * (1 + spare.y + spare.up));
  const tall = Math.min(box.height, box.width / shape);
  // On a plain screen they are drawn a bit larger and scaled down, which keeps thin edges smooth.
  const dots = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2) * sharp;
  const height = Math.max(2, Math.min(1400, Math.round(tall * dots)));
  const width = Math.max(2, Math.round(height * shape));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const drawings = show.drawings();
  stage!.render(drawings, shot, spot.theme, width, height, spare);
  paper.clearRect(0, 0, width, height);
  paper.drawImage(stage!.canvas, 0, 0, width, height, 0, 0, width, height);
  if (!spot.drawn) { spot.drawn = true; spot.onReady(); }
}

/* ---------------------------------------------------------------- what they notice */

const onPointer = (event: PointerEvent) => { pointer = { x: event.clientX, y: event.clientY, at: performance.now() }; };
const onPress = (event: PointerEvent) => { onPointer(event); press = { x: event.clientX, y: event.clientY, id: (presses += 1) }; };
const onLook = (event: Event) => { const at = (event as CustomEvent<{ x?: unknown; y?: unknown } | null>).detail; if (Number.isFinite(at?.x) && Number.isFinite(at?.y)) focus = { x: Number(at!.x), y: Number(at!.y), at: performance.now() }; };
const onTrick = (event: Event) => { const trick = (event as CustomEvent<{ trick?: unknown } | null>).detail?.trick; if (isTrick(trick)) { wish = { trick, at: performance.now() }; wake(); } };
const onScroll = () => {
  const now = performance.now();
  const to = window.scrollY;
  const gap = now - scrolledAt;
  if (gap > 4) { speed = gap < 200 ? ((to - scrolledTo) / gap) * 1000 : 0; scrolledAt = now; scrolledTo = to; }
  onMove();
};
const onMove = () => { for (const spot of spots) spot.rect = null; };
const onSize = () => { onMove(); for (const spot of spots) if (spot.frozen) spot.drawn = false; wake(); };
let listening = false;
function listen(on: boolean) {
  if (on === listening) return;
  listening = on;
  const how = { passive: true, capture: true } as const;
  const set = on ? window.addEventListener.bind(window) : window.removeEventListener.bind(window);
  set('pointermove', onPointer as EventListener, how);
  set('pointerdown', onPress as EventListener, how);
  set('companions-look', onLook, how);
  set(TRICK_EVENT, onTrick, how);
  set('scroll', onScroll, how);
  set('resize', onSize, how);
}

/* ---------------------------------------------------------------- one spot on the page */

export type Performance = { change: (look: Look) => void; end: () => void };

/** Puts them in a canvas. `onReady` runs once they are drawn, `onFail` when this device can't do it. */
export function perform(canvas: HTMLCanvasElement, look: Look, onReady: () => void, onFail: () => void, frozen = false): Performance {
  const paper = canvas.getContext('2d');
  if (!paper || !canPerform()) { queueMicrotask(onFail); return { change: () => undefined, end: () => undefined }; }
  const spot: Spot = { ...look, canvas, paper, show: new Show(look.pose, look.mood), seen: false, last: 0, drawn: false, frozen, rect: null, rectAt: 0, onReady, onFail };
  let ended = false;
  let ready = false;
  let asked = false;
  let wanted = look;

  const fail = () => {
    if (ended) return;
    spots.delete(spot);
    onFail();
  };
  const start = () => {
    if (asked) return;
    asked = true;
    const begin = () => void prepare(spot.pose).then(() => {
      if (ended) return;
      ready = true;
      apply();
      spots.add(spot);
      listen(true);
      wake();
    }, fail);
    // The page comes first. They walk on when it has a moment.
    if ('requestIdleCallback' in window) window.requestIdleCallback(begin, { timeout: 700 });
    else setTimeout(begin, 120);
  };
  const apply = () => {
    Object.assign(spot, wanted);
    spot.show.set(wanted.pose, wanted.mood);
    spot.rect = null;
    if (frozen) { spot.show = new Show(wanted.pose, wanted.mood); spot.drawn = false; wake(); }
  };
  watcher ??= new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.dispatchEvent(new CustomEvent('companion-seen', { detail: entry.isIntersecting }));
  }, { rootMargin: '40px' });
  const onSeen = (event: Event) => {
    spot.seen = (event as CustomEvent<boolean>).detail;
    spot.rect = null;
    if (!spot.seen) return;
    start();
    wake();
  };
  canvas.addEventListener('companion-seen', onSeen);
  watcher.observe(canvas);

  return {
    change(next) {
      wanted = next;
      if (!ready) { Object.assign(spot, next); spot.show.set(next.pose, next.mood); return; }
      // Someone new may have to be fetched first. Until then they carry on.
      void prepare(next.pose).then(() => { if (!ended && wanted === next) apply(); }, () => undefined);
    },
    end() {
      ended = true;
      watcher?.unobserve(canvas);
      canvas.removeEventListener('companion-seen', onSeen);
      spots.delete(spot);
      if (spots.size) return;
      listen(false);
      clearTimeout(letGo);
      letGo = setTimeout(() => { if (!spots.size) close(); }, LET_GO_MS);
    },
  };
}
