/**
 * Home screen layout, laid over the stationery scene (scene.ts):
 *
 * - a greeting card with the four most used tools as round quick buttons,
 * - the opening-hours pill just below it,
 * - Booking as swipeable cards, Printing utilities as one list,
 * - a floating tab bar: Home, Booking, a big "+" (send files to Synly),
 *   Tools, and the light / dark switch.
 *
 * The quick buttons use data-q (not data-go) so each service still has exactly
 * one tile on Home.
 */
import { $, closest } from '../core/dom';
import { go } from '../core/nav';

const QUICK: [string, string][] = [
  ['ic', 'IC Copy'],
  ['pdf', 'To PDF'],
  ['photo', 'Passport'],
  ['pdft', 'PDF Tools'],
];

const ICON = (d: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

/** Wire up Home. Runs after enhance.ts. */
export function init() {
  const home = $<HTMLElement>('#vHome');
  if (!home) return;

  /* greeting card with quick buttons */
  const hero = document.createElement('div');
  hero.className = 'hero';
  hero.innerHTML =
    '<p class="hero-hi" id="hhi"></p><h2 class="home-hl">What are we printing today?</h2><p class="home-meta">Parkcity Commerce Square · Bintulu</p><div class="qa"></div>';
  const qa = hero.querySelector('.qa')!;
  for (const [id, label] of QUICK) {
    const b = document.createElement('button');
    b.className = 'qb';
    b.dataset.q = id;
    const tileIcon = home.querySelector(`[data-go="${id}"] .ico svg`);
    b.innerHTML = `<span class="qi">${tileIcon ? tileIcon.outerHTML : ''}</span>`;
    b.append(label);
    qa.append(b);
  }
  home.prepend(hero);
  const pill = $('.hstat');
  if (pill) hero.after(pill);
  const hi = () => ($('#hhi').textContent = greeting());
  hi();
  setInterval(hi, 60_000);

  /* sections the tab bar jumps to */
  const groups = home.querySelectorAll<HTMLElement>('.hgrp');
  const booking = groups[0],
    tools = groups[1];
  booking?.setAttribute('id', 'hBook');
  tools?.setAttribute('id', 'hTools');

  /* floating tab bar */
  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  bar.setAttribute('aria-label', 'Home menu');
  bar.innerHTML = `
<button class="tb on" data-tab="top">${ICON('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>')}<span>Home</span></button>
<button class="tb" data-tab="hBook">${ICON('<path d="M9.5 12V9.5a2.5 2.5 0 1 1 5 0V12"/><path d="M5 12h14a1 1 0 0 1 1 1v3H4v-3a1 1 0 0 1 1-1zM6 20h12"/>')}<span>Booking</span></button>
<button class="fab" data-q="pdf" aria-label="Send files to Synly">${ICON('<path d="M12 5v14M5 12h14"/>')}</button>
<button class="tb" data-tab="hTools">${ICON('<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>')}<span>Tools</span></button>`;
  // the existing light / dark button becomes the last tab (keeps its id and behaviour)
  const thm = $('#thm');
  if (thm) {
    thm.classList.add('tb');
    const label = document.createElement('span');
    label.textContent = 'Theme';
    thm.append(label);
    bar.append(thm);
  }
  document.body.append(bar);

  const jump = (id: string) => {
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (id == 'top') return scrollTo({ top: 0, behavior: smooth });
    const el = document.getElementById(id);
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - 76, behavior: smooth });
  };
  document.addEventListener('click', (e) => {
    const q = closest(e, '[data-q]');
    if (q) return go(q.dataset.q);
    const t = closest(e, '.tabbar [data-tab]');
    if (t) jump(t.dataset.tab);
  });

  /* highlight the tab for the part of Home on screen */
  const tabs = [...bar.querySelectorAll<HTMLElement>('[data-tab]')];
  let raf = 0;
  const mark = () => {
    raf = 0;
    let cur = 'top';
    for (const id of ['hBook', 'hTools']) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top < innerHeight * 0.45) cur = id;
    }
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.tab == cur));
  };
  addEventListener('scroll', () => (raf ||= requestAnimationFrame(mark)), { passive: true });
}
