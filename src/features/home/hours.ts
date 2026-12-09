/**
 * Opening hours: live "Open now / Closed" status in Bintulu time (UTC+8).
 */
import { $ } from '../../core/dom';

/* ---------- opening hours: live status in Bintulu time (UTC+8) ---------- */
const HRS = {
  0: [510, 1020],
  1: [495, 1170],
  2: [495, 1170],
  3: [495, 1170],
  4: [495, 1170],
  5: [495, 1170],
  6: [495, 1110],
};
// minutes after midnight
function hours() {
  const n = new Date(Date.now() + 8 * 36e5),
    d = n.getUTCDay(),
    m = n.getUTCHours() * 60 + n.getUTCMinutes(),
    [o, c] = HRS[d],
    e = $('#opn'),
    t = (x) => {
      const h = Math.floor(x / 60),
        mm = x % 60;
      return (h % 12 || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm');
    };
  $('#hrs')
    .querySelectorAll('tr')
    .forEach((r) => r.classList.toggle('today', r.dataset.d.split(',').includes('' + d)));
  const on = m >= o && m < c;
  e.className = 'open ' + (on ? 'on' : 'off');
  const hs = $('#hst');
  if (hs) {
    hs.parentNode.classList.toggle('off', !on);
  }
  e.textContent = on
    ? 'Open now · until ' + t(c)
    : m < o
      ? 'Closed · opens ' + t(o)
      : 'Closed · opens ' + t(HRS[(d + 1) % 7][0]) + ' tomorrow';
  if ($('#hst')) $('#hst').textContent = e.textContent;
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  hours();
  setInterval(hours, 6e4);
}
