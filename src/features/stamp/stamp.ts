/**
 * Stamp Booking: the customer designs a rubber stamp (rectangle, round seal or
 * combination) with a live preview; the cashier submits a black-and-white order PDF
 * numbered STMP + 6 digits. Several stamps can go in one order.
 */
import { state } from '../../core/state';
import { busyMsg, job } from '../../core/busy';
import { MM, PH, PW } from '../../core/constants';
import { openCrop, type CropBox } from '../../core/crop';
import { $, closest, rv, sck, sv } from '../../core/dom';
import { kb } from '../../core/files';
import { readImg, thumb, toBlob } from '../../core/image';
import { orderCreated } from '../../core/orders';
import { nextOrder, nxT, saveAll, waSend } from '../../core/output';
import { A4H, A4W, buildPdf } from '../../core/pdf';
import { markSer, newSer } from '../../core/serial';
import { toast } from '../../core/toast';
import { registerCropTarget } from '../../core/crop';
import { onRefresh } from '../../core/refresh';
import { MODELS, fitting, modelLabel, sizeText } from './models';

/* ---------- Stamp booking: design + preview, cashier submits a B&W PDF (STMP + last 4 digits of phone) ---------- */
// All stamp geometry in mm. Rectangle 70 × 25 with 5 mm kept clear on every side; round drawn at its 60 mm maximum.
const SB = { rect: { w: 70, h: 25, m: 5 }, round: { d: 60 }, combo: { w: 80, h: 30, g: 3 } },
  sDims = () => {
    const s2 = sShape();
    return s2 == 'rect'
      ? { w: 70, h: 25 }
      : s2 == 'round'
        ? { w: 60, h: 60 }
        : { w: 80, h: Math.max(30, (30 * (+$('#cz').value || 100)) / 100) };
  },
  sp = $('#sp'),
  spx = sp.getContext('2d');
const sInk = () => rv('sc2'),
  INK = { Blue: '#1f3fa8', Black: '#000' };
const sShape = () => rv('ss'),
  sKind = () => rv('sk');
const sFam = () =>
    ({
      serif: '"Times New Roman",Times,"Liberation Serif","Noto Serif",serif',
      sans: 'Arial,Helvetica,"Liberation Sans",Roboto,sans-serif',
      cond: 'Arial,Helvetica,"Liberation Sans",Roboto,sans-serif',
    })[$('#sf').value],
  sCond = () => ($('#sf').value == 'cond' ? 0.74 : 1);
