/**
 * Name Tag Booking: engraved or epoxy (with Sarawak / Malaysia emblem) name tags,
 * live preview, and an order PDF numbered NTAGS + 6 digits.
 */
import { state } from '../../core/state';
import { job } from '../../core/busy';
import { MM, PH, PW } from '../../core/constants';
import { $, rv, sv } from '../../core/dom';
import { gray, thumb, toBlob } from '../../core/image';
import { orderCreated } from '../../core/orders';
import { nextOrder, nxT, saveAll, waSend } from '../../core/output';
import { A4H, A4W, buildPdf } from '../../core/pdf';
import { markSer, newSer } from '../../core/serial';
import { toast } from '../../core/toast';
import { onRefresh } from '../../core/refresh';
import { onLeaveView } from '../../core/nav';
import { type Tag3D, canShow3d, open3d } from './tag-3d';

/* ---------- Name tag booking: design + preview, cashier submits a B&W PDF (NTAGS + last 4 digits of phone) ---------- */
// sizes in mm
const TG = { E1: { w: 70, h: 22 }, E2: { w: 70, h: 17 }, E3: { w: 65, h: 20 }, EP: { w: 75, h: 25 } },
  TGL = { E1: 'Option 1 (7 × 2.2 cm)', E2: 'Option 2 (7 × 1.7 cm)', E3: 'Option 3 (6.5 × 2 cm)' };
const tp = $('#tp'),
  tpx = tp.getContext('2d');
const tEng = () => rv('tt') == 'Engraved',
  tDim = () => TG[tEng() ? rv('tz') : 'EP'],
  tLetters = (t) => (t.match(/\p{L}/gu) || []).length;
const tLine = (id) => {
    const v = $('#' + id)
      .value.replace(/\s+/g, ' ')
      .trim();
    return $('#tu').checked ? v.toUpperCase() : v;
  },
  tName = () => tLine('tn'),
  tName2 = () => tLine('tn2');
