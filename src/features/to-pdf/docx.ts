/**
 * Word (.docx) to pictures: render with docx-preview, photograph each page with
 * html2canvas. Long content is split at paragraph / table-row edges.
 */
import { busyMsg } from '../../core/busy';
import { loadScript } from '../../core/load-script';
import { page } from './to-pdf';

/** The three libraries needed to turn a Word file into pictures, loaded in order. */
async function loadLibs(): Promise<void> {
  for (const src of ['lib/jszip.min.js', 'lib/docx-preview.min.js', 'lib/html2canvas.min.js'])
    await loadScript(src);
}
// Render the .docx with docx-preview, then photograph each page with html2canvas.
// Content that runs past a page is split at paragraph / table-row edges, keeping the page margins.
export async function docxPages(f) {
  await loadLibs();
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;z-index:-1;background:#fff;color:#000';
  document.body.append(host);
  const out = [];
  try {
    await docx.renderAsync(f, host, host, {
      className: 'docx',
      inWrapper: false,
      breakPages: true,
      ignoreLastRenderedPageBreak: false,
      useBase64URL: true,
      renderHeaders: true,
      renderFooters: true,
    });
    const st = document.createElement('style');
    st.textContent =
      'section.docx{box-shadow:none!important;border:0!important;border-radius:0!important;margin:0!important;background:#fff!important;color:#000!important;animation:none!important;transform:none!important}section.docx *{hyphens:manual!important;-webkit-hyphens:manual!important}';
    host.append(st);
    if (document.fonts) await document.fonts.ready;
    const secs = [...host.querySelectorAll('section.docx')];
    for (let j = 0; j < secs.length; j++) {
      const sec = secs[j],
        r = sec.getBoundingClientRect(),
        cs = getComputedStyle(sec);
      busyMsg(`Converting ${f.name}… page ${j + 1} of ${secs.length}`);
      const ph = parseFloat(cs.minHeight) || parseFloat(cs.height) || (r.width * 297) / 210,
        pt = parseFloat(cs.paddingTop) || 0,
        pb = parseFloat(cs.paddingBottom) || 0,
        k = Math.min(3, 2480 / r.width);
      const ends = [...sec.querySelectorAll('p,tr,li,img,h1,h2,h3,h4,h5,h6,table')]
        .map((e) => e.getBoundingClientRect().bottom - r.top)
        .filter((v) => v > 0)
        .sort((a, b) => a - b);
      const last = ends.length ? ends[ends.length - 1] : r.height - pb,
        cuts = [];
      let y0 = 0,
        d0 = 0;
      while (true) {
        const max = y0 + ph - pb - d0;
        if (last <= max + 1) {
          cuts.push([y0, Math.max(last, y0), d0]);
          break;
        }
        let e = 0;
        for (const v of ends) if (v > y0 + 20 && v <= max) e = v;
        if (!e) e = max;
        cuts.push([y0, e, d0]);
        y0 = e;
        d0 = pt;
      }
      const shot = await html2canvas(sec as HTMLElement, {
          scale: k,
          backgroundColor: '#fff',
          logging: false,
          useCORS: true,
        }),
        W = shot.width,
        H = Math.round(ph * k);
      for (const [a, e, d] of cuts) {
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, W, H);
        const sy = Math.round(a * k),
          sh = Math.min(Math.round((cuts.length == 1 ? ph : e - a) * k), shot.height - sy);
        if (sh > 0) x.drawImage(shot, 0, sy, W, sh, 0, Math.round(d * k), W, sh);
        out.push(await page(c, { doc: 1, pw: r.width * 0.75, ph: ph * 0.75 }));
      }
    }
  } finally {
    host.remove();
  }
  return out;
}
