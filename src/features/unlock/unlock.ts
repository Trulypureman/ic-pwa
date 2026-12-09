/**
 * Unlock PDF: remove the password from bank statements and similar PDFs, on the
 * phone (qpdf). Passwords are never stored and are wiped on leaving the screen.
 */
import { state } from '../../core/state';
import { busyMsg, job } from '../../core/busy';
import { WA } from '../../core/constants';
import { $, closest } from '../../core/dom';
import { isPdfF } from '../../core/files';
import { save } from '../../core/output';
import { isEnc, qrun, uPages } from '../../core/qpdf';
import { toast } from '../../core/toast';
import { onRefresh, refresh } from '../../core/refresh';
import { loadJsZip } from '../../core/load-script';
import { onLeaveView } from '../../core/nav';

/* ---------- Unlock PDF: qpdf (WebAssembly) runs on this phone; passwords are never stored ---------- */
const U = [],
  ul = $('#ul'),
  u0 = $('#u0'),
  uin = u0.querySelector('input'),
  upw = $('#upw');
let uOut = null;
const ust = (it) =>
  ({
    wait: ['wait', 'Ready'],
    ok: ['ok', 'Unlocked'],
    plain: ['plain', 'Not locked'],
    bad: ['bad', 'Wrong password'],
    err: ['err', 'Not supported'],
    busy: ['wait', 'Working…'],
  })[it.s];
