/** Checks on files picked, dropped, pasted or shared into the app. */

/** The file's extension in lower case, without the dot ('' when none). */
export const fext = (f: File | Blob): string =>
  (((f as File).name || '').toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';

export const isPdfF = (f: File | Blob): boolean =>
  /pdf/.test(f.type || '') || /\.pdf$/i.test((f as File).name || '');

export const isDocx = (f: File | Blob): boolean =>
  /\.docx$/i.test((f as File).name || '') || /wordprocessingml/.test(f.type || '');

export const isImgF = (f: File | Blob): boolean =>
  /^image\//.test(f.type || '') || /^(jpe?g|png|webp|gif|heic|heif|bmp|avif)$/.test(fext(f));

/**
 * Word files shared from some apps arrive with no proper type: look inside.
 * A .docx is a zip (starts with "PK") holding word/document.xml.
 */
export async function sniffDocx(f: Blob): Promise<boolean> {
  try {
    if (f.size > 30e6) return false;
    const b = new Uint8Array(await f.arrayBuffer());
    return b[0] == 0x50 && b[1] == 0x4b && new TextDecoder('latin1').decode(b).includes('word/document.xml');
  } catch {
    return false;
  }
}

/** A file size for people: "820 KB" or "1.4 MB". */
export const kb = (bytes: number): string =>
  bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