// "narrow bold": Arial squeezed horizontally, same on every phone
// draw the stamp with its centre at (cx,cy); k = pixels per mm
function drawStamp(x, cx, cy, k, ink = '#000') {
  let fam = sFam(),
    cq = sCond();
  const FAM = {
      serif: ['"Times New Roman",Times,"Liberation Serif","Noto Serif",serif', 1],
      cond: ['Arial,Helvetica,"Liberation Sans",Roboto,sans-serif', 0.74],
    },
    useF = (n) => {
      [fam, cq] = FAM[n];
    },
    wid = (t, wt, f) => {
      x.font = `${wt} ${f}px ${fam}`;
      return x.measureText(t).width * cq;
    },
    put = (t, px, py, wt, f, al, rot = 0) => {
      x.save();
      x.translate(px, py);
      if (rot) x.rotate(rot);
      x.scale(cq, 1);
      x.font = `${wt} ${f}px ${fam}`;
      x.textAlign = al;
      x.fillText(t, 0, 0);
      x.restore();
    };
  x.save();
  x.fillStyle = x.strokeStyle = ink;
  x.textBaseline = 'middle';
  const rectAt = (cx, cy, w, h, m) => {
    const L = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].map(sv).filter(Boolean),
      n = Math.max(1, L.length),
      aw = (w - 2 * m) * k,
      ah = (h - 2 * m) * k,
      lh = ah / n,
      al = $('#ra').value,
      bm = $('#rb').value;
    if (sck('rx') && sShape() == 'rect') {
      x.lineWidth = 0.5 * k;
      x.strokeRect(
        cx - (w * k) / 2 + 0.25 * k,
        cy - (h * k) / 2 + 0.25 * k,
        w * k - 0.5 * k,
        h * k - 0.5 * k,
      );
    }
    const WT = (i) => (bm == 'all' || (bm == 'first' && !i) ? '700' : '400'),
      F0 = lh * 0.84,
      fu = Math.min(F0, ...L.map((t, i) => F0 * Math.min(1, aw / wid(t, WT(i), F0)))); // one letter size for every line, like a real stamp
    L.forEach((t, i) => {
      const wt = WT(i),
        f = fu;
      put(
        t,
        al == 'left' ? cx - aw / 2 : cx,
        cy - ah / 2 + lh * (i + 0.5),
        wt,
        f,
        al == 'left' ? 'left' : 'center',
      );
    });
  };
  const roundAt = (cx, cy, R) => {
    const inner = sck('ci'),
      dbl = sck('cd'),
      star = sck('cs'),
      top = sv('c1'),
      bot = sv('c2'),
      C = ['c3', 'c4', 'c5'].map(sv).filter(Boolean);
    x.lineWidth = 0.8 * k;
    x.beginPath();
    x.arc(cx, cy, R - 0.4 * k, 0, 7);
    x.stroke();
    if (dbl) {
      x.lineWidth = 0.4 * k;
      x.beginPath();
      x.arc(cx, cy, R - 1.6 * k, 0, 7);
      x.stroke();
    }
    const edge = dbl ? R - 1.8 * k : R - 0.8 * k,
      ri = inner ? R * 0.58 : 0;
    if (inner) {
      x.lineWidth = 0.6 * k;
      x.beginPath();
      x.arc(cx, cy, ri, 0, 7);
      x.stroke();
    }
    const zOut = edge - 0.7 * k,
      zIn = inner ? ri + 1 * k : edge - R * 0.27,
      zone = zOut - zIn,
      rm = (zIn + zOut) / 2,
      both = top && bot,
      D = Math.PI / 180;
    // one letter size for the ring, as tall as the band allows; shrink only if the text is too long
    let f = (zone / 0.72) * 0.92;
    const nat = (t) => {
      if (!t) return 0;
      const W = [...t].map((c) => wid(c, '700', f));
      return (W.reduce((a, b) => a + b, 0) + 0.06 * f * (W.length - 1)) / rm;
    };
    const total = (both ? 360 - (star ? 2 * 26 : 2 * 12) : star ? 305 : 330) * D;
    let nT = nat(top),
      nB = nat(bot);
    if (nT + nB > total) {
      const q = total / (nT + nB);
      f *= q;
      nT *= q;
      nB *= q;
    }
    const share = nT + nB ? total / (nT + nB) : 1,
      maxT = both ? nT * Math.max(1, share) : total,
      maxB = both ? nB * Math.max(1, share) : total;
    const cap = 0.72 * f,
      arc = (t, isTop, max) => {
        if (!t) return 0;
        const ch = [...t],
          W = ch.map((c) => wid(c, '700', f)),
          sum = W.reduce((a, b) => a + b, 0);
        let tr = 0.06 * f;
        if (ch.length > 1) tr = Math.min(0.25 * f, Math.max(tr, (max * rm - sum) / (ch.length - 1))); // spread short text round the ring like a real seal
        const span = (sum + tr * (ch.length - 1)) / rm,
          rb = isTop ? rm - cap / 2 : rm + cap / 2;
        let a = isTop ? -Math.PI / 2 - span / 2 : Math.PI / 2 + span / 2;
        x.textBaseline = 'alphabetic';
        ch.forEach((c, i) => {
          const da = W[i] / rm,
            m = isTop ? a + da / 2 : a - da / 2;
          put(
            c,
            cx + rb * Math.cos(m),
            cy + rb * Math.sin(m),
            '700',
            f,
            'center',
            isTop ? m + Math.PI / 2 : m - Math.PI / 2,
          );
          a = isTop ? a + (W[i] + tr) / rm : a - (W[i] + tr) / rm;
        });
        x.textBaseline = 'middle';
        return span;
      };
    const sT = arc(top, 1, maxT),
      sB = arc(bot, 0, maxB);
    if (star && (top || bot)) {
      x.font = `400 ${Math.min(f * 1.1, zone * 0.95)}px ${sFam()}`;
      x.textAlign = 'center';
      const st = (g) => x.fillText('★', cx + rm * Math.cos(g), cy + rm * Math.sin(g));
      if (both) {
        const g = (sT - sB) / 4;
        st(g);
        st(Math.PI - g);
      } else st(top ? Math.PI / 2 : -Math.PI / 2);
    }
    const rc = (inner ? ri : zIn) - 1.2 * k,
      n = C.length;
    if (n) {
      const lh = Math.min(rc * 0.62, (1.6 * rc) / n);
      C.forEach((t, i) => {
        const dy = (i - (n - 1) / 2) * lh,
          hw = Math.sqrt(Math.max(0, rc * rc - (Math.abs(dy) + lh / 2) ** 2)) * 1.85;
        let g = lh * 0.78;
        const tw = wid(t, '700', g);
        if (tw > hw) g *= hw / tw;
        put(t, cx, cy + dy, '700', g, 'center');
      });
    }
  };
  const sh = sShape();
  if (sh == 'rect') {
    const { w, h, m } = SB.rect;
    rectAt(cx, cy, w, h, m);
  } else if (sh == 'round') roundAt(cx, cy, (SB.round.d / 2) * k);
  else {
    const { w, h, g } = SB.combo,
      D = (h * (+$('#cz').value || 100)) / 100,
      left = $('#cside').value != 'right',
      sx = left ? cx - (w * k) / 2 + (D * k) / 2 : cx + (w * k) / 2 - (D * k) / 2,
      tw = w - D - g,
      tx = left
        ? cx - (w * k) / 2 + (D + g + tw / 2) * k
        : cx -
          (w * k) / 2 +
          (tw / 2) *
            k; /* seal size follows the slider; the text gets the rest */ /* combination: round seal beside the text lines */
    useF('cond');
    roundAt(sx, cy, (D / 2) * k);
    useF('serif');
    if (['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].some((id) => sv(id))) rectAt(tx, cy, tw, h, 2.5);
  }
  x.restore();
}
function sHasText() {
  const s2 = sShape(),
    R8 = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'],
    C5 = ['c1', 'c2', 'c3', 'c4', 'c5'];
  return (s2 == 'rect' ? R8 : s2 == 'round' ? C5 : [...R8, ...C5]).some((id) => $('#' + id).value.trim());
}
export const sReady = () => sHasText() || (typeof SA != 'undefined' && SA.length > 0);
// a sample attachment is enough, text lines are then optional
// show text lines one at a time (at least 3, plus one empty after the last filled); extra seal text only when asked or filled
let cMore = false;
function sFields() {
  const R = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'];
  let last = 0;
  R.forEach((id, i) => {
    if ($('#' + id).value.trim()) last = i + 1;
  });
  const show = Math.min(8, Math.max(3, last + 1, sFields.n || 0));
  R.forEach((id, i) => ($('#' + id).hidden = i >= show));
  $('#radd').hidden = show >= 8;
  sFields.n = show;
  const ex = cMore || ['c2', 'c4', 'c5'].some((id) => $('#' + id).value.trim());
  ['c2', 'c4', 'c5'].forEach((id) => ($('#' + id).hidden = !ex));
  $('#cmore').hidden = ex;
}
/** How many text-line fields are showing (grows as lines are filled). */
sFields.n = 0;
function sPreview() {
  const rect = sShape() == 'rect';
  $('#sf').value = rect ? 'serif' : 'cond';
  /* lettering style follows the shape, like the shop's own stamps */ const cmb = sShape() == 'combo';
  $('#stR').hidden = !(rect || cmb);
  $('#stC').hidden = rect;
  $('#stCh').hidden = $('#stRh').hidden = !cmb;
  $('#optR').hidden = !(rect || cmb);
  $('#rxw').hidden = cmb;
  $('#optC').hidden = rect;
  $('#optK').hidden = !cmb;
  $('#czv').textContent = $('#cz').value + '%';
  sFields();
  const dm = sDims(),
    W = 1200,
    H = Math.round(((W - 80) * dm.h) / dm.w + 80);
  if (sp.height != H) sp.height = H;
  spx.fillStyle = '#fff';
  spx.fillRect(0, 0, W, H);
  const k = Math.min((W - 80) / dm.w, (H - 80) / dm.h);
  if (!sHasText() && typeof SA != 'undefined' && SA.length) {
    spx.fillStyle = '#5a6e62';
    spx.textAlign = 'center';
    spx.textBaseline = 'middle';
    spx.font = `600 ${rect ? 46 : 60}px "IBM Plex Sans",Arial,sans-serif`;
    spx.fillText('Sample attached', W / 2, H / 2 - (rect ? 30 : 40));
    spx.font = `500 ${rect ? 34 : 44}px "IBM Plex Sans",Arial,sans-serif`;
    spx.fillText('No text needed: our staff will follow your sample', W / 2, H / 2 + (rect ? 30 : 40));
  } else drawStamp(spx, W / 2, H / 2, k, INK[sInk()]);
  $('#sb').disabled = state.busy || !(sReady() || SO.length);
  $('#sph').textContent = rect
    ? 'Preview in your ink colour. Rectangle up to 7 × 2.5 cm; final size is chosen by our staff to suit your text.'
    : cmb
      ? 'Preview in your ink colour. Combination stamp: our staff choose the model and size to suit your text.'
      : 'Preview in your ink colour at maximum size (6 cm across). Our staff choose the final size to suit your text.';
  sFit();
}

/* ---------- which stamp models fit (models.ts) ---------- */
const sLines = () =>
  ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].filter((k) => $('#' + k).value.trim()).length;
