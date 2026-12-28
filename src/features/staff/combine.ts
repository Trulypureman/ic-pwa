/**
 * Staff dashboard → Combine & Print: a customer's many files become one PDF,
 * printed once (share it to Canon PRINT Business or any printer app).
 *
 * - Takes PDFs and photos, from WhatsApp's share menu or "Add files".
 *   Word files are listed but left out (convert them in To PDF first).
 * - Print-locked PDFs open by themselves; password-locked ones ask for the password.
 * - Photos become A4 pages (portrait or landscape to suit the photo).
 * - Optional blank page after files with an odd page count, so with 2-sided
 *   printing every file starts on its own sheet.
 * - Everything runs on the phone with qpdf; nothing is uploaded.
 */
import { busyMsg, job } from '../../core/busy';
import { $, closest } from '../../core/dom';
import { isImgF, isPdfF, kb } from '../../core/files';
import { readImg, toBlob } from '../../core/image';
import { day, save, shareOrSave } from '../../core/output';
import { A4H, A4W, type PdfPage, buildPdf } from '../../core/pdf';
import { isEnc, qrun, uPages } from '../../core/qpdf';
import { onRefresh } from '../../core/refresh';
import { state } from '../../core/state';
import { toast } from '../../core/toast';
import { addSection } from './sections';

type Item = {
  id: number;
  name: string;
  size: number;
  kind: 'pdf' | 'img' | 'skip';
  /** PDF bytes, unlocked. */
  data?: Uint8Array;
  file?: File;
  pages: number;
  status: 'ok' | 'locked' | 'bad' | 'skip' | 'wait';
};

let items: Item[] = [],
  nextId = 1,
  out: File | null = null;

const ok = () => items.filter((i) => i.status == 'ok');
const blanks = () => $<HTMLInputElement>('#cbb').checked;
/** Pages in the combined PDF, counting the blank pages that would be added. */
function totalPages() {
  const list = ok();
  let n = 0;
  list.forEach((i, k) => {
    n += i.pages;
    if (blanks() && k < list.length - 1 && i.pages % 2) n++;
  });
  return n;
}

/* ---------- adding files ---------- */
async function readPdf(it: Item, f: File) {
  let d = new Uint8Array(await f.arrayBuffer());
  if (isEnc(d)) {
    // print-locked files open without a password
    const r = await qrun({ 'i.pdf': d }, ['--decrypt', 'i.pdf', 'o.pdf'], 'o.pdf');
    if (r.out && r.code != 2) d = r.out;
    else {
      it.data = d;
      it.status = 'locked';
      return;
    }
  }
  it.data = d;
  it.pages = await uPages(d);
  it.status = it.pages ? 'ok' : 'bad';
}

/** Add files (from the picker, a drop, a paste or WhatsApp's share menu). */
export async function cbAdd(files: File[]) {
  if (!files.length) return;
  out = null;
  const fresh: [Item, File][] = files.map((f) => [
    {
      id: nextId++,
      name: f.name || 'file',
      size: f.size,
      kind: isPdfF(f) ? 'pdf' : isImgF(f) ? 'img' : 'skip',
      pages: 0,
      status: 'wait',
    },
    f,
  ]);
  items.push(...fresh.map(([it]) => it));
  render();
  for (const [it, f] of fresh) {
    try {
      if (it.kind == 'pdf') await readPdf(it, f);
      else if (it.kind == 'img') {
        it.file = f;
        it.pages = 1;
        it.status = 'ok';
      } else it.status = 'skip';
    } catch {
      it.status = 'bad';
    }
    render();
  }
}

async function unlockItem(id: number, pw: string) {
  const it = items.find((x) => x.id == id);
  if (!it?.data || !pw) return;
  const r = await qrun({ 'i.pdf': it.data }, ['--decrypt', '--password=' + pw, 'i.pdf', 'o.pdf'], 'o.pdf');
  if (!r.out || r.code == 2) return toast('Wrong password for ' + it.name + '.');
  it.data = r.out;
  it.pages = await uPages(r.out);
  it.status = it.pages ? 'ok' : 'bad';
  out = null;
  render();
}

