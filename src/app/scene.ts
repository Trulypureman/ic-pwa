/**
 * The illustrated stationery world behind every screen.
 *
 * One tall SVG fixed behind the page:
 *   top     a study room at dusk: bookshelves, a hanging lamp, drifting sticky notes
 *   middle  the surface of an ink sea: a paper boat and a stack of books with a pencil cup
 *   bottom  under the ink: ruled notebook lines, paper planes gliding past like fish,
 *           eraser bits rising like bubbles, pencils and crayons standing like coral
 *
 * Scrolling a screen slides the scene up, so long screens "sink" into the ink.
 * Colours come from CSS variables (--sc-*), so light and dark mode each have their own look.
 * Only transform and opacity move, the cheapest things for a phone to animate.
 * With "reduce motion" on, nothing moves and the scene stays still.
 */

const W = 400,
  H = 1800,
  SEA = 640; // where the ink surface is

const still = matchMedia('(prefers-reduced-motion: reduce)');

/** Small seeded random numbers, so the scene looks the same every time. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function shelf(r: () => number, x0: number, x1: number, y: number) {
  const pal = ['--sc-b1', '--sc-b2', '--sc-b3', '--sc-b4', '--sc-b5'];
  let x = x0,
    out = '';
  while (x < x1) {
    const w = 7 + r() * 9,
      h = 34 + r() * 26,
      tilt = r() < 0.12 ? (r() < 0.5 ? -8 : 8) : 0;
    out += `<rect x="${x.toFixed(1)}" y="${(y - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="var(${pal[Math.floor(r() * pal.length)]})" transform="rotate(${tilt} ${(x + w / 2).toFixed(1)} ${y})"/>`;
    x += w + 1.5;
  }
  return (
    out + `<rect x="${x0 - 6}" y="${y}" width="${x1 - x0 + 12}" height="7" rx="2" fill="var(--sc-wood)"/>`
  );
}

const plane = (s: number) =>
  `<g transform="scale(${s})"><path d="M0 0 L34 9 L0 18 L7 9 Z" fill="var(--sc-paper)"/><path d="M7 9 L34 9 L0 18 Z" fill="var(--sc-paper2)"/></g>`;

function build(): string {
  const r = rng(7);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sc-sky1)"/><stop offset=".55" stop-color="var(--sc-sky2)"/><stop offset="1" stop-color="var(--sc-sky3)"/></linearGradient>
<linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sc-ink1)"/><stop offset="1" stop-color="var(--sc-ink2)"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="var(--sc-glow)" stop-opacity=".55"/><stop offset="1" stop-color="var(--sc-glow)" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${SEA + 10}" fill="url(#sky)"/>`;
  // bookshelves on both walls
  s += `<g opacity=".9">${shelf(r, -4, 110, 230)}${shelf(r, -4, 92, 330)}${shelf(r, -4, 120, 430)}${shelf(r, 300, 404, 260)}${shelf(r, 286, 404, 380)}${shelf(r, 312, 404, 500)}</g>`;
  // hanging lamp with a soft glow
  s += `<line x1="250" y1="0" x2="250" y2="120" stroke="var(--sc-wood)" stroke-width="2"/>
<circle class="sc-glow" cx="250" cy="150" r="110" fill="url(#glow)"/>
<path d="M226 120 h48 l14 34 h-76 z" fill="var(--sc-lamp)"/><ellipse cx="250" cy="154" rx="38" ry="5" fill="var(--sc-glow)" opacity=".8"/>`;
  // drifting sticky notes (the "clouds")
  [
    [70, 90, '--sc-note1', -8, 0],
    [180, 210, '--sc-note2', 6, 1],
    [330, 140, '--sc-note3', -4, 2],
    [120, 470, '--sc-note1', 10, 3],
  ].forEach(([x, y, c, rot, i]) => {
    s += `<g class="sc-note sc-n${i}" style="transform-origin:${x}px ${y}px"><rect x="${+x - 17}" y="${+y - 17}" width="34" height="34" rx="2" fill="var(${c})" transform="rotate(${rot} ${x} ${y})" opacity=".85"/></g>`;
  });
  // the ink sea and its ruled lines
  s += `<path d="M0 ${SEA} q25 -8 50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 t50 0 V${H} H0 Z" fill="url(#ink)"/>`;
  for (let y = SEA + 30; y < H; y += 28)
    s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="var(--sc-rule)" stroke-width="1.2"/>`;
  s += `<line x1="44" y1="${SEA + 6}" x2="44" y2="${H}" stroke="var(--sc-margin)" stroke-width="1.6"/>`;
  // stack of books with a pencil cup and a little plant (the "island")
  s += `<g transform="translate(278 ${SEA - 6})">
<rect x="0" y="-14" width="96" height="14" rx="2" fill="var(--sc-b2)"/><rect x="6" y="-27" width="84" height="13" rx="2" fill="var(--sc-b4)"/><rect x="-2" y="-39" width="90" height="12" rx="2" fill="var(--sc-b1)"/>
<rect x="18" y="-70" width="22" height="31" rx="3" fill="var(--sc-cup)"/>
<rect x="21" y="-96" width="4" height="30" fill="var(--sc-b5)" transform="rotate(-8 23 -70)"/><rect x="28" y="-100" width="4" height="34" fill="var(--sc-b3)"/><rect x="34" y="-92" width="4" height="26" fill="var(--sc-b1)" transform="rotate(10 36 -70)"/>
<path d="M66 -39 c-2 -20 -14 -26 -18 -40 c10 4 18 12 20 24 c2 -14 10 -24 20 -28 c-4 16 -14 22 -16 44 z" fill="var(--sc-leaf)"/></g>`;
  // paper boat on the surface
  s += `<g class="sc-boat" style="transform-origin:120px ${SEA}px"><path d="M92 ${SEA - 4} h56 l-10 14 h-36 z" fill="var(--sc-paper)"/><path d="M118 ${SEA - 4} l2 -30 l18 30 z" fill="var(--sc-paper2)"/></g>`;
  // paper planes gliding under the ink (the "fish")
  [
    [760, 1, 26],
    [930, 0.7, 34],
    [1120, 1.2, 22],
    [1340, 0.8, 30],
    [1520, 1, 38],
  ].forEach(([y, sc, dur], i) => {
    s += `<g class="sc-plane" style="--y:${y}px;--d:${dur}s;--dl:${-i * 7}s;--dir:${i % 2 ? -1 : 1}"><g class="sc-bob">${plane(sc)}</g></g>`;
  });
  // eraser bits rising (the "bubbles")
  for (let i = 0; i < 12; i++) {
    const x = 20 + r() * 360,
      y = 900 + r() * 800;
    s += `<rect class="sc-bit" x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(3 + r() * 4).toFixed(1)}" height="${(3 + r() * 4).toFixed(1)}" rx="1" fill="var(--sc-bit)" style="--d:${(9 + r() * 10).toFixed(1)}s;--dl:${(-r() * 18).toFixed(1)}s"/>`;
  }
  // pencils and crayons standing on the bottom (the "coral")
  const floor = H - 10,
    cols = ['--sc-b1', '--sc-b2', '--sc-b3', '--sc-b4', '--sc-b5'];
  [8, 24, 38, 352, 366, 382].forEach((x, i) => {
    const h = 70 + ((i * 37) % 60);
    s += `<g transform="rotate(${(i % 2 ? 1 : -1) * (4 + (i % 3) * 3)} ${x + 5} ${floor})"><rect x="${x}" y="${floor - h}" width="10" height="${h}" rx="1" fill="var(${cols[i % 5]})"/><path d="M${x} ${floor - h} l5 -14 l5 14 z" fill="var(--sc-wood)"/><path d="M${x + 3.4} ${floor - h - 9.5} l1.6 -4.5 l1.6 4.5 z" fill="var(--sc-ink2)"/></g>`;
  });
  return s + '</svg>';
}

/** Add the scene and keep it in step with scrolling. Call once at start-up. */
export function init() {
  const box = document.createElement('div');
  box.id = 'scene';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = build();
  document.body.prepend(box);
  const svg = box.firstElementChild as SVGSVGElement;

  let raf = 0;
  const place = () => {
    raf = 0;
    const vh = innerHeight,
      // the scene is drawn as wide as the screen, so its height follows the width
      sceneH = (innerWidth / W) * H,
      maxScroll = Math.max(1, document.documentElement.scrollHeight - vh),
      travel = Math.max(0, sceneH - vh),
      // short screens move a little; long ones reach the bottom of the ink
      y = still.matches ? 0 : Math.min(travel, (scrollY / maxScroll) * Math.min(travel, maxScroll * 0.9));
    svg.style.transform = `translate3d(0, ${-y.toFixed(1)}px, 0)`;
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(place);
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  new ResizeObserver(queue).observe(document.body);
  queue();
}
