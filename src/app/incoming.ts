/**
 * Files arriving from outside a feature's own picker: pasted, dropped on the
 * page, or shared from another app (WhatsApp, Gallery…). Each goes to the
 * feature on screen; from the home screen the app picks a sensible one.
 */
import { isPdfF } from '../core/files';
import { go, lastSvc, mode } from '../core/nav';
import { kadd } from '../features/collage/collage';
import { clearAll, enqueue, render } from '../features/ic-copy/ic-copy';
import { phAdd } from '../features/passport/passport';
import { ptAdd } from '../features/pdf-tools/pdf-tools';
import { qload } from '../features/qr-poster/qr-poster';
import { rsAdd } from '../features/resize/resize';
import { padd } from '../features/to-pdf/to-pdf';
import { uadd } from '../features/unlock/unlock';
import { cbAdd } from '../features/staff/combine';
import { hasPin } from '../features/staff/pin';

/** On a shop phone (staff mode set up), PDFs go to Combine & Print instead of Unlock PDF. */
const pdfScreen = () => (hasPin() ? 'combine' : 'unlock');

/** Which screen should receive these files: the one on screen, or a good one picked from Home. */
const target = (fs: (File | Blob)[]) =>
  mode != 'home'
    ? mode
    : fs.some(isPdfF)
      ? pdfScreen()
      : fs.some((f) => /\.docx$/i.test((f as File).name || '') || /wordprocessingml/.test(f.type || ''))
        ? 'pdf'
        : lastSvc();

const ADD: Record<string, (fs: any[]) => unknown> = {
  combine: cbAdd,
  unlock: uadd,
  collage: kadd,
  photo: phAdd,
  resize: rsAdd,
  pdft: ptAdd,
  qr: qload,
  pdf: padd,
};

/**
 * Hand the files to a screen. Decide the screen first: go() changes screens
 * after the slide animation, so `mode` is not updated yet when it returns.
 */
function deliver(fs: (File | Blob)[], fresh: boolean) {
  const t = target(fs);
  if (t != mode) go(t);
  const add = ADD[t];
  if (add) return add(fs);
  // IC Copy: a share starts a new copy, a paste or drop adds to it
  if (fresh) {
    clearAll();
    render();
  }
  enqueue(fs as File[]);
}
const take = (fs) => deliver(fs, false);
export async function takeShared() {
  if (!/[?&]shared=/.test(location.search)) return;
  history.replaceState(null, '', location.pathname);
  try {
    const c = await caches.open('ic-share'),
      fs = [];
    const keys = [...(await c.keys())].sort((x, y) => +x.url.split('/').pop()! - +y.url.split('/').pop()!);
    for (const k of keys) {
      const r = await c.match(k);
      if (r) {
        const b = await r.blob(),
          name = decodeURIComponent(r.headers.get('x-name') || '');
        fs.push(name ? new File([b], name, { type: b.type }) : b);
      }
      await c.delete(k);
    }
    if (fs.length) deliver(fs, true);
  } catch (e) {}
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  document.addEventListener('paste', (e) => {
    if (e.clipboardData) take([...e.clipboardData.files]);
  });
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    take([...e.dataTransfer.files]);
  });
}
