/** Roll camera. He claps his board, the iris behind him shuts and opens on the dark, and the camera falls through it into the first shot. */
import { smooth } from '../mark.js';

const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });

/** @param {() => void} land puts the page on the first shot, still dark */
export function roll(land) {
  const button = /** @type {HTMLElement} */ (document.querySelector('[data-roll]'));
  if (!button) return () => {};
  const hero = /** @type {HTMLElement} */ (button.closest('section'));
  const wrap = /** @type {HTMLElement} */ (hero.querySelector('.cx-lens-wrap'));
  const iris = /** @type {any} */ (hero.querySelector('.cx-iris'));
  const him = /** @type {any} */ (hero.querySelector('.cx-cue'));
  let rolling = false;
  const click = async (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || !iris.cxIris) return;
    e.preventDefault();
    if (rolling) return;
    rolling = true;
    // On a phone the lens is under the words, so it comes into view first
    const r0 = iris.getBoundingClientRect();
    if (r0.top + r0.height / 2 > innerHeight * 0.86) { scrollBy({ top: r0.top + r0.height / 2 - innerHeight * 0.5, behavior: 'smooth' }); await wait(520); }
    if (him.cueStage) {
      const clapped = new Promise((go) => { him.addEventListener('cue:clap', go, { once: true }); });
      him.cueStage.clap();
      await Promise.race([clapped, wait(900)]);
      await wait(130);
    }
    hero.classList.add('cx-roll');
    const r = iris.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    const x = r.left + r.width / 2; const y = r.top + r.height / 2;
    wrap.style.transformOrigin = `${x - w.left}px ${y - w.top}px`;
    // Far enough in that the open middle covers the whole screen
    const end = (Math.hypot(innerWidth, innerHeight) / r.width) * 1.25;
    const start = performance.now();
    await new Promise((done) => {
      const step = (t) => {
        const k = Math.min(1, (t - start) / 1150);
        iris.cxIris.set(0.04 + 0.98 * smooth(0, 0.62, k));
        const fall = k ** 2.6;
        const s = Math.exp(Math.log(end) * fall);
        const go = smooth(0.1, 1, k);
        wrap.style.transform = `translate(${((innerWidth / 2 - x) * go).toFixed(1)}px, ${((innerHeight / 2 - y) * go).toFixed(1)}px) scale(${s.toFixed(4)})`;
        hero.style.setProperty('--him', (1 - smooth(0.16, 0.5, k)).toFixed(3));
        if (k < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    land();
    history.pushState(null, '', button.getAttribute('href'));
    await wait(120);
    hero.classList.remove('cx-roll');
    wrap.style.transform = ''; wrap.style.transformOrigin = ''; hero.style.removeProperty('--him');
    iris.cxIris.set(Number(iris.dataset.iris) || 0.86);
    rolling = false;
  };
  button.addEventListener('click', click);
  return () => button.removeEventListener('click', click);
}