function rr2(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y);
  x.arcTo(X + w, Y, X + w, Y + h, r);
  x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r);
  x.arcTo(X, Y, X + w, Y, r);
  x.closePath();
}
const EMB = {};
function emblem(x, X, Y, w, h, label) {
  const im = EMB[label];
  if (!im) return;
  const p = Math.min(w, h) * 0.08,
    iw = im.naturalWidth || im.width,
    ih = im.naturalHeight || im.height,
    s2 = Math.min((w - 2 * p) / iw, (h - 2 * p) / ih),
    dw = iw * s2,
    dh = ih * s2;
  x.drawImage(im, X + (w - dw) / 2, Y + (h - dh) / 2, dw, dh);
}
function drawTag(x, cx, cy, k) {
  const d = tDim(),
    w = d.w * k,
    h = d.h * k,
    X = cx - w / 2,
    Y = cy - h / 2,
    name = tName() || 'YOUR NAME',
    ghost = !tName(),
    fam =
      $('#tf').value == 'serif'
        ? '"Times New Roman",Times,"Liberation Serif",serif'
        : '"Segoe UI",Calibri,Arial,"Liberation Sans",sans-serif',
    wt = $('#tf').value == 'serif' ? '700' : '600';
  x.save();
  if (tEng()) {
    x.fillStyle = '#f2f2f2';
    rr2(x, X, Y, w, h, 1.2 * k);
    x.fill();
    x.strokeStyle = '#bdbdbd';
    x.lineWidth = 0.25 * k;
    x.stroke();
    const i = 0.9 * k;
    x.fillStyle = '#111';
    rr2(x, X + i, Y + i, w - 2 * i, h - 2 * i, 0.6 * k);
    x.fill();
    var tx0 = X + i,
      tw = w - 2 * i,
      th = h - 2 * i,
      ink = '#fff';
  } else {
    const g = x.createLinearGradient(0, Y, 0, Y + h);
    g.addColorStop(0, '#f6dd8a');
    g.addColorStop(0.5, '#c08a26');
    g.addColorStop(1, '#8a5d12');
    x.fillStyle = g;
    rr2(x, X, Y, w, h, 1.6 * k);
    x.fill();
    const i = 1.1 * k,
      pw = (h - 2 * i) * (rv('te') == 'Malaysia' ? 1.3 : 1.05),
      g2 = x.createLinearGradient(X, Y, X + pw, Y + h);
    g2.addColorStop(0, '#fbe9a6');
    g2.addColorStop(1, '#e2bd57');
    x.fillStyle = g2;
    x.fillRect(X + i, Y + i, pw, h - 2 * i);
    emblem(x, X + i, Y + i, pw, h - 2 * i, rv('te'));
    x.fillStyle = '#0d0d0d';
    x.fillRect(X + i + pw, Y + i, w - 2 * i - pw, h - 2 * i);
    var tx0 = X + i + pw,
      tw = w - 2 * i - pw,
      th = h - 2 * i,
      ink = '#e3bd5c';
  }
  const n2 = tName2(),
    fit = (t, f) => {
      x.font = `${wt} ${f}px ${fam}`;
      const mw = x.measureText(t).width;
      return mw > tw * 0.86 ? (f * tw * 0.86) / mw : f;
    };
  x.fillStyle = ink;
  x.globalAlpha = ghost ? 0.35 : 1;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  if (!n2) {
    const f = fit(name, th * 0.52);
    x.font = `${wt} ${f}px ${fam}`;
    x.fillText(name, tx0 + tw / 2, Y + h / 2 + f * 0.03);
  } else {
    const f1 = fit(name, th * 0.38),
      f2 = fit(n2, th * 0.27),
      gp = th * 0.06,
      tot = f1 + gp + f2,
      y1 = Y + h / 2 - tot / 2 + f1 / 2,
      y2 = y1 + f1 / 2 + gp + f2 / 2;
    x.font = `${wt} ${f1}px ${fam}`;
    x.fillText(name, tx0 + tw / 2, y1);
    x.font = `${wt} ${f2}px ${fam}`;
    x.fillText(n2, tx0 + tw / 2, y2);
  }
  x.restore();
}
function tPreview() {
  const e = tEng();
  $('#tgE').hidden = !e;
  $('#tgP').hidden = e;
  $('#tf').value = e ? 'sans' : 'serif'; /* engraved = sans, epoxy = serif, like the samples */
  const d = tDim(),
    W = 1200,
    k = (W - 80) / 75,
    H = Math.round(d.h * k + 80);
  if (tp.height != H) tp.height = H;
  tpx.fillStyle = '#fff';
  tpx.fillRect(0, 0, W, H);
  drawTag(tpx, W / 2, H / 2, k);
  $('#tnc').textContent = `Up to 10 letters (${tLetters($('#tn').value)}/10 used).`;
  $('#tnc2').textContent =
    `A second line makes both lines smaller. Up to 10 letters (${tLetters($('#tn2').value)}/10 used).`;
  $('#tph').textContent = e
    ? `Engraved, ${{ E1: 'Option 1', E2: 'Option 2', E3: 'Option 3' }[rv('tz')]}. Colours are a guide only.`
    : `Epoxy with ${rv('te')} emblem. Colours are a guide only.`;
  $('#tsn').textContent = tId;
  $('#tb').disabled = state.busy;
  if (t3 && !t3Raf) t3Raf = requestAnimationFrame(() => ((t3Raf = 0), t3?.update()));
}

/* ---------- optional 3D view (tag-3d.ts loads Three.js on first tap) ---------- */
let t3: Tag3D | null = null,
  t3Raf = 0;
