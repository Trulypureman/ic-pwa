/**
 * qpdf (a PDF toolkit compiled to WebAssembly) runs on the phone itself,
 * so PDFs and passwords never leave the device. Loaded only when first used.
 */

type QpdfInstance = {
  FS: { writeFile(path: string, data: Uint8Array): void; readFile(path: string): Uint8Array<ArrayBuffer> };
  callMain(args: string[]): number;
};
type QpdfFactory = (options: Record<string, unknown>) => Promise<QpdfInstance>;

let loading: Promise<QpdfFactory> | null = null;
function loadQpdf(): Promise<QpdfFactory> {
  return (loading ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'lib/qpdf.js';
    script.onload = () => {
      const factory = window.Module;
      try {
        delete window.Module;
      } catch {
        /* ignore */
      }
      resolve(factory);
    };
    script.onerror = () => {
      loading = null;
      reject(new Error('qpdf'));
    };
    document.head.append(script);
  }));
}

export type QpdfResult = { code: number; log: string; out: Uint8Array<ArrayBuffer> | null };

/**
 * Run one qpdf command. `files` are written in first, `outName` is read back.
 * A fresh qpdf instance per command keeps every run independent (no files or
 * passwords linger in memory). Exit code 3 means "worked, with warnings".
 */
export async function qrun(
  files: Record<string, Uint8Array>,
  args: string[],
  outName?: string,
): Promise<QpdfResult> {
  const make = await loadQpdf();
  let log = '';
  const q = await make({
    noInitialRun: true,
    locateFile: () => 'lib/qpdf.wasm',
    print: (t: string) => (log += t + '\n'),
    printErr: (t: string) => (log += t + '\n'),
  });
  for (const [name, data] of Object.entries(files)) q.FS.writeFile('/' + name, data);
  let code = 0;
  try {
    code = q.callMain(args);
  } catch (e) {
    code = (e as { status?: number })?.status ?? 99;
  }
  let out: Uint8Array<ArrayBuffer> | null = null;
  if (outName)
    try {
      out = q.FS.readFile('/' + outName);
    } catch {
      /* no output file */
    }
  return { code, log, out };
}

/** Number of pages in a PDF (0 if it cannot be read). Uses qpdf's JSON output. */
export async function uPages(data: Uint8Array): Promise<number> {
  try {
    const r = await qrun({ 'c.pdf': data }, ['--json=2', '--json-key=pages', 'c.pdf', 'c.json'], 'c.json');
    return r.out ? JSON.parse(new TextDecoder().decode(r.out)).pages.length : 0;
  } catch {
    return 0;
  }
}

/** True if the PDF is password-protected (its trailer names an /Encrypt dictionary). */
export const isEnc = (d: Uint8Array): boolean =>
  /\/Encrypt[\s\/<\d]/.test(
    new TextDecoder('latin1').decode(d.length > 4e6 ? d.subarray(d.length - 4e6) : d),
  );