function ulist() {
  ul.innerHTML = '';
  U.forEach((it, i) => {
    const d = document.createElement('div');
    d.className = 'uf';
    const [c, t] = ust(it);
    d.innerHTML =
      `<span class="n"></span><div class="t"><span class="st ${c}">${t}</span><span class="m"><button data-a="u" data-i="${i}" aria-label="Move up" ${i ? '' : 'disabled'}>&#8593;</button><button data-a="d" data-i="${i}" aria-label="Move down" ${i < U.length - 1 ? '' : 'disabled'}>&#8595;</button><button data-a="x" data-i="${i}" aria-label="Remove">&#10005;</button></span></div>` +
      (it.s == 'bad'
        ? `<div class="rp"><input class="mask" data-p="${i}" autocomplete="off" autocapitalize="off" spellcheck="false" data-lpignore="true" data-1p-ignore placeholder="This file's password"><button class="p" data-a="r" data-i="${i}">Retry</button></div>`
        : '');
    d.querySelector('.n').textContent =
      it.f.name + (it.pages ? ` · ${it.pages} page${it.pages > 1 ? 's' : ''}` : '');
    const pi2 = d.querySelector<HTMLInputElement>('[data-p]');
    if (pi2) pi2.value = it.pw || '';
    ul.append(d);
  });
  ubtn();
}
export function ubtn() {
  const done = U.filter((x) => x.s == 'ok' || x.s == 'plain').length,
    todo = U.filter((x) => x.s == 'wait' || x.s == 'bad').length,
    bad = U.filter((x) => x.s == 'bad').length;
  $('#ub').disabled = state.busy || !todo;
  $('#ub').textContent = U.some((x) => x.s != 'wait') && todo ? 'Unlock remaining' : 'Unlock all';
  ['#ums', '#umv', '#uwa', '#uea', '#uzip'].forEach((b) => ($(b).disabled = state.busy || !done));
  $('#umh').textContent = bad
    ? `${bad} file${bad > 1 ? 's are' : ' is'} still locked and will be left out of the merged PDF.`
    : 'Only unlocked files are merged.';
}
export function uadd(fs) {
  let skip = 0;
  for (const f of fs) {
    if (!f || !isPdfF(f)) {
      skip++;
      continue;
    }
    U.push({ f, s: 'wait' });
  }
  if (skip) toast(skip + ' file' + (skip > 1 ? 's are' : ' is') + ' not a PDF and was skipped.');
  uOut = null;
  ulist();
}
// trailer holds /Encrypt
async function uOne(it, pw) {
  const data = new Uint8Array(await it.f.arrayBuffer());
  if (!isEnc(data)) {
    const n = await uPages(data);
    if (n) {
      it.out = data;
      it.s = 'plain';
      it.pages = n;
    } else it.s = 'err';
    return;
  }
  // '' first: files that only block printing/copying open without a password
  for (const p of [...new Set(['', it.pw || '', pw || ''])]) {
    const r = await qrun(
      { 'i.pdf': data },
      ['--decrypt', ...(p ? ['--password=' + p] : []), 'i.pdf', 'o.pdf'],
      'o.pdf',
    );
    if ((r.code == 0 || r.code == 3) && r.out && r.out.length) {
      it.out = r.out;
      it.s = 'ok';
      it.pw = '';
      it.pages = await uPages(r.out);
      return;
    }
  }
  it.s = 'bad';
}
async function uRun(list) {
  if (state.busy) return;
  state.busy = true;
  refresh();
  const pw = upw.value;
  try {
    for (let n = 0; n < list.length; n++) {
      const it = list[n];
      it.s = 'busy';
      ulist();
      busyMsg(`Unlocking ${n + 1} of ${list.length}…`);
      try {
        await uOne(it, pw);
      } catch (e) {
        it.s = 'err';
      }
    }
  } catch (e) {
    toast('The unlock engine could not start. Please check your connection once, then try again.');
  } finally {
    state.busy = false;
    busyMsg('');
    uOut = null;
    ulist();
    refresh();
  }
  const bad = list.filter((x) => x.s == 'bad').length,
    err = list.filter((x) => x.s == 'err').length;
  toast(
    bad
      ? `${bad} file${bad > 1 ? 's need' : ' needs'} a different password.`
      : err
        ? `${err} file${err > 1 ? 's' : ''} could not be unlocked.`
        : 'All files are ready.',
  );
}
const uName = () =>
  $('#un')
    .value.trim()
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ') || 'Synly-merged-' + new Date().toISOString().slice(0, 10);
async function uMerged() {
  if (uOut) return uOut;
  const ok = U.filter((x) => x.s == 'ok' || x.s == 'plain');
  busyMsg('Merging…');
  let r;
  if (ok.length == 1) r = { out: ok[0].out, code: 0 };
  else {
    const files = {};
    ok.forEach((x, i) => (files['p' + i + '.pdf'] = x.out));
    r = await qrun(
      files,
      ['--empty', '--pages', ...ok.flatMap((x, i) => ['p' + i + '.pdf', '1-z']), '--', 'm.pdf'],
      'm.pdf',
    );
  }
  if (!r.out) throw new Error('merge');
  uOut = new File([r.out], uName() + '.pdf', { type: 'application/pdf' });
  return uOut;
}
const ujob = (fn) =>
  job(async () => {
    try {
      await fn();
    } finally {
      busyMsg('');
    }
  });
const ushare = async (fs: File[], text?: string) => {
  if (navigator.canShare && navigator.canShare({ files: fs }))
    try {
      await navigator.share(text ? { files: fs, text } : { files: fs });
    } catch (e) {}
  else {
    fs.forEach((f) => save(f, f.name));
    return false;
  }
  return true;
};
const uFiles = () =>
  U.filter((x) => x.s == 'ok' || x.s == 'plain').map(
    (x) =>
      new File([x.out], x.f.name.replace(/\.pdf$/i, '') + (x.s == 'ok' ? '-unlocked' : '') + '.pdf', {
        type: 'application/pdf',
      }),
  );
// privacy: wipe passwords (and, for New batch, the files) — never written to storage
export function uWipe(all?: boolean | number) {
  upw.value = '';
  U.forEach((x) => (x.pw = ''));
  ul.querySelectorAll('[data-p]').forEach((x) => (x.value = ''));
  if (all) {
    U.length = 0;
    uOut = null;
    $('#un').value = '';
    ulist();
  }
}
let uT = 0;
function uIdle() {
  clearTimeout(uT);
  uT = window.setTimeout(() => {
    if (upw.value || U.some((x) => x.pw)) {
      uWipe();
      toast('Password cleared after 5 minutes of no activity.');
    }
  }, 3e5);
}

