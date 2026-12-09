/**
 * Passport Photo: crop to the exact photo size (Malaysia 35 × 50, 45 × 35, ID,
 * US 2 × 2 in) and fill a 4R or A4 sheet ready to print.
 */
import { state } from '../../core/state';
import { job } from '../../core/busy';
import { MM } from '../../core/constants';
import { openCrop } from '../../core/crop';
import { $, rv } from '../../core/dom';
import { readImg, toBlob } from '../../core/image';
import { day, printAt, save, shareOrSave } from '../../core/output';
import { pdfOf } from '../../core/pdf';
import { toast } from '../../core/toast';
import { registerCropTarget } from '../../core/crop';
import { onRefresh } from '../../core/refresh';

/* ---------- 1. Passport / ID photo ---------- */
const PHS = { MY: [35, 50], P45: [35, 45], ID: [25, 32], US: [51, 51] },
  PHK = { '4R': [101.6, 152.4], A4: [210, 297] };
export const phSz = () => PHS[rv('phs')],
  phRatio = () => phSz()[0] / phSz()[1];
let phSrc = null,
  phSt = null,
  phImg = null;
const phcv = $('#phcv'),
  phx = phcv.getContext('2d');
export function phAdd(fs) {
  const f = [...fs].find((f) => f && /^image\//.test(f.type || 'image/'));
  if (!f) return;
  readImg(
    f,
    (c) => {
      if (!c) return toast('This photo could not be opened (try JPG or PNG).');
      phSrc = c;
      phSt = null;
      openCrop('h', c, null);
    },
    1,
  );
}
export function phCrop(c, st) {
  phSt = { ...st };
  const [w, h] = phSz();
  const o = document.createElement('canvas');
  o.width = Math.round(w * MM);
  o.height = Math.round(h * MM);
  const g = o.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, 0, 0, o.width, o.height);
  phImg = o;
  $('#phimg').src = o.toDataURL('image/jpeg', 0.85);
  $('#phv').hidden = false;
  phCheck();
  phPaint();
}
// background check: the top corners of a passport photo should be plain and light
function phCheck() {
  const c = phImg,
    g = c.getContext('2d'),
    W = c.width,
    H = c.height,
    a = [];
  [
    [0, 0],
    [W * 0.82, 0],
  ].forEach(([x0, y0]) => {
    const d = g.getImageData(x0, y0, W * 0.18, H * 0.22).data;
    for (let i = 0; i < d.length; i += 16) a.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
  });
  const m = a.reduce((s, v) => s + v, 0) / a.length,
    sd = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length),
    ok = m > 185 && sd < 22,
    e = $('#phbg');
  e.textContent = ok
    ? 'Background looks plain and light.'
    : 'Background is not plain and light. For passports, retake against a white wall.';
  e.style.color = ok ? 'var(--ac2)' : '#b4231a';
}
// re-fit an existing crop when the size changes (keeps the centre)
function phRefit() {
  if (!phSrc || !phSt) return;
  const R2 = phRatio(),
    cxm = phSt.x + phSt.w / 2,
    cym = phSt.y + phSt.h / 2;
  let h = phSt.h,
    w = h * R2;
  if (w > phSrc.width) {
    w = phSrc.width;
    h = w / R2;
  }
  if (h > phSrc.height) {
    h = phSrc.height;
    w = h * R2;
  }
  const x = Math.max(0, Math.min(phSrc.width - w, cxm - w / 2)),
    y = Math.max(0, Math.min(phSrc.height - h, cym - h / 2)),
    c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  c.getContext('2d').drawImage(phSrc, x, y, w, h, 0, 0, c.width, c.height);
  phCrop(c, { x, y, w, h });
}
function phLayout() {
  const [pw, ph] = PHK[rv('phk')],
    [w, h] = phSz(),
    m = rv('phk') == '4R' ? 4 : 8,
    g = 2,
    cols = Math.max(1, Math.floor((pw - 2 * m + g) / (w + g))),
    rows = Math.max(1, Math.floor((ph - 2 * m + g) / (h + g))),
    max = cols * rows,
    want = +$('#phn').value || max,
    n = Math.min(max, want);
  return { pw, ph, w, h, g, cols, rows, max, n };
}
function phPaint() {
  const L = phLayout(),
    W = Math.round(L.pw * MM),
    H = Math.round(L.ph * MM);
  if (phcv.width != W) {
    phcv.width = W;
    phcv.height = H;
  }
  phx.fillStyle = '#fff';
  phx.fillRect(0, 0, W, H);
  const gw = L.cols * L.w + (L.cols - 1) * L.g,
    gh = L.rows * L.h + (L.rows - 1) * L.g,
    x0 = (L.pw - gw) / 2,
    y0 = (L.ph - gh) / 2;
  for (let i = 0; i < L.n; i++) {
    const X = (x0 + (i % L.cols) * (L.w + L.g)) * MM,
      Y = (y0 + Math.floor(i / L.cols) * (L.h + L.g)) * MM;
    if (phImg) phx.drawImage(phImg, X, Y, L.w * MM, L.h * MM);
    else {
      phx.fillStyle = '#eef3ef';
      phx.fillRect(X, Y, L.w * MM, L.h * MM);
    }
    if ($('#phcut').checked) {
      phx.strokeStyle = '#9a9a9a';
      phx.lineWidth = 2;
      phx.strokeRect(X, Y, L.w * MM, L.h * MM);
    }
  }
  $('#phh').textContent =
    `${L.n} photo${L.n > 1 ? 's' : ''} of ${L.w} × ${L.h} mm on ${rv('phk') == '4R' ? '4R photo paper' : 'A4'} (fits up to ${L.max}).`;
  phBtn();
}
export function phBtn() {
  ['#php', '#phsh', '#phj', '#pht'].forEach((b) => ($(b).disabled = !phImg || state.busy));
}
const phName = (e) => `Photo-${phSz()[0]}x${phSz()[1]}-${day()}.${e}`;

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  registerCropTarget('h', {
    title: () => 'passport photo',
    ratio: phRatio,
    done: (c, box) => phCrop(c, box),
  });
  onRefresh(phBtn);
  document.querySelectorAll('input[name=phs]').forEach((e) =>
    e.addEventListener('change', () => {
      phRefit();
      phPaint();
    }),
  );
  document.querySelectorAll('input[name=phk]').forEach((e) => e.addEventListener('change', phPaint));
  ['#phcut', '#phn'].forEach((q) => $(q).addEventListener('change', phPaint));
  $('#phc').onclick = () => $('#phiC').click();
  $('#phg').onclick = () => $('#phiG').click();
  ['#phiC', '#phiG'].forEach(
    (q) =>
      ($(q).onchange = (e) => {
        const f = [...e.target.files];
        e.target.value = '';
        phAdd(f);
      }),
  );
  $('#phe').onclick = () => phSrc && openCrop('h', phSrc, phSt);
  $('#php').onclick = job(async () => {
    const L = phLayout();
    save(
      new File([await pdfOf(phcv, L.pw, L.ph)], phName('pdf'), { type: 'application/pdf' }),
      phName('pdf'),
    );
    toast('PDF saved to Downloads');
  });
  $('#phsh').onclick = job(async () => {
    const L = phLayout();
    await shareOrSave([
      new File([await pdfOf(phcv, L.pw, L.ph)], phName('pdf'), { type: 'application/pdf' }),
    ]);
  });
  $('#phj').onclick = job(async () => {
    save(await toBlob(phcv, 0.95), phName('jpg'));
    toast('JPEG saved to Downloads');
  });
  $('#pht').onclick = job(async () => {
    const L = phLayout();
    await printAt(phcv, L.pw, L.ph);
  });
  phPaint();
}