const tLook = () => ({ ...tDim(), epoxy: !tEng(), fitting: rv('ta'), draw: drawTag });
function close3d() {
  if (t3) {
    t3.close();
    // a released 3D canvas can't be used again: put a fresh one in its place
    const c = $('#t3c');
    c.replaceWith(c.cloneNode(false));
  }
  t3 = null;
  $('#t3s').hidden = $('#t3f').hidden = $('#t3h').hidden = true;
  $('#t3b').textContent = 'View in 3D';
}
async function toggle3d() {
  if (t3) return close3d();
  if (!canShow3d()) {
    $('#t3b').hidden = true;
    return toast('This phone can’t show 3D. The preview above shows the tag.');
  }
  const b = $('#t3b');
  b.disabled = true;
  b.textContent = 'Loading 3D…';
  $('#t3s').hidden = false;
  try {
    t3 = await open3d($('#t3c'), tLook);
    $('#t3f').hidden = $('#t3h').hidden = false;
    b.textContent = 'Close 3D';
  } catch {
    close3d();
    toast('The 3D view could not load. Check the connection and try again.');
  } finally {
    b.disabled = false;
  }
}
function tSheet(no) {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const x = c.getContext('2d'),
    F = '"IBM Plex Sans",Arial,sans-serif',
    k = MM,
    L = 20 * k,
    e = tEng(),
    d = tDim();
  x.fillStyle = '#fff';
  x.fillRect(0, 0, PW, PH);
  x.fillStyle = '#000';
  x.textBaseline = 'alphabetic';
  x.font = `800 ${9 * k}px ${F}`;
  x.fillText('Name tag order', L, 30 * k);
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
  const dt = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 16).replace('T', ' ');
  const rows = [
    ['Series no.', no],
    ['Date / time', dt],
    ['Customer', sv('tcn') || '-'],
    ['Phone', sv('tct')],
    ['Name on tag', tName() + (tName2() ? '  /  Line 2: ' + tName2() : '')],
    ['Type', e ? 'Engraved' : 'Epoxy with logo'],
    [e ? 'Size' : 'Emblem', e ? TGL[rv('tz')] : rv('te') + ' (7.5 × 2.5 cm)'],
    ['Attachment', rv('ta')],
    ['Capitals', $('#tu').checked ? 'Yes' : 'No'],
    ['Cashier', sv('tcs')],
  ];
  let y = 52 * k;
  rows.forEach(([a, b]) => {
    x.font = `500 ${4.2 * k}px ${F}`;
    x.fillStyle = '#555';
    x.fillText(a, L, y);
    x.fillStyle = '#000';
    x.font = `700 ${4.6 * k}px ${F}`;
    x.fillText(b, L + 42 * k, y);
    y += 8 * k;
  });
  y += 4 * k;
  x.fillRect(L, y, PW - 2 * L, 0.3 * k);
  y += 10 * k;
  x.fillStyle = '#555';
  x.font = `600 ${4 * k}px ${F}`;
  x.fillText('Actual size', L, y);
  y += 4 * k;
  drawTag(x, L + (d.w * k) / 2, y + (d.h * k) / 2, k);
  y += d.h * k + 12 * k;
  x.fillStyle = '#555';
  x.fillText('Enlarged 2× for checking', L, y);
  y += 4 * k;
  drawTag(x, PW / 2, y + d.h * k, 2 * k);
  x.fillStyle = '#000';
  x.fillRect(L, PH - 40 * k, 80 * k, 0.4 * k);
  x.fillRect(PW - L - 80 * k, PH - 40 * k, 80 * k, 0.4 * k);
  x.fillStyle = '#555';
  x.font = `500 ${3.8 * k}px ${F}`;
  x.fillText('Customer confirms the name above', L, PH - 34 * k);
  x.textAlign = 'right';
  x.fillText('Cashier: ' + sv('tcs'), PW - L, PH - 34 * k);
  return gray(c);
}
let tFile = null,
  tId = newSer('NTAGS');
