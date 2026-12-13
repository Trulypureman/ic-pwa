/**
 * Navigation: one view per service, the Back button, the browser history and the
 * slide animation between screens.
 */
import { $, closest } from './dom';

export let mode = 'ic';
/* ---------- navigation: home + one view per service, with smooth transitions ---------- */
const VIEWS = {
    home: 'vHome',
    ic: 'mIC',
    qr: 'mQR',
    pdf: 'mPDF',
    stamp: 'vStamp',
    tag: 'vTag',
    labels: 'vLbl',
    unlock: 'vUnl',
    collage: 'vCol',
    photo: 'vPh',
    resize: 'vRs',
    pdft: 'vPt',
    about: 'vAbout',
    contact: 'vContact',
  },
  TTL = {
    ic: 'IC Copy',
    qr: 'A5 QR Poster',
    pdf: 'To PDF',
    stamp: 'Stamp Booking',
    tag: 'Name Tag',
    labels: 'Name Labels',
    unlock: 'Unlock PDF',
    collage: 'Collage',
    photo: 'Passport Photo',
    resize: 'Resize Photo',
    pdft: 'PDF Tools',
    about: 'About us',
    contact: 'Contact us',
  };
const leaveListeners = new Map<string, () => void>();
/** Run `fn` when the user leaves this view (Unlock PDF uses it to wipe passwords). */
export function onLeaveView(view: string, fn: () => void): void {
  leaveListeners.set(view, fn);
}
let view = '',
  depth = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const lastSvc = () => {
  try {
    const m = localStorage.mode;
    return /^(ic|qr|pdf)$/.test(m) ? m : 'ic';
  } catch (e) {
    return 'ic';
  }
};
function show(v) {
  if (view && view !== v) leaveListeners.get(view)?.();
  view = v;
  mode = /^(ic|qr|pdf|unlock|collage|photo|resize|pdft)$/.test(v) ? v : 'home';
  if (mode != 'home')
    try {
      localStorage.mode = v;
    } catch (e) {}
  for (const k in VIEWS) {
    const el = $('#' + VIEWS[k]);
    el.hidden = k != v;
    el.classList.remove('in');
  }
  const el = $('#' + VIEWS[v]);
  void el.offsetWidth;
  el.classList.add('in');
  document.body.classList.toggle('sub', v != 'home');
  $('#back').hidden = v == 'home';
  $('#ttl').textContent = TTL[v] || 'Synly Printing Services';
  $('#stl').innerHTML =
    v == 'home'
      ? 'Synly Trading <span id="egg2" class="amp">&amp;</span> Bookstore S/B'
      : 'Synly Printing Services';
  document.title = TTL[v] ? TTL[v] + ' · Synly PS' : 'Synly Printing Services';
  scrollTo(0, 0);
}
function nav(v, anim = true) {
  if (v == view) return;
  const dir = v == 'home' ? 'back' : 'fwd';
  if (anim && document.startViewTransition && !still.matches) {
    document.documentElement.dataset.dir = dir;
    document.startViewTransition(() => show(v));
  } else show(v);
}
export function go(v) {
  if (v == view) return;
  history.pushState(null, '', v == 'home' ? location.pathname + location.search : '#' + v);
  depth++;
  nav(v);
}
const fromHash = () => {
  const h = location.hash.slice(1);
  return VIEWS[h] ? h : 'home';
};

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  addEventListener('popstate', () => {
    const v = fromHash();
    if (v != view) {
      depth = Math.max(0, depth - 1);
      nav(v);
    }
  });
  $('#back').onclick = () => {
    if (depth > 0) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      nav('home');
    }
  };
  document.addEventListener('click', (e) => {
    const t = closest(e, '[data-go]');
    if (t) go(t.dataset.go);
  });
  show(fromHash());
}