/* ---------- the list ---------- */
const STATUS: Record<Item['status'], [string, string]> = {
  ok: ['ok', ''],
  wait: ['', 'Reading…'],
  locked: ['bad', 'Password needed'],
  bad: ['err', 'Can’t read'],
  skip: ['err', 'Not added'],
};
const el = (tag: string, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function row(it: Item, i: number) {
  const r = el('div', 'uf');
  r.dataset.id = String(it.id);
  const t = el('div', 't'),
    n = el('span', 'n', `${i + 1}. ${it.name}`),
    m = el('div', 'm'),
    [cls, label] = STATUS[it.status];
  const up = el('button', '', '↑'),
    down = el('button', '', '↓'),
    x = el('button', '', '✕');
  up.dataset.mv = '-1';
  down.dataset.mv = '1';
  x.dataset.rm = '1';
  up.setAttribute('aria-label', 'Move up');
  down.setAttribute('aria-label', 'Move down');
  x.setAttribute('aria-label', 'Remove ' + it.name);
  m.append(up, down, x);
  t.append(n, m);
  const info = el(
    'small',
    '',
    `${it.kind == 'img' ? 'Photo' : it.kind == 'pdf' ? 'PDF' : 'File'} · ${kb(it.size)}`,
  );
  const st = el(
    'span',
    'st ' + cls,
    it.status == 'ok' ? `${it.pages} page${it.pages > 1 ? 's' : ''}` : label,
  );
  const line = el('div', 't');
  line.append(info, st);
  r.append(t, line);
  if (it.status == 'skip')
    r.append(
      el(
        'small',
        '',
        /\.docx?$/i.test(it.name)
          ? 'Word file: turn it into a PDF in To PDF first.'
          : 'Only PDFs and photos can be combined.',
      ),
    );
  if (it.status == 'locked') {
    const rp = el('div', 'rp'),
      pw = el('input') as HTMLInputElement,
      go = el('button', 'p', 'Unlock');
    pw.type = 'password';
    pw.placeholder = 'PDF password';
    pw.autocomplete = 'off';
    pw.setAttribute('aria-label', 'Password for ' + it.name);
    go.dataset.unlock = '1';
    rp.append(pw, go);
    r.append(rp);
  }
  return r;
}

function render() {
  $('#cbl').replaceChildren(...items.map(row));
  const n = ok().length,
    pages = totalPages(),
    waiting = items.some((i) => i.status == 'wait');
  $('#cbc').textContent = n ? `${n} file${n > 1 ? 's' : ''} · ${pages} page${pages > 1 ? 's' : ''}` : '';
  $('#cbe').hidden = items.length > 0;
  const off = !n || waiting || state.busy;
  ['#cbp', '#cbv'].forEach((b) => ($<HTMLButtonElement>(b).disabled = off));
  $<HTMLButtonElement>('#cbs').disabled = items.length < 2 || state.busy;
  $<HTMLButtonElement>('#cbx').disabled = !items.length || state.busy;
  const skipped = items.filter((i) => i.status != 'ok' && i.status != 'wait').length;
  $('#cbw').hidden = !skipped;
  $('#cbw').textContent = skipped
    ? `${skipped} file${skipped > 1 ? 's' : ''} will be left out. Check the list.`
    : '';
}

/* ---------- combining ---------- */
/** A photo as one A4 page, turned to suit its shape, with a 5 mm margin. */
async function photoPage(f: File): Promise<PdfPage> {
  const c = await new Promise<HTMLCanvasElement | null>((res) => readImg(f, res, true));
  if (!c) throw new Error('photo');
  const wide = c.width > c.height,
    pw = wide ? A4H : A4W,
    ph = wide ? A4W : A4H,
    m = (5 / 25.4) * 72,
    k = Math.min((pw - 2 * m) / c.width, (ph - 2 * m) / c.height),
    dw = c.width * k,
    dh = c.height * k;
  const jpg = new Uint8Array(await (await toBlob(c, 0.9)).arrayBuffer());
  return { jpg, w: c.width, h: c.height, pw, ph, x: (pw - dw) / 2, y: (ph - dh) / 2, dw, dh };
}
let blankPdf: Uint8Array | null = null;
async function blank() {
  if (blankPdf) return blankPdf;
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 8, 8);
  const jpg = new Uint8Array(await (await toBlob(c, 0.9)).arrayBuffer());
  blankPdf = new Uint8Array(
    await buildPdf([{ jpg, w: 8, h: 8, pw: A4W, ph: A4H, x: 0, y: 0, dw: A4W, dh: A4H }]).arrayBuffer(),
  );
  return blankPdf;
}

