/**
 * Hidden surprise: tap the header logo 15 times to show the donation QR.
 * A pause of over 2 seconds starts the count again.
 */
import { $ } from '../../core/dom';

/* ---------- Easter egg: tap the header logo 15 times (a pause of over 2 s starts the count again) ---------- */
const cd = $('#cofd');
let eggN = 0,
  eggT = 0;

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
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
