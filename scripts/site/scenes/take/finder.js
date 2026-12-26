/** The viewfinder: corner marks, a red dot, the time, and the lens. Thin lines over the picture, and nothing anyone has to read. */
const two = (n) => String(n).padStart(2, '0');
export function finder(stage) {
  const box = document.createElement('div');
  box.className = 'cx-vf';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<i></i><i></i><i></i><i></i><p class="cx-vf__rec"><b></b><span>REC</span></p><p class="cx-vf__time">00:00:00:00</p><p class="cx-vf__shot"></p><p class="cx-vf__lens"></p>';
  stage.append(box);
  const at = (c) => /** @type {HTMLElement} */ (box.querySelector(c));
  const time = at('.cx-vf__time').firstChild;
  const lens = at('.cx-vf__lens');
  const shot = at('.cx-vf__shot');
  let sec = 0;
  let frame = -1;
  let mm = 0;
  let said = '';
  let held = false;
  let by = false;
  return {
    box,
    /** @param {number} dt @param {number} len the lens, in mm. passing: the words are sliding by, so on a phone the labels at the bottom step aside */
    tick(dt, len, name, passing = false) {
      if (passing !== by) { by = passing; box.classList.toggle('is-by', by); }
      if (!held) sec += dt;
      const f = Math.floor(sec * 24);
      if (f !== frame) { frame = f; const s = Math.floor(sec); time.nodeValue = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}:${two(f % 24)}`; }
      const l = Math.round(len);
      if (l !== mm) { mm = l; lens.textContent = `${l}mm`; }
      if (name !== said) { said = name; shot.textContent = name; }
    },
    hold(on) { if (on !== held) { held = on; box.classList.toggle('is-held', on); } },
    /** Closes in on a picture, in px from the edges of the screen, or opens back up. */
    frame(r) {
      box.classList.toggle('is-in', !!r);
      ['top', 'right', 'bottom', 'left'].forEach((k, i) => { if (r) box.style.setProperty(`--${k}`, `${r[i].toFixed(1)}px`); else box.style.removeProperty(`--${k}`); });
    },
    get seconds() { return sec; },
    off() { box.remove(); },
  };
}