/** Wire up the screen. Called once at start-up, in the original order. */
export function init() {
  // leaving Unlock PDF wipes typed passwords
  onLeaveView('unlock', () => uWipe());
  onRefresh(ubtn);
  ul.onclick = async (e) => {
    const b = closest(e, 'button[data-a]');
    if (!b || state.busy) return;
    const i = +b.dataset.i,
      a = b.dataset.a;
    if (a == 'u') [U[i - 1], U[i]] = [U[i], U[i - 1]];
    else if (a == 'd') [U[i + 1], U[i]] = [U[i], U[i + 1]];
    else if (a == 'x') U.splice(i, 1);
    else if (a == 'r') {
      const v = ul.querySelector(`[data-p="${i}"]`).value;
      U[i].pw = v;
      return uRun([U[i]]);
    }
    uOut = null;
    ulist();
  };
  ul.oninput = (e) => {
    const t = closest(e, '[data-p]');
    if (t) U[+t.dataset.p].pw = t.value;
    uIdle();
  };
  ul.onkeydown = (e) => {
    const t = closest(e, '[data-p]');
    if (t && e.key == 'Enter') {
      U[+t.dataset.p].pw = t.value;
      uRun([U[+t.dataset.p]]);
    }
  };
  $('#ub').onclick = () => uRun(U.filter((x) => x.s == 'wait' || x.s == 'bad'));
  upw.onkeydown = (e) => {
    if (e.key == 'Enter') $('#ub').click();
  };
  $('#ueye').onclick = () => {
    const m = upw.classList.toggle('mask');
    $('#ueye').setAttribute('aria-label', m ? 'Show password' : 'Hide password');
    ul.querySelectorAll('[data-p]').forEach((x) => x.classList.toggle('mask', m));
  };
  $('#ums').onclick = ujob(async () => {
    await ushare([await uMerged()]);
  });
  $('#umv').onclick = ujob(async () => {
    const f = await uMerged();
    save(f, f.name);
    toast(f.name + ' saved');
  });
  $('#uwa').onclick = ujob(async () => {
    const f = await uMerged(),
      t =
        'Print request for Synly Printing Services' +
        ($('#un').value.trim() ? ' from ' + $('#un').value.trim() : '');
    if (!(await ushare([f], t))) {
      toast('PDF saved. Attach it in the WhatsApp chat.');
      open('https://wa.me/' + WA + '?text=' + encodeURIComponent(t), '_blank', 'noopener');
    }
  });
  $('#uea').onclick = ujob(async () => {
    const fs = uFiles();
    if (!(await ushare(fs))) toast(fs.length + ' PDFs saved');
  });
  $('#uzip').onclick = ujob(async () => {
    busyMsg('Making ZIP…');
    await loadJsZip();
    const z = new JSZip(),
      seen = {};
    uFiles().forEach((f) => {
      let n = f.name,
        k = 1;
      while (seen[n]) n = f.name.replace(/\.pdf$/, '') + `-${++k}.pdf`;
      seen[n] = 1;
      z.file(n, f);
    });
    const b = await z.generateAsync({ type: 'blob' });
    save(new File([b], uName() + '.zip', { type: 'application/zip' }), uName() + '.zip');
    toast('ZIP saved');
  });
  $('#unew').onclick = () => {
    uWipe(1);
    toast('Cleared. Ready for the next customer.');
  };
  upw.addEventListener('input', uIdle);
  addEventListener('pagehide', () => uWipe(1));
  uin.onchange = () => {
    const f = [...uin.files];
    uin.value = '';
    uadd(f);
  };
  u0.onclick = () => uin.click();
  u0.onkeydown = (e) => {
    if (e.key == 'Enter' || e.key == ' ') {
      e.preventDefault();
      uin.click();
    }
  };
  u0.ondragover = (e) => {
    e.preventDefault();
    u0.classList.add('drag');
  };
  u0.ondragleave = () => u0.classList.remove('drag');
  u0.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    u0.classList.remove('drag');
    uadd([...e.dataTransfer.files]);
  };
  ulist();
}
