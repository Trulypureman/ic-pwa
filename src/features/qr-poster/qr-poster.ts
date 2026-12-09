/**
 * A5 QR Poster: one picture (usually a DuitNow/merchant QR) fitted to the top half
 * of an A4 sheet, optionally twice with a cut line.
 */
import { state } from '../../core/state';
import { MM, PH, PW } from '../../core/constants';
import { openCrop } from '../../core/crop';
import { $, closest } from '../../core/dom';
import { readImg } from '../../core/image';
import { outs } from '../../core/output';
import { registerCropTarget } from '../../core/crop';
import { onRefresh } from '../../core/refresh';

/* ---------- A5 QR: one image fitted to the top half of an A4 sheet (A5), optionally twice ---------- */
const qg = $('#qg'),
  qx = qg.getContext('2d'),
  qslot = $('#q0'),
  qin = qslot.querySelector('input'),
  QO = ['q2', 'qc'];
export function qload(fs) {
  const f = fs.find((f) => f && /^image\//.test(f.type || 'image/'));
  if (f)
    readImg(f, (c) => {
      if (c) openCrop('q', c);
    });
}
export function qbtn() {
  ['#qp', '#qs', '#qj', '#qt'].forEach((b) => ($(b).disabled = !state.qimg || state.busy));
}
// Fit inside the A5 half with a 6 mm margin; portrait images turn sideways (top to the left), as 2-in-1 does.
function qfit(im, y) {
  const H = PH / 2,
    m = 6 * MM,
    bw = PW - 2 * m,
    bh = H - 2 * m,
    rot = im.height > im.width,
    iw = rot ? im.height : im.width,
    ih = rot ? im.width : im.height,
    k = Math.min(bw / iw, bh / ih);
  qx.save();
  qx.translate(PW / 2, y + H / 2);
  if (rot) qx.rotate(-Math.PI / 2);
  qx.imageSmoothingQuality = 'high';
  qx.drawImage(im, (-im.width * k) / 2, (-im.height * k) / 2, im.width * k, im.height * k);
  qx.restore();
}
export function qpaint() {
  try {
    const o = {};
    QO.forEach((k) => (o[k] = $('#' + k).checked));
    localStorage.qopt = JSON.stringify(o);
  } catch (e) {}
  qx.fillStyle = '#fff';
  qx.fillRect(0, 0, PW, PH);
  if (state.qimg) {
    qfit(state.qimg, 0);
    if ($('#q2').checked) qfit(state.qimg, PH / 2);
  }
  if ($('#qc').checked) {
    qx.save();
    qx.strokeStyle = '#aaa';
    qx.lineWidth = 3;
    qx.setLineDash([30, 22]);
    qx.beginPath();
    qx.moveTo(0, PH / 2);
    qx.lineTo(PW, PH / 2);
    qx.stroke();
    qx.restore();
  }
  qslot.classList.toggle('has', !!state.qimg);
  const t = qslot.querySelector('img');
  if (state.qimg) t.src = state.qimg.toDataURL('image/jpeg', 0.8);
  else t.removeAttribute('src');
  qbtn();
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  registerCropTarget('q', {
    title: () => 'QR',
    done: (c, box, img) => {
      state.qimg = c;
      state.qsrc = { img, st: { ...box } };
      qpaint();
    },
  });
  onRefresh(qbtn);
  try {
    const o = JSON.parse(localStorage.qopt || '{}');
    QO.forEach((k) => {
      if (k in o) $('#' + k).checked = o[k];
    });
  } catch (e) {}
  QO.forEach((k) => ($('#' + k).onchange = qpaint));
  qin.onchange = () => {
    qload([...qin.files]);
    qin.value = '';
  };
  qslot.onclick = (e) => {
    const a = closest(e, '[data-a]');
    if (!a) return qin.click();
    e.stopPropagation();
    if (a.dataset.a == 'e') openCrop('q', state.qsrc.img, state.qsrc.st);
    else {
      state.qimg = state.qsrc = null;
      qpaint();
    }
  };
  qslot.onkeydown = (e) => {
    if (e.target === qslot && (e.key == 'Enter' || e.key == ' ')) {
      e.preventDefault();
      qin.click();
    }
  };
  qslot.ondragover = (e) => {
    e.preventDefault();
    qslot.classList.add('drag');
  };
  qslot.ondragleave = () => qslot.classList.remove('drag');
  qslot.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    qslot.classList.remove('drag');
    qload([...e.dataTransfer.files]);
  };
  outs(qg, 1, ['#qp', '#qs', '#qj', '#qt']);
}
