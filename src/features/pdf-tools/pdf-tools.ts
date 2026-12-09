/**
 * PDF Tools: merge, keep pages, delete pages, rotate, split into single pages, and
 * compress, all on the phone with qpdf.
 */
import { state } from '../../core/state';
import { busyMsg, job } from '../../core/busy';
import { $, closest, rv } from '../../core/dom';
import { isPdfF, kb } from '../../core/files';
import { day, save, shareOrSave } from '../../core/output';
import { isEnc, qrun, uPages } from '../../core/qpdf';
import { toast } from '../../core/toast';
import { onRefresh, refresh } from '../../core/refresh';
import { loadJsZip } from '../../core/load-script';
import { parsePages as ptParse, pageList as ptRange } from './page-ranges';

/* ---------- 3. PDF tools (qpdf, on the phone) ---------- */
const PT = [],
  ptl = $('#ptl');
let ptOut = [];
export async function ptAdd(fs) {
  fs = [...fs].filter((f) => f && isPdfF(f));
  if (!fs.length || state.busy) return;
  state.busy = true;
  refresh();
  let locked = 0;
  try {
    for (let i = 0; i < fs.length; i++) {
      busyMsg(`Reading ${i + 1} of ${fs.length}…`);
      const d = new Uint8Array(await fs[i].arrayBuffer());
      if (isEnc(d)) {
        const r0 = await qrun({ 'i.pdf': d }, ['--decrypt', 'i.pdf', 'o.pdf'], 'o.pdf');
        if (r0.out && (r0.code == 0 || r0.code == 3))
          PT.push({ f: fs[i], d: r0.out, n: await uPages(r0.out) });
        else locked++;
      } else PT.push({ f: fs[i], d, n: await uPages(d) });
    }
  } catch (e) {
    toast('The PDF engine could not start. Please check your connection once, then try again.');
  } finally {
    state.busy = false;
    busyMsg('');
    ptList();
    refresh();
  }
  if (locked)
    toast(
      locked +
        ' PDF' +
        (locked > 1 ? 's are' : ' is') +
        ' password-locked: unlock ' +
        (locked > 1 ? 'them' : 'it') +
        ' first in Unlock PDF.',
    );
}
function ptList() {
  ptl.innerHTML = '';
  PT.forEach((it, i) => {
    const d = document.createElement('div');
    d.className = 'uf';
    d.innerHTML = `<span class="n"></span><div class="t"><span class="st ok">${it.n || '?'} page${it.n == 1 ? '' : 's'}</span><span class="m"><button data-a="u" data-i="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>&#8593;</button><button data-a="d" data-i="${i}" aria-label="Move down" ${i < PT.length - 1 ? '' : 'disabled'}>&#8595;</button><button data-a="x" data-i="${i}" aria-label="Remove">&#10005;</button></span></div>`;
    d.querySelector('.n').textContent = it.f.name;
    ptl.append(d);
  });
  const tot = PT.reduce((s, x) => s + (x.n || 0), 0);
  $('#pth').textContent =
    PT.length > 1
      ? `${PT.length} files, ${tot} pages in total. Files are joined in this order; page numbers count across all of them.`
      : PT.length
        ? `${tot} pages.`
        : 'Several files are joined in this order first; page numbers count across all of them.';
  $('#ptres').hidden = true;
  ptBtn();
}
export function ptBtn() {
  $('#ptgo').disabled = state.busy || !PT.length;
  const o = rv('pto');
  $('#ptpw').hidden = o != 'pages';
  $('#ptdw').hidden = o != 'del';
  $('#ptrw').hidden = o != 'rot';
}
// "1-3, 5, 8-" → [1,2,3,5,8,...N] (keeps the order typed)

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  onRefresh(ptBtn);
  ptl.onclick = (e) => {
    const b = closest(e, 'button[data-a]');
    if (!b || state.busy) return;
    const i = +b.dataset.i,
      a = b.dataset.a;
    if (a == 'u') [PT[i - 1], PT[i]] = [PT[i], PT[i - 1]];
    else if (a == 'd') [PT[i + 1], PT[i]] = [PT[i], PT[i + 1]];
    else PT.splice(i, 1);
    ptList();
  };
  document.querySelectorAll('input[name=pto]').forEach((e) =>
    e.addEventListener('change', () => {
      ptBtn();
      $('#ptres').hidden = true;
    }),
  );
  $('#pti').onchange = (e) => {
    const f = [...e.target.files];
    e.target.value = '';
    ptAdd(f);
  };
  $('#pta').onclick = () => $('#pti').click();
  $('#ptgo').onclick = job(async () => {
    try {
      const o = rv('pto');
      busyMsg('Working…');
      let doc, N;
      if (PT.length == 1) {
        doc = PT[0].d;
        N = PT[0].n;
      } else {
        const files = {};
        PT.forEach((x, i) => (files['p' + i + '.pdf'] = x.d));
        const r = await qrun(
          files,
          ['--empty', '--pages', ...PT.flatMap((x, i) => ['p' + i + '.pdf', '1-z']), '--', 'm.pdf'],
          'm.pdf',
        );
        if (!r.out) throw new Error('Could not join the files');
        doc = r.out;
        N = PT.reduce((s, x) => s + x.n, 0);
      }
      const base = PT.length == 1 ? PT[0].f.name.replace(/\.pdf$/i, '') : 'Merged-' + day(),
        one = async (args, name) => {
          const r = await qrun({ 'c.pdf': doc }, args, 'o.pdf');
          if (!r.out || !(r.code == 0 || r.code == 3)) throw new Error('The PDF could not be processed');
          return new File([r.out], name, { type: 'application/pdf' });
        };
      if (o == 'merge') {
        if (PT.length < 2) throw new Error('Add 2 or more PDFs to merge');
        ptOut = [new File([doc], base + '.pdf', { type: 'application/pdf' })];
      } else if (o == 'pages') {
        const l = ptParse($('#ptp').value, N);
        if (!l.length) throw new Error('Type the pages to keep, e.g. 1-3, 5');
        ptOut = [await one(['--empty', '--pages', 'c.pdf', ptRange(l), '--', 'o.pdf'], base + '-pages.pdf')];
      } else if (o == 'del') {
        const del = new Set(ptParse($('#ptd').value, N)),
          keep = [...Array(N)].map((_, i) => i + 1).filter((k) => !del.has(k));
        if (!del.size) throw new Error('Type the pages to delete, e.g. 2, 4-6');
        if (!keep.length) throw new Error('That would delete every page');
        ptOut = [
          await one(['--empty', '--pages', 'c.pdf', ptRange(keep), '--', 'o.pdf'], base + '-edited.pdf'),
        ];
      } else if (o == 'rot') {
        const t = $('#ptr').value.trim(),
          l = t ? ptParse(t, N) : null;
        ptOut = [
          await one(
            ['c.pdf', 'o.pdf', '--rotate=' + rv('pta2') + (l ? ':' + ptRange(l) : '')],
            base + '-rotated.pdf',
          ),
        ];
      } else if (o == 'split') {
        ptOut = [];
        for (let k = 1; k <= N; k++) {
          busyMsg(`Splitting page ${k} of ${N}…`);
          ptOut.push(
            await one(
              ['--empty', '--pages', 'c.pdf', String(k), '--', 'o.pdf'],
              `${base}-page-${String(k).padStart(2, '0')}.pdf`,
            ),
          );
        }
      } else if (o == 'comp') {
        const f = await one(
          [
            'c.pdf',
            'o.pdf',
            '--object-streams=generate',
            '--recompress-flate',
            '--compression-level=9',
            '--optimize-images',
          ],
          base + '-smaller.pdf',
        );
        ptOut = [f.size < doc.length ? f : new File([doc], base + '.pdf', { type: 'application/pdf' })];
        if (f.size >= doc.length * 0.98)
          toast('This PDF is already compact; it could not be made noticeably smaller.');
      }
      const tot = ptOut.reduce((s, f) => s + f.size, 0);
      $('#ptres').hidden = false;
      $('#ptrt').textContent =
        ptOut.length > 1
          ? `${ptOut.length} PDFs ready (one per page), ${kb(tot)} in total.`
          : `${ptOut[0].name} is ready · ${kb(tot)}${o == 'comp' ? ` (was ${kb(doc.length)})` : ''}.`;
      $('#ptsv').textContent = ptOut.length > 1 ? 'Save all (ZIP)' : 'Save';
      $('#ptres').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (e) {
      toast(e.message || 'Something went wrong.');
    } finally {
      busyMsg('');
    }
  });
  $('#ptsv').onclick = job(async () => {
    if (ptOut.length == 1) {
      save(ptOut[0], ptOut[0].name);
      return toast('Saved to Downloads');
    }
    await loadJsZip();
    const z = new JSZip();
    ptOut.forEach((f) => z.file(f.name, f));
    save(await z.generateAsync({ type: 'blob' }), 'Split-' + day() + '.zip');
    toast('ZIP saved to Downloads');
  });
  $('#ptsh').onclick = job(async () => shareOrSave(ptOut));
  ptBtn();
}
