/**
 * Getting files out of the app: save to Downloads, share (WhatsApp and
 * others), print, and the standard Save PDF / Share / JPEG / Print buttons.
 */
import { job } from './busy';
import { $ } from './dom';
import { rot90, toBlob } from './image';
import { A4H, A4W, buildPdf } from './pdf';
import { toast } from './toast';

const beforeExport = new Map<HTMLCanvasElement, () => void>();
/** Run `fn` before `canvas` is turned into a JPEG/PDF (to finish a pending redraw). */
export function onBeforeExport(canvas: HTMLCanvasElement, fn: () => void): void {
  beforeExport.set(canvas, fn);
}

const jpeg = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve) => {
    beforeExport.get(c)?.();
    c.toBlob((b) => resolve(b!), 'image/jpeg', 0.92);
  });

/** Today's date as YYYY-MM-DD, used in file names. */
export const day = (): string => new Date().toISOString().slice(0, 10);

/**
 * File name with today's date. `prefix` is a string, or the old shorthand
 * 0 = 'IC-' and 1 = 'QR-A5-'.
 */
const fileName = (ext: string, prefix: string | number): string =>
  (typeof prefix == 'string' ? prefix : prefix ? 'QR-A5-' : 'IC-') + day() + '.' + ext;

/** Download a file. PDFs get a generic type so phones store them instead of opening a PDF reader. */
export function save(b: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    /\.pdf$/i.test(name) ? new Blob([b], { type: 'application/octet-stream' }) : b,
  );
  a.download = name;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 6e4);
}

/** A one-page A4 PDF of the canvas (landscape pages for wide canvases). */
async function a4Pdf(c: HTMLCanvasElement): Promise<Blob> {
  const wide = c.width > c.height,
    pw = wide ? A4H : A4W,
    ph = wide ? A4W : A4H;
  const jpg = new Uint8Array(await (await jpeg(c)).arrayBuffer());
  return buildPdf([{ jpg, w: c.width, h: c.height, pw, ph, x: 0, y: 0, dw: pw, dh: ph }]);
}

/** Show the picture in the hidden print image, print it, then clean up. */
async function printImage(picture: Blob, cleanup?: () => void): Promise<void> {
  const img = $<HTMLImageElement>('#pi'),
    url = URL.createObjectURL(picture);
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.src = url;
  });
  print();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    img.removeAttribute('src');
    cleanup?.();
  }, 6e4);
}

/**
 * Wire the four standard buttons (Save PDF, Share, JPEG, Print) of an A4 canvas.
 * `ids` are the button selectors in that order: [pdf, share, jpeg, print].
 */
export const outs = (
  c: HTMLCanvasElement,
  prefix: string | number,
  [pdfBtn, shareBtn, jpegBtn, printBtn]: string[],
) => {
  $(pdfBtn).onclick = job(async () => {
    save(await a4Pdf(c), fileName('pdf', prefix));
    toast('PDF saved to Downloads');
  });
  $(jpegBtn).onclick = job(async () => {
    save(await jpeg(c), fileName('jpg', prefix));
    toast('JPEG saved to Downloads');
  });
  $(shareBtn).onclick = job(async () => {
    const f = new File([await a4Pdf(c)], fileName('pdf', prefix), { type: 'application/pdf' });
    if (canShare([f]))
      try {
        await navigator.share({ files: [f] });
      } catch {
        /* closed the share sheet */
      }
    else save(f, f.name);
  });
  // the printer page is portrait, so wide pictures are turned first
  $(printBtn).onclick = job(async () => printImage(await jpeg(c.width > c.height ? rot90(c) : c)));
};

/** Print the canvas on paper of the given size in mm. */
export async function printAt(c: HTMLCanvasElement, wmm: number, hmm: number): Promise<void> {
  const style = document.createElement('style');
  style.textContent = `@page{size:${wmm}mm ${hmm}mm;margin:0}@media print{#pi{width:${wmm}mm!important;height:${hmm}mm!important}}`;
  document.head.append(style);
  await printImage(await toBlob(c, 0.95), () => style.remove());
}

/** Can this phone share these files directly (to WhatsApp etc.)? */
export const canShare = (files: File[]): boolean => !!navigator.canShare && navigator.canShare({ files });

/** Save several files, 0.4 s apart (browsers block many downloads at once). */
const saveEach = (files: File[]) => files.forEach((f, i) => setTimeout(() => save(f, f.name), i * 400));

/** Share the files, or save them when sharing is not available. */
export const shareOrSave = async (files: File[]): Promise<void> => {
  if (canShare(files))
    try {
      await navigator.share({ files });
    } catch {
      /* closed the share sheet */
    }
  else saveEach(files);
};

/**
 * Send files with a caption, for WhatsApp. Returns 'sent', 'cancel' (the share
 * sheet was closed) or 'fallback' (no sharing: files saved and WhatsApp opened).
 */
export async function waSend(files: File[], caption: string): Promise<'sent' | 'cancel' | 'fallback'> {
  const aborted = (e: unknown) => (e as Error)?.name == 'AbortError';
  if (canShare(files)) {
    try {
      await navigator.share({ files, text: caption });
      return 'sent';
    } catch (e) {
      if (aborted(e)) return 'cancel';
      // some apps refuse files + text together: try files only
      try {
        await navigator.share({ files });
        return 'sent';
      } catch (x) {
        return aborted(x) ? 'cancel' : 'fallback';
      }
    }
  }
  files.forEach((f) => save(f, f.name));
  toast('Saved to Downloads. Attach it in WhatsApp.');
  open('https://wa.me/?text=' + encodeURIComponent(caption), '_blank', 'noopener');
  return 'fallback';
}

/** Timer for the automatic "next order" reset (bookings). */
export let nxT = 0;
/**
 * After a booking is sent, clear the form for the next customer at once.
 * After it is saved, clear it in 6 s unless the cashier taps "Keep order".
 */
export function nextOrder(reset: () => void, how: 'send' | 'save'): void {
  clearTimeout(nxT);
  if (how == 'send') {
    reset();
    toast('Sent. Ready for the next order.');
    return;
  }
  nxT = window.setTimeout(() => {
    reset();
    toast('Ready for the next order.');
  }, 6000);
  toast('Saved to Downloads. New order in 6 seconds.', 'Keep order', () => clearTimeout(nxT));
}

/** Save files to Downloads and say so. */
export const saveAll = (files: File[]): void => {
  saveEach(files);
  toast(
    files.length > 1 ? files.length + ' files saved to Downloads' : files[0].name + ' saved to Downloads',
  );
};