function tReset() {
  clearTimeout(nxT);
  tId = newSer('NTAGS');
  ['tn', 'tn2', 'tcn', 'tct'].forEach((id) => ($('#' + id).value = ''));
  $('#tr').hidden = true;
  tFile = null;
  tPreview();
  scrollTo({ top: 0, behavior: 'smooth' });
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  onRefresh(() => ($('#tb').disabled = state.busy));
  // keep only letters, spaces and . ' - ; stop at 10 letters
  ['tn', 'tn2'].forEach((id) =>
    $('#' + id).addEventListener('input', () => {
      const e = $('#' + id);
      let n = 0,
        o = '';
      for (const c of e.value
        .replace(/[^\p{L} .'\-]/gu, '')
        .replace(/^\s+/, '')
        .replace(/\s{2,}/g, ' ')) {
        if (/\p{L}/u.test(c)) {
          if (n >= 10) break;
          n++;
        } else if (n >= 10) break;
        o += c;
      }
      if (o !== e.value) e.value = o;
      tPreview();
    }),
  );
  ['Sarawak', 'Malaysia'].forEach((n) => {
    const i = new Image();
    i.onload = () => {
      EMB[n] = i;
      if (typeof tPreview == 'function') tPreview();
    };
    i.src = 'emblems/' + n.toLowerCase() + (n == 'Sarawak' ? '.svg' : '.png');
  });
  document
    .querySelectorAll('#vTag input[type=radio],#vTag input[type=checkbox],#vTag select')
    .forEach((e) => e.addEventListener('change', tPreview));
  $('#tct').addEventListener('input', tPreview);
  $('#tb').onclick = job(async () => {
    const dg = $('#tct').value.replace(/\D/g, '');
    if (!tName()) {
      toast('Please type the name for the tag.');
      $('#tn').focus();
      return;
    }
    if (dg.length < 4) {
      toast('Please enter the customer phone number.');
      $('#tct').focus();
      return;
    }
    if (!sv('tcs')) {
      toast('Cashier: please fill in your name.');
      $('#tcs').focus();
      return;
    }
    if (document.fonts) await document.fonts.ready;
    const no = tId,
      jpg = new Uint8Array(await (await toBlob(tSheet(no), 0.92)).arrayBuffer());
    tFile = new File(
      [buildPdf([{ jpg, w: PW, h: PH, pw: A4W, ph: A4H, x: 0, y: 0, dw: A4W, dh: A4H }])],
      no + '.pdf',
      { type: 'application/pdf' },
    );
    markSer(no);
    orderCreated({
      no,
      kind: 'tag',
      at: Date.now(),
      name: sv('tcn'),
      phone: sv('tct'),
      cashier: sv('tcs'),
      summary: [
        rv('tt'),
        rv('tt') == 'Epoxy' && rv('te') + ' emblem',
        rv('ta'),
        '"' + [tName(), tName2()].filter(Boolean).join(' / ') + '"',
      ]
        .filter(Boolean)
        .join(' · '),
      thumb: thumb($('#tp')),
    });
    $('#tr').hidden = false;
    $('#trt').textContent = tFile.name + ' is ready. Send it on WhatsApp or save it to Downloads.';
    toast(tFile.name + ' ready');
    $('#tr').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('#tshare').onclick = job(async () => {
    if (!tFile) return;
    const r2 = await waSend(
      [tFile],
      'Synly name tag order ' + tFile.name.replace('.pdf', '') + (sv('tcn') ? ' – ' + sv('tcn') : ''),
    );
    if (r2 != 'cancel') nextOrder(tReset, 'send');
  });
  $('#tsave').onclick = () => {
    if (!tFile) return;
    saveAll([tFile]);
    nextOrder(tReset, 'save');
  };
  $('#tnew').onclick = tReset;
  $('#t3b').onclick = () => void toggle3d();
  $('#t3f').onclick = () => t3?.flip();
  onLeaveView('tag', close3d); // free the phone's graphics memory
  tPreview();
}
