/**
 * Load a library from public/lib/ only when a feature first needs it.
 * This keeps the app's first start fast on slow phones.
 */

const loading = new Map<string, Promise<void>>();

/** Add <script src="..."> once; later calls reuse the same promise. A failed load can be retried. */
export function loadScript(src: string): Promise<void> {
  let p = loading.get(src);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.onload = () => resolve();
      el.onerror = () => {
        loading.delete(src);
        reject(new Error(src));
      };
      document.head.append(el);
    });
    loading.set(src, p);
  }
  return p;
}

/** JSZip, for "Save all (ZIP)". */
export const loadJsZip = (): Promise<void> =>
  window.JSZip ? Promise.resolve() : loadScript('lib/jszip.min.js');