/** Pick lists for the cashier's Model boxes, one per shape. */
function sModelLists() {
  for (const shape of ['rect', 'round']) {
    const dl = document.createElement('datalist');
    dl.id = 'dm-' + shape;
    for (const m of MODELS.filter((x) => x.shape == shape)) {
      const o = document.createElement('option');
      o.value = modelLabel(m);
      dl.append(o);
    }
    document.body.append(dl);
  }
}
const listFor = (shape: string) => (shape == 'round' ? 'dm-round' : shape == 'rect' ? 'dm-rect' : '');
/** Show the models that fit, and offer them to the cashier as one-tap choices. */
function sFit() {
  const shape = sShape(),
    n = sLines(),
    fits = fitting(shape, n),
    hint = $('#sfit'),
    sug = $('#smsug');
  $('#sm').setAttribute('list', listFor(shape));
  hint.hidden = sug.hidden = !(shape == 'round' || (shape == 'rect' && n > 0));
  if (hint.hidden) return;
  if (shape == 'rect' && !fits.length) {
    hint.textContent = `${n} lines is more than our self-ink models hold (up to 6). Our staff will advise.`;
    sug.hidden = true;
    return;
  }
  hint.textContent =
    (shape == 'round' ? 'Round self-ink models: ' : `Self-ink models for ${n} line${n > 1 ? 's' : ''}: `) +
    fits.map((m) => `${m.name} (${sizeText(m)})`).join(', ') +
    '.';
  sug.replaceChildren(
    ...fits.map((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.model = modelLabel(m);
      b.textContent = m.name;
      return b;
    }),
  );
}
let sId = newSer('STMP');
const sDig = () => $('#st').value.replace(/\D/g, ''),
  sName = () => sId,
  sShow = () => ($('#ssn').textContent = sId);