async function combine(): Promise<File> {
  if (out) return out;
  const list = ok(),
    parts: Uint8Array[] = [];
  for (let k = 0; k < list.length; k++) {
    const it = list[k];
    busyMsg(`Adding file ${k + 1} of ${list.length}…`);
    parts.push(
      it.kind == 'pdf' ? it.data! : new Uint8Array(await buildPdf([await photoPage(it.file!)]).arrayBuffer()),
    );
    if (blanks() && k < list.length - 1 && it.pages % 2) parts.push(await blank());
  }
  busyMsg('Combining…');
  const files: Record<string, Uint8Array> = {};
  parts.forEach((d, i) => (files[`p${i}.pdf`] = d));
  const r = await qrun(
    files,
    ['--empty', '--pages', ...parts.flatMap((_, i) => [`p${i}.pdf`, '1-z']), '--', 'all.pdf'],
    'all.pdf',
  );
  busyMsg('');
  if (!r.out || r.code == 2) throw new Error('combine');
  out = new File([r.out], `Print-${list.length}files-${day()}.pdf`, { type: 'application/pdf' });
  return out;
}

/** Wire up the screen. */
export function init() {
  addSection({
    view: 'combine',
    title: 'Combine & Print',
    note: () => 'Many files, one PDF',
    icon: '<path d="M8 3h8l4 4v8"/><path d="M4 7h8l4 4v10H4z"/><path d="M8 15h4M8 18h6"/>',
  });
  onRefresh(render);
  const inp = $<HTMLInputElement>('#cbi');
  $('#cba').onclick = () => inp.click();
  inp.onchange = () => {
    const fs = [...(inp.files || [])];
    inp.value = '';
    void cbAdd(fs);
  };
  $('#cbb').onchange = () => {
    out = null;
    render();
  };
  $('#cbs').onclick = () => {
    items.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    out = null;
    render();
  };
  $('#cbx').onclick = () => {
    if (!confirm('Remove all files from this list?')) return;
    items = [];
    out = null;
    render();
  };
  $('#cbl').addEventListener('click', (e) => {
    const r = closest(e, '.uf');
    if (!r) return;
    const id = +r.dataset.id,
      i = items.findIndex((x) => x.id == id);
    const mv = closest(e, '[data-mv]'),
      rm = closest(e, '[data-rm]'),
      un = closest(e, '[data-unlock]');
    if (mv) {
      const j = i + +mv.dataset.mv;
      if (j < 0 || j >= items.length) return;
      [items[i], items[j]] = [items[j], items[i]];
    } else if (rm) items.splice(i, 1);
    else if (un) return void unlockItem(id, (r.querySelector('input') as HTMLInputElement).value);
    else return;
    out = null;
    render();
  });
  $('#cbl').addEventListener('keydown', (e) => {
    const t = e.target as HTMLInputElement;
    if (e.key == 'Enter' && t.type == 'password') void unlockItem(+closest(e, '.uf').dataset.id, t.value);
  });
  $('#cbp').onclick = job(async () => {
    try {
      await shareOrSave([await combine()]);
    } catch {
      busyMsg('');
      toast('Could not combine these files. Remove the last one added and try again.');
    }
  });
  $('#cbv').onclick = job(async () => {
    try {
      const f = await combine();
      save(f, f.name);
      toast('PDF saved to Downloads');
    } catch {
      busyMsg('');
      toast('Could not combine these files. Remove the last one added and try again.');
    }
  });
  render();
}
