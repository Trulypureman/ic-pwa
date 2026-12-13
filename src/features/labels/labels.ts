/**
 * Name Labels: a name (plus class and school) repeated on every label of an
 * A4 sticker sheet, printed at real size. Partly used sheets work too: the
 * first labels can be skipped. A small shift fixes printers that print a bit off.
 *
 * Only the style choices are remembered on the phone, never the names.
 */
import { MM, PH, PW } from '../../core/constants';
import { $ } from '../../core/dom';
import { onBeforeExport, outs } from '../../core/output';
import { onRefresh } from '../../core/refresh';
import { state } from '../../core/state';
import { labelRects, sheetOf } from './sheets';

const cv = $<HTMLCanvasElement>('#lbc'),
  cx = cv.getContext('2d')!;
const FONT = '"Atkinson Hyperlegible", Arial, sans-serif';
const INK = { black: '#111', blue: '#1b3f9c', red: '#b3261e' };
const PLACEHOLDER = 'Your name';

const val = (id: string) => ($('#' + id) as HTMLInputElement).value;
const checked = (name: string) => $<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;
const num = (id: string, lo: number, hi: number) => Math.max(lo, Math.min(hi, +val(id) || 0));

let raf = 0;
const render = () => {
  if (!raf) raf = requestAnimationFrame(paint);
};

/** Write the lines inside one label (x, y, w, h in pixels), as large as they fit. */
function text(lines: string[], x: number, y: number, w: number, h: number, ink: string) {
  const lead = 1.18,
    maxW = w * 0.88,
    // size each line could have from the label height alone (name 1, other lines 0.62)
    base = (h * 0.8) / ((1 + 0.62 * (lines.length - 1)) * lead),
    fitW = (t: string, weight: number, size: number) => {
      cx.font = `${weight} ${size}px ${FONT}`;
      return Math.min(size, (size * maxW) / cx.measureText(t).width);
    };
  // a long name shrinks on its own; the other lines stay readable but never bigger than the name
  const nameSize = fitW(lines[0], 700, base),
    sizes = lines.map((t, i) => (i ? fitW(t, 400, Math.min(base * 0.62, nameSize * 0.8)) : nameSize)),
    total = sizes.reduce((a, b) => a + b * lead, 0);
  let ty = y + (h - total) / 2;
  cx.fillStyle = ink;
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  lines.forEach((t, i) => {
    cx.font = `${i ? 400 : 700} ${sizes[i]}px ${FONT}`;
    cx.fillText(t, x + w / 2, ty + (sizes[i] * lead) / 2);
    ty += sizes[i] * lead;
  });
}

function rounded(x: number, y: number, w: number, h: number, r: number) {
  cx.beginPath();
  if (cx.roundRect) cx.roundRect(x, y, w, h, r);
  else cx.rect(x, y, w, h); // older phones
}

function paint() {
  raf = 0;
  saveOpt();
  const sheet = sheetOf(+checked('lbs')!),
    dx = +val('lbx'),
    dy = +val('lby'),
    rects = labelRects(sheet, dx, dy),
    skip = num('lbsk', 0, rects.length - 1),
    name = val('lb1').trim(),
    lines = [name || PLACEHOLDER, val('lb2').trim(), val('lb3').trim()].filter(Boolean),
    ink = name ? INK[checked('lbi')!] || INK.black : '#b9c2be',
    border = $<HTMLInputElement>('#lbbd').checked,
    outline = $<HTMLInputElement>('#lbol').checked;
  $('#lbxo').textContent = dx.toFixed(1) + ' mm';
  $('#lbyo').textContent = dy.toFixed(1) + ' mm';
  cx.fillStyle = '#fff';
  cx.fillRect(0, 0, PW, PH);
  rects.forEach((r, i) => {
    const x = r.x * MM,
      y = r.y * MM,
      w = r.w * MM,
      h = r.h * MM;
    // test print: thin grey outline of every sticker, to hold against the sheet
    if (outline) {
      cx.strokeStyle = '#9aa5a0';
      cx.lineWidth = 2;
      rounded(x, y, w, h, 2 * MM);
      cx.stroke();
    }
    if (i < skip) return;
    if (border) {
      cx.strokeStyle = ink;
      cx.lineWidth = 0.5 * MM;
      const m = Math.min(w, h) * 0.07;
      rounded(x + m, y + m, w - 2 * m, h - 2 * m, 1.5 * MM);
      cx.stroke();
    }
    text(lines, x + w * 0.04, y, w * 0.92, h, ink);
  });
  $('#lbn').textContent = `${rects.length - skip} labels`;
  buttons();
}
/** Save / print need a name, and wait while another file is being made. */
function buttons() {
  const off = !val('lb1').trim() || state.busy;
  ['#lbp', '#lbsh', '#lbj', '#lbt'].forEach((b) => ($(b).disabled = off));
}

/* ---------- style choices, remembered on this phone ---------- */
function saveOpt() {
  try {
    localStorage.lbl = JSON.stringify({
      s: checked('lbs'),
      i: checked('lbi'),
      bd: $<HTMLInputElement>('#lbbd').checked,
      x: val('lbx'),
      y: val('lby'),
    });
  } catch (e) {}
}
function loadOpt() {
  try {
    const o = JSON.parse(localStorage.lbl || '{}');
    const set = (name: string, v: string) => {
      const r = $<HTMLInputElement>(`input[name="${name}"][value="${v}"]`);
      if (r) r.checked = true;
    };
    if (o.s) set('lbs', o.s);
    if (o.i) set('lbi', o.i);
    if (typeof o.bd == 'boolean') $<HTMLInputElement>('#lbbd').checked = o.bd;
    if (o.x) ($('#lbx') as HTMLInputElement).value = o.x;
    if (o.y) ($('#lby') as HTMLInputElement).value = o.y;
  } catch (e) {}
}

/** Wire up the screen. Called once at start-up. */
export function init() {
  loadOpt();
  $('#vLbl').addEventListener('input', render);
  $('#vLbl').addEventListener('change', render);
  $('#lbsk').addEventListener('change', () => {
    const e = $('#lbsk') as HTMLInputElement;
    e.value = String(Math.floor(num('lbsk', 0, sheetOf(+checked('lbs')!).n - 1)));
  });
  $('#lbr').onclick = () => {
    ($('#lbx') as HTMLInputElement).value = ($('#lby') as HTMLInputElement).value = '0';
    render();
  };
  onBeforeExport(cv, () => {
    if (raf) {
      cancelAnimationFrame(raf);
      paint();
    }
  });
  onRefresh(buttons);
  outs(cv, 'Labels-', ['#lbp', '#lbsh', '#lbj', '#lbt']);
  paint();
  // redraw once the label font has loaded (text is measured with it)
  document.fonts?.load(`700 40px ${FONT}`).then(render, () => {});
}