// A4 order sheet: details + stamp at actual size + 2x enlargement for checking
function sSheet(no, imgs = [], other = [], ttl) {
  const np = imgs.length;
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const x = c.getContext('2d'),
    F = '"IBM Plex Sans",Arial,sans-serif',
    k = MM,
    L = 20 * k,
    cmb = sShape() == 'combo',
    rect = sShape() == 'rect' || cmb; /* combination is wide like a rectangle */
  x.fillStyle = '#fff';
  x.fillRect(0, 0, PW, PH);
  x.fillStyle = '#000';
  x.textBaseline = 'alphabetic';
  x.font = `800 ${9 * k}px ${F}`;
  x.fillText(ttl || 'Stamp order', L, 30 * k);
  x.textAlign = 'right';
  x.fillText(no, PW - L, 30 * k);
  x.textAlign = 'left';
  x.font = `500 ${3.1 * k}px ${F}`;
  x.fillText(
    'Synly Trading & Bookstore Sdn Bhd · Lot 290-292, Parkcity Commerce Square, 97000 Bintulu · 086-337 891',
    L,
    38 * k,
  );
  x.fillRect(L, 42 * k, PW - 2 * L, 0.5 * k);
  const d = new Date(Date.now() + 8 * 36e5),
    dt = d.toISOString().slice(0, 16).replace('T', ' ');
  const rows = [
    ['Series no.', no],
    ['Date / time', dt],
    ['Customer', sv('sn') || '-'],
    ['Phone', sv('st')],
    [
      'Shape',
      cmb
        ? 'Combination: round seal + text (size per model), seal on ' +
          $('#cside').value +
          ', seal size ' +
          $('#cz').value +
          '%' +
          (sck('cd') ? ', double ring' : '') +
          (sck('ci') ? ', inner circle' : '')
        : rect
          ? 'Rectangle (max 7 × 2.5 cm)'
          : 'Round (max 6 cm across)' +
            (sck('cd') ? ', double ring' : '') +
            (sck('ci') ? ', inner circle' : ''),
    ],
    ...(rect ? [['Alignment', $('#ra').value == 'left' ? 'Left' : 'Centre']] : []),
    ['Stamp type', sKind()],
    ['Ink colour', sInk()],
    ['Model', sv('sm') || '-'],
    ['Cashier', sv('scs')],
    [
      'Sample',
      SA.length
        ? (np ? np + ' photo' + (np > 1 ? 's' : '') + ' (below)' : '') +
          (np && other.length ? ' + ' : '') +
          (other.length
            ? other
                .map((f) => f.name)
                .join(', ')
                .slice(0, 60)
            : '')
        : '-',
    ],
    ['Remark', $('#srm').value.trim().replace(/\s+/g, ' ') || '-'],
  ];
  let y = 52 * k;
  rows.forEach(([a, b]) => {
    x.font = `500 ${4.2 * k}px ${F}`;
    x.fillStyle = '#555';
    x.fillText(a, L, y);
    x.fillStyle = '#000';
    x.font = `700 ${4.6 * k}px ${F}`;
    const mw = PW - L - (L + 42 * k),
      ws = String(b).split(' '),
      ln = [];
    let cur = '';
    for (const w of ws) {
      const t = cur ? cur + ' ' + w : w;
      if (x.measureText(t).width > mw && cur) {
        ln.push(cur);
        cur = w;
      } else cur = t;
    }
    ln.push(cur); /* long values (remark) wrap, max 3 lines */
    ln.slice(0, 3).forEach((t, i) => {
      x.fillText(i == 2 && ln.length > 3 ? t + '…' : t, L + 42 * k, y);
      y += (i < Math.min(3, ln.length) - 1 ? 5.6 : 7) * k;
    });
  });
  y += 2 * k;
  x.fillStyle = '#555';
  x.font = `500 ${4.2 * k}px ${F}`;
  x.fillText('Text', L, y);
  x.fillStyle = '#000';
  x.font = `600 ${4.4 * k}px ${F}`;
  const TL = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].map(
      (id, i) => sv(id) && `Line ${i + 1}: ${sv(id)}`,
    ),
    TC = [
      sv('c1') && (cmb ? 'Seal around: ' : 'Around: ') + sv('c1'),
      sv('c2') && (cmb ? 'Seal bottom: ' : 'Bottom: ') + sv('c2'),
      ...['c3', 'c4', 'c5'].map((id, i) => sv(id) && `${cmb ? 'Seal centre' : 'Centre'} ${i + 1}: ${sv(id)}`),
    ],
    T = cmb ? [...TL, ...TC] : rect ? TL : TC;
  if (!sHasText()) T.splice(0, T.length, 'As per attached sample');
  T.filter(Boolean).forEach((t) => {
    x.fillText(t, L + 42 * k, y);
    y += 6 * k;
  });
  y += 6 * k;
  x.fillRect(L, y, PW - 2 * L, 0.3 * k);
  y += 10 * k;
  const yEnd = PH - 48 * k,
    UW = PW - 2 * L,
    lab = (t, X, Y) => {
      x.fillStyle = '#555';
      x.font = `600 ${4 * k}px ${F}`;
      x.textAlign = 'left';
      x.fillText(t, X, Y);
    };
  // everything stays on this one page. With a sample: stamp on the left, sample on the right using all the height left.
  const hasS = np || other.length,
    ht = sHasText(),
    sh = sDims().h,
    sw = sDims().w,
    avail = (yEnd - y) / k - 4; // mm
  let colW = UW / k; // mm width for the stamp drawings
  if (ht) {
    if (hasS) colW = sw + 4;
    const z1 = Math.min(1, avail / sh),
      dx = L; // actual size, scaled down only if the page is full
    lab(
      cmb
        ? 'Layout preview (final size per model)'
        : rect
          ? z1 < 1
            ? `Actual size (shown at ${Math.round(z1 * 100)}%)`
            : 'Actual size'
          : z1 < 1
            ? `Maximum size (shown at ${Math.round(z1 * 100)}%)`
            : 'Maximum size (final size per model)',
      dx,
      y,
    );
    let yy = y + 4 * k;
    if (rect) {
      x.strokeStyle = '#bbb';
      x.setLineDash([2 * k, 1.5 * k]);
      x.lineWidth = 0.3 * k;
      x.strokeRect(dx, yy, sw * z1 * k, sh * z1 * k);
      x.setLineDash([]);
    }
    drawStamp(x, dx + (sw * z1 * k) / 2, yy + (sh * z1 * k) / 2, z1 * k);
    yy += sh * z1 * k + 10 * k;
    if (rect) {
      const zb = Math.min(2, (colW - 2) / sw, ((yEnd - yy) / k - 6) / sh),
        zs = Math.min(2, (UW / k - sw - 8) / sw, avail / sh);
      if (zb >= 1.25) {
        lab(`Enlarged ${Math.round(zb * 10) / 10}×`, dx, yy);
        yy += 4 * k;
        drawStamp(x, dx + (sw * zb * k) / 2, yy + (sh * zb * k) / 2, zb * k);
      } // below
      else if (!hasS && zs >= 1.2) {
        lab(`Enlarged ${Math.round(zs * 10) / 10}×`, L + (sw + 8) * k, y);
        drawStamp(x, L + (sw + 8) * k + (sw * zs * k) / 2, y + 4 * k + (sh * zs * k) / 2, zs * k);
      }
    }
  } // beside
  if (hasS) {
    const X0 = ht ? L + (colW + 6) * k : L,
      W0 = PW - L - X0;
    x.save();
    x.beginPath();
    x.rect(X0, y - 6 * k, W0, 10 * k);
    x.clip();
    lab(
      'Customer sample' +
        (other.length ? ` (+ ${other.length} file${other.length > 1 ? 's' : ''} sent with this PDF)` : ''),
      X0,
      y,
    );
    x.restore();
    let y0 = y + 4 * k;
    if (other.length) {
      x.fillStyle = '#000';
      x.font = `500 ${3.4 * k}px ${F}`;
      other.slice(0, 3).forEach((f) => {
        x.fillText('• ' + f.name.slice(0, 40), X0, y0 + 3 * k);
        y0 += 5 * k;
      });
      y0 += 2 * k;
    }
    const n = np;
    if (n) {
      const cols = n == 1 ? 1 : n <= 4 ? 2 : 3,
        rows = Math.ceil(n / cols),
        G = 3 * k,
        cw = (W0 - (cols - 1) * G) / cols,
        ch = (yEnd - y0 - (rows - 1) * G) / rows;
      imgs.forEach((im, i) => {
        const cx0 = X0 + (i % cols) * (cw + G),
          cy0 = y0 + Math.floor(i / cols) * (ch + G),
          z2 = Math.min(cw / im.width, ch / im.height),
          dw = im.width * z2,
          dh = im.height * z2;
        x.drawImage(im, cx0 + (cw - dw) / 2, cy0, dw, dh);
        x.strokeStyle = '#ccc';
        x.lineWidth = 0.3 * k;
        x.strokeRect(cx0 + (cw - dw) / 2, cy0, dw, dh);
      });
    }
  }
  x.fillStyle = '#000';
  x.fillRect(L, PH - 40 * k, 80 * k, 0.4 * k);
  x.fillRect(PW - L - 80 * k, PH - 40 * k, 80 * k, 0.4 * k);
  x.fillStyle = '#555';
  x.font = `500 ${3.8 * k}px ${F}`;
  x.textAlign = 'left';
  x.fillText('Customer confirms the order above', L, PH - 34 * k);
  x.textAlign = 'right';
  x.fillText('Cashier: ' + sv('scs'), PW - L, PH - 34 * k);
  return c;
}
/* customer sample files: photos are printed on the one-page order sheet; PDFs and other files are shared alongside it */
/** A sample file; a cropped photo remembers its original (_src) and crop box (_st) so it can be re-cropped. */
type SampleFile = File & { _src?: File; _st?: CropBox };
const SA: SampleFile[] = [],
  sal = $('#sal'),
  sa0 = $('#sa0'),
  sain = sa0.querySelector('input');
