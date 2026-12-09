/**
 * Two hidden surprises: tap the header logo 15 times, or the "&" in the home
 * heading 10 times. A pause of over 2 seconds starts the count again.
 */
import { $, closest } from '../../core/dom';

/* ---------- 2nd Easter egg: tap the "&" in the home heading 10 times ---------- */
const eg2 = $('#eg2'),
  eg2b = eg2.querySelector('.bd'),
  eg2a = eg2.querySelector('.arm');
let e2N = 0,
  e2T = 0;

/* ---------- Easter egg: tap the header logo 15 times (a pause of over 2 s starts the count again) ---------- */
const cd = $('#cofd');
let eggN = 0,
  eggT = 0;

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  document.addEventListener('click', (e) => {
    if (!closest(e, '#egg2')) return;
    const t = Date.now();
    e2N = t - e2T > 2000 ? 1 : e2N + 1;
    e2T = t;
    const g = $('#egg2');
    g.classList.remove('pop');
    void g.offsetWidth;
    if (e2N >= 6) g.classList.add('pop');
    if (e2N >= 10) {
      e2N = 0;
      if (!eg2b.src) {
        eg2b.src = 'doodle-body.webp';
        eg2a.src = 'doodle-arm.webp';
      }
      eg2.hidden = false;
    }
  });
  // 10 taps; a pause of over 2 s starts again
  eg2.addEventListener('click', () => (eg2.hidden = true));
  addEventListener('keydown', (e) => {
    if (e.key == 'Escape' && !eg2.hidden) eg2.hidden = true;
  });
  $('#egg').addEventListener('click', () => {
    const t = Date.now();
    eggN = t - eggT > 2000 ? 1 : eggN + 1;
    eggT = t;
    const g = $('#egg');
    g.classList.remove('pop');
    void g.offsetWidth;
    if (eggN >= 10) g.classList.add('pop');
    if (eggN >= 15) {
      eggN = 0;
      cd.showModal ? cd.showModal() : cd.setAttribute('open', '');
    }
  });
  $('#cdx').onclick = () => (cd.close ? cd.close() : cd.removeAttribute('open'));
  cd.onclick = (e) => {
    if (e.target === cd) cd.close();
  };
}
