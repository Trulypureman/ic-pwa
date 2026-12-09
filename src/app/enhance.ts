/**
 * Small UI touches on top of the features: install button, header progress,
 * scroll and reveal effects, button feedback, toast colours, connectivity notes.
 */
import { closest } from '../core/dom';
import { onToast, toast } from '../core/toast';

export function init() {
  const $ = (s: string, r: ParentNode = document): any => r.querySelector(s);
  const $$ = (s: string, r: ParentNode = document): any[] => Array.from(r.querySelectorAll(s));
  const store = {
    get(k, d) {
      try {
        const v = localStorage.getItem(k);
        return v == null ? d : JSON.parse(v);
      } catch (e) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (e) {
        /* storage unavailable */
      }
    },
  };
  const say = (m) => toast(m);
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => !RM.matches;
  const doc = document.documentElement;
  const setMotion = () => doc.classList.toggle('js-motion', motion());
  setMotion();
  if (RM.addEventListener) RM.addEventListener('change', setMotion);
  else if (RM.addListener) RM.addListener(setMotion);

  const home = document.getElementById('vHome');

  /* ---------- home: intro, booking labels, install ---------- */
  if (home) {
    const hd = document.createElement('div');
    hd.className = 'home-hd';
    hd.innerHTML =
      '<h2 class="home-hl">What are we printing today?</h2><p class="home-meta">PARKCITY COMMERCE SQUARE · BINTULU</p>';
    home.prepend(hd);

    const setGo = (id, label) => {
      const g = $('.bkc[data-go="' + id + '"] .go', home);
      if (!g) return;
      const svg = g.querySelector('svg');
      g.textContent = label + (svg ? ' ' : '');
      if (svg) g.append(svg);
    };
    setGo('stamp', 'Order a stamp');
    setGo('tag', 'Order a name tag');

    const hstat = $$('.hstat', home)[0];
    const foot = $$('footer', home)[0];

    const inst = document.createElement('button');
    inst.className = 'ux-install';
    inst.hidden = true;
    inst.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11M7.5 9.5L12 14l4.5-4.5M4 20h16"/></svg>' +
      '<span>Install app</span>';
    if (foot) home.insertBefore(inst, foot);
    else home.append(inst);
    try {
      localStorage.removeItem('uxr');
    } catch (e) {}

    /* (c) install prompt */
    let bip = null;
    const standalone = () =>
      matchMedia('(display-mode: standalone)').matches ||
      matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      bip = e;
      if (!standalone()) inst.hidden = false;
    });
    inst.addEventListener('click', async () => {
      if (!bip) return;
      const p = bip;
      bip = null;
      inst.hidden = true;
      try {
        p.prompt();
        await p.userChoice;
      } catch (e) {
        /* dismissed */
      }
    });
    addEventListener('appinstalled', () => {
      bip = null;
      inst.hidden = true;
      say('App installed — find Synly PS on your home screen');
    });
  }

  /* ---------- header step progress (.hprog after .ht) ---------- */
  const ht = $('header .ht');
  const prog = document.createElement('div');
  prog.className = 'hprog';
  prog.setAttribute('aria-hidden', 'true');
  prog.hidden = true;
  prog.innerHTML =
    '<span class="hprog-t"></span><i class="hprog-bar"><b style="transform:scaleX(0)"></b></i>';
  if (ht) ht.after(prog);
  const progT = prog.querySelector('.hprog-t');
  const progB = prog.querySelector('b');
  const updProg = () => {
    const v = $('.view.in');
    const steps = v ? $$('section h2 i', v).filter((el) => el.offsetParent) : [];
    if (!document.body.classList.contains('sub') || !steps.length) {
      prog.hidden = true;
      return;
    }
    prog.hidden = false;
    let cur = 1;
    for (let i = 0; i < steps.length; i++) {
      if (steps[i].getBoundingClientRect().top <= 100) cur = i + 1;
    }
    progT.textContent = 'STEP ' + cur + ' / ' + steps.length;
    progB.style.transform = 'scaleX(' + cur / steps.length + ')';
  };

  /* ---------- scroll: html.scrolled + progress, rAF throttled ---------- */
  let tick = false;
  const queue = () => {
    if (tick) return;
    tick = true;
    requestAnimationFrame(() => {
      tick = false;
      doc.classList.toggle('scrolled', (window.scrollY || 0) > 8);
      updProg();
      revealVisible();
    });
  };
  addEventListener('scroll', queue, { passive: true });
  const main = $('main');
  if (main)
    new MutationObserver(queue).observe(main, {
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
  new MutationObserver(queue).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  queue();

  /* ---------- step reveal: .rv → .rv-in (IntersectionObserver, once) ---------- */
  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (es) => {
            for (const en of es)
              if (en.isIntersecting) {
                en.target.classList.add('rv-in');
                io.unobserve(en.target);
              }
          },
          { threshold: 0.2 },
        )
      : null;
  const tagRv = (s) => {
    if (s.classList.contains('rv')) return;
    s.classList.add('rv');
    if (io && motion()) io.observe(s);
    else s.classList.add('rv-in');
  };
  const scanRv = () => $$('.view > section').forEach(tagRv);
  /* failsafe (integrator): never leave a step invisible if the observer misses (iframes, odd WebViews) —
   any step whose top is on screen is revealed; runs on every scroll/navigation tick via queue() */
  function revealVisible() {
    const vh = innerHeight || 800;
    $$('.view:not([hidden]) > .rv:not(.rv-in)').forEach((s) => {
      if (s.getBoundingClientRect().top < vh * 0.95) s.classList.add('rv-in');
    });
  }
  scanRv();
  if (main) new MutationObserver(scanRv).observe(main, { childList: true, subtree: true });

  /* ---------- .paper data-cap captions ---------- */
  const CAP = {
    pg: 'A4 · 210 × 297 MM',
    qg: 'A5 ON A4',
    kgv: 'A4 · 210 × 297 MM',
    sp: 'STAMP PREVIEW',
    tp: 'NAME TAG PREVIEW',
  };
  for (const id in CAP) {
    const c = document.getElementById(id);
    const p = c?.closest<HTMLElement>('.paper');
    if (p) p.dataset.cap = CAP[id];
  }
  const phcv = document.getElementById('phcv');
  const phPap = phcv?.closest<HTMLElement>('.paper');
  const setPhCap = () => {
    if (!phPap) return;
    const r = document.querySelector<HTMLInputElement>('input[name=phk]:checked');
    phPap.dataset.cap = r && r.value === 'A4' ? 'A4' : '4R · 102 × 152 MM';
  };
  document.addEventListener('change', (e) => {
    if ((e.target as HTMLInputElement)?.name === 'phk') setPhCap();
  });
  setPhCap();

  /* ---------- toast classes (t-ok/t-err) + success stamp ---------- */
  const tst = document.getElementById('tst');
  const stamp = document.createElement('div');
  stamp.className = 'stamp-ok';
  stamp.setAttribute('aria-hidden', 'true');
  stamp.innerHTML = '<span>SAVED</span>';
  document.body.append(stamp);
  const stampT = stamp.firstElementChild;
  let stT = 0;
  {
    onToast((m) => {
      const msg = String(m == null ? '' : m);
      const ok = /saved|sent|zip saved|page added|installed/i.test(msg);
      const err = /wrong|could not|cannot|not supported|please/i.test(msg);
      if (tst) {
        tst.classList.remove('t-ok', 't-err');
        if (ok) tst.classList.add('t-ok');
        else if (err) tst.classList.add('t-err');
      }
      if (ok) {
        stampT.textContent = /sent/i.test(msg) ? 'SENT' : /added/i.test(msg) ? 'ADDED' : 'SAVED';
        stamp.classList.remove('on');
        void stamp.offsetWidth;
        stamp.classList.add('on');
        clearTimeout(stT);
        stT = window.setTimeout(() => stamp.classList.remove('on'), 1600);
      }
    });
  }

  /* ---------- view-transition title hand-off ---------- */
  document.addEventListener(
    'click',
    (e) => {
      if (!motion() || !document.startViewTransition) return;
      const c = closest(e, '#vHome [data-go]');
      const b = c && c.querySelector('b');
      if (!b) return;
      b.style.viewTransitionName = 'vt-title';
      setTimeout(() => {
        b.style.viewTransitionName = '';
      }, 600);
    },
    true,
  );

  /* ---------- ink-press ripple + haptic tap (motion-gated) ---------- */
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!motion()) return;
      const b = closest(e, 'button.p, button.wa, .bkc, .utc, .pick');
      if (!b) return;
      try {
        if (navigator.vibrate) navigator.vibrate(8);
      } catch (err) {
        /* unsupported */
      }
      if (!b.matches('button.p, button.wa, .bkc, .utc')) return;
      const r = b.getBoundingClientRect();
      const i = document.createElement('i');
      i.className = 'inkfx';
      i.style.left = e.clientX - r.left + 'px';
      i.style.top = e.clientY - r.top + 'px';
      i.addEventListener('animationend', () => i.remove());
      b.append(i);
      setTimeout(() => i.remove(), 900);
    },
    { passive: true },
  );

  /* ---------- busy buttons + #bz register-spin class ---------- */
  const bz = document.getElementById('bz');
  if (bz)
    new MutationObserver(() => bz.classList.toggle('run', !bz.hidden && motion())).observe(bz, {
      attributes: true,
      attributeFilter: ['hidden'],
    });
  const MIN_BUSY = 1200;
  document.addEventListener('click', (e) => {
    const b = closest(e, 'button.p, button.wa');
    if (!b) return;
    b.classList.add('ux-busy');
    const t0 = Date.now();
    const release = () =>
      setTimeout(() => b.classList.remove('ux-busy'), Math.max(0, MIN_BUSY - (Date.now() - t0)));
    if (!bz) {
      release();
      return;
    }
    setTimeout(() => {
      // let the app show the overlay first
      if (bz.hidden) {
        release();
        return;
      }
      const mo = new MutationObserver(() => {
        if (bz.hidden) {
          mo.disconnect();
          release();
        }
      });
      mo.observe(bz, { attributes: true, attributeFilter: ['hidden'] });
      setTimeout(() => {
        mo.disconnect();
        b.classList.remove('ux-busy');
      }, 12000); // failsafe
    }, 80);
  });

  /* ---------- connectivity toasts ---------- */
  addEventListener('offline', () => say("You're offline — tools still work"));
  addEventListener('online', () => say('Back online'));
}