const isPdf = (f) => /pdf/.test(f.type) || /\.pdf$/i.test(f.name || '');
function salist() {
  if (typeof sPreview == 'function') setTimeout(sPreview);
  sal.innerHTML = '';
  SA.forEach((f, i) => {
    const d = document.createElement('div');
    d.className = 'af';
    const th =
      isPdf(f) || !/^image\//.test(f.type)
        ? `<div class="pdf">${isPdf(f) ? 'PDF' : 'FILE'}</div>`
        : `<img alt="" src="${URL.createObjectURL(f)}">`;
    d.innerHTML = `${th}<span></span>${/^image\//.test(f.type) && !isPdf(f) ? `<button data-c="${i}" aria-label="Crop">&#9986; Crop</button>` : ''}<button data-i="${i}" aria-label="Remove">&#10005;</button>`;
    const sp2 = d.querySelector('span');
    sp2.textContent = f.name;
    const sm = document.createElement('small');
    sm.textContent = kb(f.size);
    sp2.append(sm);
    sal.append(d);
  });
}
function saAdd(fs) {
  for (const f of fs) if (f && f.size && SA.length < 10) SA.push(f);
  if (fs.length && SA.length >= 10) toast('Up to 10 sample files.');
  salist();
}
// crop result replaces the attachment with a JPEG; the original is kept so it can be re-cropped
let ai = 0;
export async function acrop(c, st) {
  const f = SA[ai];
  if (!f) return;
  const b = await toBlob(c, 0.92),
    n: SampleFile = new File([b], (f._src || f).name.replace(/\.[^.]+$/, '') + '-cropped.jpg', {
      type: 'image/jpeg',
    });
  n._src = f._src || f;
  n._st = { ...st };
  SA[ai] = n;
  salist();
}
async function sampleImgs() {
  const imgs = [],
    other = [];
  for (const f of SA) {
    const c =
      !isPdf(f) && /^image\//.test(f.type || 'image/') ? await new Promise((ok) => readImg(f, ok, 1)) : null;
    if (c) imgs.push(c);
    else other.push(f);
  }
  return { imgs, other };
}
let sFile = null,
  sOther = [];
