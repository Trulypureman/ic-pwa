/**
 * Hidden surprise: tap the header logo 15 times to show the donation QR.
 * From the 5th tap a message counts down the taps left.
 * A pause of over 2 seconds starts the count again.
 */
import { $ } from '../../core/dom';
import { toast } from '../../core/toast';

/* ---------- Easter egg: tap the header logo 15 times (a pause of over 2 s starts the count again) ---------- */
const cd = $('#cofd');
const TAPS = 15,
  COUNTDOWN_FROM = 5;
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
    const left = TAPS - eggN;
    if (eggN >= COUNTDOWN_FROM && left > 0) toast(`${left} ${left == 1 ? 'tap' : 'taps'} to go`);
    if (eggN >= TAPS) {
      eggN = 0;
      cd.showModal ? cd.showModal() : cd.setAttribute('open', '');
    }
  });
  $('#cdx').onclick = () => (cd.close ? cd.close() : cd.removeAttribute('open'));
  cd.onclick = (e) => {
    if (e.target === cd) cd.close();
  };
}
