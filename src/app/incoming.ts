/**
 * Files arriving from outside a feature's own picker: pasted, dropped on the
 * page, or shared from another app (WhatsApp, Gallery…). Each goes to the
 * feature on screen; from the home screen the app picks a sensible one.
 */
import { isPdfF } from '../core/files';
import { go, lastSvc, mode } from '../core/nav';
import { kadd } from '../features/collage/collage';
import { cards, enqueue, render, src, thumbs } from '../features/ic-copy/ic-copy';
import { phAdd } from '../features/passport/passport';
import { ptAdd } from '../features/pdf-tools/pdf-tools';
import { qload } from '../features/qr-poster/qr-poster';
import { rsAdd } from '../features/resize/resize';
import { padd } from '../features/to-pdf/to-pdf';
import { uadd } from '../features/unlock/unlock';

const take = (fs) => {
  if (mode == 'home')
    go(fs.some(isPdfF) ? 'unlock' : fs.some((f) => /\.docx$/i.test(f.name || '')) ? 'pdf' : lastSvc());
  mode == 'unlock'
    ? uadd(fs)
    : mode == 'collage'
      ? kadd(fs)
      : mode == 'photo'
        ? phAdd(fs)
        : mode == 'resize'
          ? rsAdd(fs)
          : mode == 'pdft'
            ? ptAdd(fs)
            : mode == 'qr'
              ? qload(fs)
              : mode == 'pdf'
                ? padd(fs)
                : enqueue(fs);
};
export async function takeShared() {
  if (!/[?&]shared=/.test(location.search)) return;
  history.replaceState(null, '', location.pathname);
  try {
    const c = await caches.open('ic-share'),
      fs = [];
    for (const k of await c.keys()) {
      const r = await c.match(k);
      if (r) fs.push(await r.blob());
      await c.delete(k);
    }
    if (fs.length) {
      if (mode == 'home')
        go(
          fs.some((f) => /pdf/.test(f.type || ''))
            ? 'unlock'
            : fs.some((f) => /wordprocessingml/.test(f.type || ''))
              ? 'pdf'
              : lastSvc(),
        );
      if (mode == 'unlock') uadd(fs);
      else if (mode == 'collage') kadd(fs);
      else if (mode == 'photo') phAdd(fs);
      else if (mode == 'resize') rsAdd(fs);
      else if (mode == 'pdft') ptAdd(fs);
      else if (mode == 'qr') qload(fs);
      else if (mode == 'pdf') padd(fs);
      else {
        cards.fill(null);
        src.fill(null);
        thumbs();
        render();
        enqueue(fs);
      }
    }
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