/* ---- several stamps in one order: each stamp is a snapshot of the designer ---- */
export const SF = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'c1', 'c2', 'c3', 'c4', 'c5'],
  SC = ['rx', 'ci', 'cd', 'cs'],
  SR = ['ss', 'sk', 'sc2'],
  SO = [];
let sEdit = -1;
/** One line for the staff order book, e.g. "Rectangle · Self-ink · Blue ink · model S-844 · SYNLY TRADING". */
function stampLine(o) {
  const shape = { rect: 'Rectangle', round: 'Round', combo: 'Combination' }[o.r.ss] || o.r.ss,
    text = SF.map((k) => (o.v[k] || '').trim()).find(Boolean);
  return [shape, o.r.sk, o.r.sc2 + ' ink', o.model && 'model ' + o.model, text || 'from sample']
    .filter(Boolean)
    .join(' · ');
}
function sSnap() {
  const o: Record<string, any> = {
    v: {},
    c: {},
    r: {},
    ra: $('#ra').value,
    rb: $('#rb').value,
    cs: $('#cside').value,
    cz: $('#cz').value,
    samples: [...SA],
    model: $('#sm').value,
  };
  SF.forEach((k) => (o.v[k] = $('#' + k).value));
  SC.forEach((k) => (o.c[k] = $('#' + k).checked));
  SR.forEach((k) => (o.r[k] = rv(k)));
  return o;
}
function sLoad(o) {
  SF.forEach((k) => ($('#' + k).value = o.v[k] || ''));
  SC.forEach((k) => ($('#' + k).checked = !!o.c[k]));
  SR.forEach((k) => {
    const e = document.querySelector<HTMLInputElement>(`input[name=${k}][value="${o.r[k]}"]`);
    if (e) e.checked = true;
  });
  $('#ra').value = o.ra;
  $('#rb').value = o.rb;
  $('#cside').value = o.cs || 'left';
  $('#cz').value = o.cz || 100;
  cMore = false;
  sFields.n = 0;
  SA.length = 0;
  SA.push(...o.samples);
  $('#sm').value = o.model || '';
  $('#sf').value = o.r.ss == 'rect' ? 'serif' : 'cond';
}
const sWith = (o, fn) => {
  const cur = sSnap();
  sLoad(o);
  try {
    return fn();
  } finally {
    sLoad(cur);
  }
};
const sDesc = (o) => {
  const t = SF.map((k) => o.v[k]).filter(Boolean);
  return (
    { rect: 'Rectangle', round: 'Round', combo: 'Combination' }[o.r.ss] +
    ' · ' +
    o.r.sk +
    ' · ' +
    o.r.sc2 +
    ' ink' +
    (t.length ? '' : ' · sample only')
  );
};
function sThumb(o) {
  return sWith(o, () => {
    const c = document.createElement('canvas'),
      dm = sDims();
    c.width = 420;
    c.height = Math.round((390 * dm.h) / dm.w + 30);
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    if (sHasText())
      drawStamp(
        x,
        c.width / 2,
        c.height / 2,
        Math.min((c.width - 30) / dm.w, (c.height - 30) / dm.h),
        INK[sInk()],
      );
    else {
      x.fillStyle = '#5a6e62';
      x.font = '600 30px Arial';
      x.textAlign = 'center';
      x.fillText('Sample attached', c.width / 2, c.height / 2);
    }
    return c.toDataURL('image/png');
  });
}
function sOrder() {
  const n = SO.length;
  $('#sos').hidden = !n;
  $('#soc').textContent = n + ' stamp' + (n > 1 ? 's' : '') + ' added';
  $('#son').textContent = n + 1;
  $('#sol').innerHTML = '';
  SO.forEach((o, i) => {
    const d = document.createElement('div');
    d.className = 'so';
    d.innerHTML = `<img alt="Stamp ${i + 1}" src="${o.th}"><span><b>Stamp ${i + 1}</b><small></small></span><button data-e="${i}">Edit</button><button data-x="${i}" aria-label="Remove stamp ${i + 1}">&#10005;</button>`;
    d.querySelector('small').textContent =
      sDesc(o) + (SF.map((k) => o.v[k]).find(Boolean) ? ' · ' + SF.map((k) => o.v[k]).find(Boolean) : '');
    $('#sol').append(d);
  });
  // cashier: one model box per stamp
  $('#sml').innerHTML = '';
  SO.forEach((o, i) => {
    const l = document.createElement('label');
    l.className = 'fn';
    l.style.margin = '0';
    l.innerHTML = `Model for stamp ${i + 1} <small style="color:var(--mu)">(${{ rect: 'rectangle', round: 'round', combo: 'combination' }[o.r.ss]})</small><input data-m="${i}" maxlength="40" placeholder="e.g. Shiny S-844" autocomplete="off">`;
    const list = listFor(o.r.ss);
    if (list) l.querySelector('input').setAttribute('list', list);
    l.querySelector('input').value = o.model || '';
    $('#sml').append(l);
  });
  $('#sml0').textContent = n ? `Model for stamp ${n + 1} (the one being designed)` : 'Model';
  $('#sadd').textContent = `+ Add another stamp to this order`;
}
function sClearDesign() {
  cMore = false;
  sFields.n = 0;
  SF.forEach((k) => ($('#' + k).value = ''));
  SA.length = 0;
  salist();
  $('#sm').value = '';
  sPreview();
}
function sReset() {
  clearTimeout(nxT);
  sId = newSer('STMP');
  SO.length = 0;
  sEdit = -1;
  cMore = false;
  sFields.n = 0;
  sOrder();
  [
    'r1',
    'r2',
    'r3',
    'r4',
    'r5',
    'r6',
    'r7',
    'r8',
    'c1',
    'c2',
    'c3',
    'c4',
    'c5',
    'sn',
    'st',
    'sm',
    'srm',
  ].forEach((id) => ($('#' + id).value = ''));
  SA.length = 0;
  salist();
  sOther = [];
  $('#sr').hidden = true;
  sFile = null;
  sPreview();
  sShow();
  scrollTo({ top: 0, behavior: 'smooth' });
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  registerCropTarget('a', { title: () => 'sample', done: (c, box) => acrop(c, box) });
  sModelLists();
  // tap a suggested model to fill the cashier's Model box
  $('#smsug').addEventListener('click', (e) => {
    const b = closest(e, '[data-model]');
    if (!b) return;
    const m = $('#sm');
    m.value = b.dataset.model;
    m.dispatchEvent(new Event('input', { bubbles: true }));
  });
  onRefresh(() => ($('#sb').disabled = state.busy || !(sReady() || SO.length)));
  $('#radd').onclick = () => {
    sFields.n = Math.min(8, (sFields.n || 3) + 1);
    sFields();
    const n = sFields.n;
    $('#r' + n).focus();
  };
  $('#cmore').onclick = () => {
    cMore = true;
    sFields();
    $('#c2').focus();
  };
  document.querySelectorAll('#vStamp input,#vStamp select').forEach((e) => {
    if (!['sn', 'st', 'sm', 'so', 'srm'].includes(e.id)) e.addEventListener('input', sPreview);
  });
  $('#cz').addEventListener('input', sPreview);
  document
    .querySelectorAll('#vStamp input[type=radio],#vStamp input[type=checkbox],#vStamp select')
    .forEach((e) => e.addEventListener('change', sPreview));
  sShow();
  sal.onclick = (e) => {
    const b = closest(e, 'button[data-i]'),
      c = closest(e, 'button[data-c]');
    if (b) {
      SA.splice(+b.dataset.i, 1);
      salist();
    } else if (c) {
      const i = +c.dataset.c,
        f = SA[i],
        src = f._src || f;
      ai = i;
      readImg(
        src,
        (cv) => {
          if (cv) openCrop('a', cv, f._st);
          else toast('This photo format cannot be cropped here; it will be sent as it is.');
        },
        1,
      );
    }
  };
  sain.onchange = () => {
    saAdd([...sain.files]);
    sain.value = '';
  };
  sa0.onclick = () => sain.click();
  sa0.onkeydown = (e) => {
    if (e.key == 'Enter' || e.key == ' ') {
      e.preventDefault();
      sain.click();
    }
  };
  sa0.ondragover = (e) => {
    e.preventDefault();
    sa0.classList.add('drag');
  };
  sa0.ondragleave = () => sa0.classList.remove('drag');
  sa0.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    sa0.classList.remove('drag');
    saAdd([...e.dataTransfer.files]);
  };
  $('#sml').oninput = (e) => {
    const t = closest(e, '[data-m]');
    if (t) SO[+t.dataset.m].model = t.value;
  };
  $('#sadd').onclick = () => {
    if (!sReady()) {
      toast('Type the stamp text or attach a sample first.');
      $('#r1').focus();
      return;
    }
    const o = sSnap();
    o.th = sThumb(o);
    if (sEdit >= 0 && sEdit <= SO.length) {
      SO.splice(sEdit, 0, o);
    } else SO.push(o);
    const at = sEdit >= 0 ? sEdit + 1 : SO.length;
    sEdit = -1;
    sClearDesign();
    sOrder();
    $('#sr').hidden = true;
    sFile = null;
    toast(`Stamp ${at} saved. Design stamp ${SO.length + 1}, or submit the order.`);
    $('#sos').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('#sol').onclick = (e) => {
    const ed = closest(e, '[data-e]'),
      rm = closest(e, '[data-x]');
    if (rm) {
      if (confirm('Remove stamp ' + (+rm.dataset.x + 1) + ' from this order?')) {
        const j = +rm.dataset.x;
        SO.splice(j, 1);
        if (sEdit > j) sEdit--;
        sOrder();
        $('#sr').hidden = true;
        sFile = null;
      }
    } else if (ed) {
      const i = +ed.dataset.e;
      if (sReady()) {
        const cur = sSnap();
        cur.th = sThumb(cur);
        SO.push(cur);
      } // keep what was being designed
      const o = SO.splice(i, 1)[0];
      sEdit = i;
      sLoad(o);
      salist();
      sPreview();
      sOrder();
      $('#sr').hidden = true;
      sFile = null;
      toast('Editing stamp. Tap “Add another stamp” or Submit when done.');
      scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  $('#sb').onclick = job(async () => {
    if (sDig().length < 4) {
      toast('Please enter the customer phone number.');
      $('#st').focus();
      return;
    }
    if (!sv('scs')) {
      toast('Cashier: please fill in your name.');
      $('#scs').focus();
      return;
    }
    const items = [...SO.map((o) => ({ ...o, samples: [...o.samples] }))];
    if (sReady()) {
      const cu = sSnap();
      if (sEdit >= 0 && sEdit <= items.length) items.splice(sEdit, 0, cu);
      else items.push(cu);
    }
    if (!items.length) {
      toast('Design a stamp first.');
      return;
    }
    const miss = items.findIndex((o) => !(o.model || '').trim());
    if (miss >= 0) {
      toast(`Cashier: please fill in the model for stamp ${miss + 1}.`);
      (miss < SO.length ? $(`[data-m="${miss}"]`) : $('#sm')).focus();
      return;
    }
    if (document.fonts) await document.fonts.ready;
    const no = sName(),
      n = items.length,
      cur = sSnap(),
      pages = [],
      other = [];
    let photos = 0;
    try {
      for (let i = 0; i < n; i++) {
        busyMsg(`Preparing stamp ${i + 1} of ${n}…`);
        sLoad(items[i]);
        const sm = await sampleImgs();
        photos += sm.imgs.length;
        other.push(...sm.other);
        const c = sSheet(no, sm.imgs, sm.other, n > 1 ? `Stamp ${i + 1} of ${n}` : 'Stamp order');
        pages.push({
          jpg: new Uint8Array(await (await toBlob(c, 0.92)).arrayBuffer()),
          w: PW,
          h: PH,
          pw: A4W,
          ph: A4H,
          x: 0,
          y: 0,
          dw: A4W,
          dh: A4H,
        });
      }
    } finally {
      sLoad(cur);
      busyMsg('');
    }
    const imgs = { length: photos };
    sFile = new File([buildPdf(pages)], no + '.pdf', { type: 'application/pdf' });
    sOther = other;
    markSer(no);
    orderCreated({
      no,
      kind: 'stamp',
      at: Date.now(),
      name: sv('sn'),
      phone: sv('st'),
      cashier: sv('scs'),
      summary: items.map((o, i) => (n > 1 ? i + 1 + '. ' : '') + stampLine(o)).join('\n'),
      thumb: thumb($('#sp')),
    });
    $('#sr').hidden = false;
    $('#srt').textContent =
      sFile.name +
      ' is ready (' +
      (n > 1 ? n + ' stamps, one page each' : '1 page') +
      (imgs.length ? ', samples included' : '') +
      '). Send it on WhatsApp or save it to Downloads.' +
      (other.length
        ? ` ${other.length} PDF sample${other.length > 1 ? 's are' : ' is'} sent with it when you tap Send via WhatsApp.`
        : '');
    toast(sFile.name + ' ready');
    $('#sr').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('#sshare').onclick = job(async () => {
    if (!sFile) return;
    const k2 = SO.length + (sReady() ? 1 : 0),
      r2 = await waSend(
        [sFile, ...sOther],
        'Synly stamp order ' +
          sFile.name.replace('.pdf', '') +
          (k2 > 1 ? ` (${k2} stamps)` : '') +
          (sv('sn') ? ' – ' + sv('sn') : ''),
      );
    if (r2 != 'cancel') nextOrder(sReset, 'send');
  });
  $('#ssave').onclick = () => {
    if (!sFile) return;
    saveAll([sFile, ...sOther]);
    nextOrder(sReset, 'save');
  };
  $('#snew').onclick = sReset;
  sPreview();
}
