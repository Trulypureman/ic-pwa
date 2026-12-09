/** Picture helpers: open image files, grayscale, rotate, thumbnails, JPEG. */
import { MAX } from './constants';

/**
 * Open an image file as a canvas (scaled down so its longest side is at most MAX).
 * Calls `done(null)` if the browser cannot read it; shows an alert unless `quiet`.
 */
export function readImg(
  file: Blob,
  done: (canvas: HTMLCanvasElement | null) => void,
  quiet?: boolean | number,
): void {
  const url = URL.createObjectURL(file),
    im = new Image();
  im.onload = () => {
    const k = Math.min(1, MAX / Math.max(im.width, im.height)),
      c = document.createElement('canvas');
    c.width = Math.round(im.width * k);
    c.height = Math.round(im.height * k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    done(c);
  };
  im.onerror = () => {
    URL.revokeObjectURL(url);
    if (!quiet) alert('This image format is not supported. Ask the customer to resend as PNG or JPG.');
    done(null);
  };
  im.src = url;
}

const grayCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** A black-and-white copy of the canvas (remembered, so repeated calls are free). */
export function gray(c: HTMLCanvasElement): HTMLCanvasElement {
  const hit = grayCache.get(c);
  if (hit) return hit;
  const t = document.createElement('canvas');
  t.width = c.width;
  t.height = c.height;
  const x = t.getContext('2d')!;
  x.drawImage(c, 0, 0);
  const d = x.getImageData(0, 0, t.width, t.height),
    a = d.data;
  for (let i = 0; i < a.length; i += 4)
    a[i] = a[i + 1] = a[i + 2] = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
  x.putImageData(d, 0, 0);
  grayCache.set(c, t);
  return t;
}

/** The canvas turned a quarter turn clockwise. */
export function rot90(c: HTMLCanvasElement): HTMLCanvasElement {
  const d = document.createElement('canvas');
  d.width = c.height;
  d.height = c.width;
  const x = d.getContext('2d')!;
  x.translate(d.width, 0);
  x.rotate(Math.PI / 2);
  x.drawImage(c, 0, 0);
  return d;
}

/** The canvas as a JPEG file (quality 0–1). */
export const toBlob = (c: HTMLCanvasElement, quality = 0.9): Promise<Blob> =>
  new Promise((resolve) => c.toBlob((b) => resolve(b!), 'image/jpeg', quality));

/** An image file (or JPEG blob) drawn onto a new canvas. */
export async function toCanvas(b: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(b),
    c = document.createElement('canvas');
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close?.();
  return c;
}

/** A small JPEG preview (longest side 240 px) as a data: URL. */
export function thumb(c: HTMLCanvasElement): string {
  const t = document.createElement('canvas'),
    k = 240 / Math.max(c.width, c.height);
  t.width = Math.max(1, Math.round(c.width * k));
  t.height = Math.max(1, Math.round(c.height * k));
  const x = t.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, t.width, t.height);
  x.drawImage(c, 0, 0, t.width, t.height);
  return t.toDataURL('image/jpeg', 0.7);
}
