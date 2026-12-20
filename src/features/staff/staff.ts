/**
 * Staff mode: hold the header logo → enter the staff code → Staff dashboard.
 *
 * - The first time on a phone, staff choose the code (4 to 6 digits). Use the
 *   same code on every shop phone so all staff can open the dashboard.
 * - The dashboard shows today's numbers and one tile per staff tool
 *   (see sections.ts to add more). It is shared by all staff: no staff names.
 * - Unlocked until 1 hour without a tap, the app closes, or Lock is tapped.
 * - The code keeps staff tools out of customers' sight on a shared phone. It is
 *   not real security (the app's code is public). See docs/adr/0004.
 */
import { $, closest } from '../../core/dom';
import { go, guardView } from '../../core/nav';
import { toast } from '../../core/toast';
import { hideOrders, loadOrders, orderStats, showOrders } from './orders';
import { checkPin, forgetPin, hasPin, isUnlocked, lock, setPin, touch, unlock, validPin } from './pin';
import { allSections, lockedViews, onDashboardRedraw } from './sections';
import { wipeOrders } from './store';

const HOLD_MS = 800;
const dlg = $<HTMLDialogElement>('#stf');
const code0 = $<HTMLInputElement>('#stp0'),
  code1 = $<HTMLInputElement>('#stp1'),
  code2 = $<HTMLInputElement>('#stp2');
type Mode = 'setup' | 'unlock' | 'change';
let mode: Mode = 'unlock';
let wrongTries = 0,
  waitUntil = 0,
  /** Was staff mode unlocked at the last check? (to notice the idle lock) */
  was = false;

/** Is a staff screen (dashboard or a staff tool) showing? */
const onStaffScreen = () => ['staff', ...lockedViews()].includes(location.hash.slice(1));

/* ---------- staff code dialog ---------- */
function openDialog(m: Mode) {
  mode = m;
  const text = {
    setup: [
      'Set up staff mode',
      'Choose a 4 to 6 digit staff code. Use the same code on every shop phone.',
      'Set code',
    ],
    unlock: ['Staff', 'Enter the staff code.', 'Open dashboard'],
    change: [
      'Change staff code',
      'This changes the code on this phone only. Change it on the other shop phones too.',
      'Change code',
    ],
  }[m];
  $('#stft').textContent = text[0];
  $('#stfm').textContent = text[1];
  $('#stfo').textContent = text[2];
  $('#stp0w').hidden = m != 'change';
  $('#stp2w').hidden = m == 'unlock';
  $('#stp1l').textContent = m == 'unlock' ? 'Staff code' : 'New staff code';
  $('#stfr').hidden = m != 'unlock';
  $('#stfe').textContent = '';
  code0.value = code1.value = code2.value = '';
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
  (m == 'change' ? code0 : code1).focus();
}
const closeDlg = () => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));
const err = (m: string) => ($('#stfe').textContent = m);

/** Long press on the logo lands here. */
function openStaff() {
  if (isUnlocked()) return go('staff');
  openDialog(hasPin() ? 'unlock' : 'setup');
}

/** Checks the typed code; returns false (with a message) when wrong. */
async function codeOk(code: string, input: HTMLInputElement) {
  if (Date.now() < waitUntil) return (err('Too many tries. Wait 30 seconds.'), false);
  if (await checkPin(code)) return ((wrongTries = 0), true);
  input.value = '';
  if (++wrongTries >= 5) {
    wrongTries = 0;
    waitUntil = Date.now() + 30_000;
    return (err('Too many tries. Wait 30 seconds.'), false);
  }
  return (err('Wrong staff code.'), false);
}

async function submit() {
  const c1 = code1.value.trim();
  if (mode == 'unlock') {
    if (!(await codeOk(c1, code1))) return;
  } else {
    if (mode == 'change' && !(await codeOk(code0.value.trim(), code0))) return;
    if (!validPin(c1)) return err('Use 4 to 6 digits.');
    if (c1 !== code2.value.trim()) return err('The two codes are different.');
    await setPin(c1);
  }
  closeDlg();
  if (mode == 'change') return toast('Staff code changed on this phone.');
  unlock();
  was = true;
  void loadOrders();
  go('staff');
}

async function resetStaff() {
  if (
    !confirm(
      'Reset staff mode on this phone?\n\nThis deletes the staff code and every order saved on this phone. Orders shared to WhatsApp can be imported again.',
    )
  )
    return;
  await wipeOrders();
  forgetPin();
  hideOrders();
  lock();
  was = false;
  closeDlg();
  if (onStaffScreen()) go('home');
  toast('Staff mode reset. Hold the logo to set a new code.');
}

function lockNow(message: string) {
  lock();
  was = false;
  hideOrders();
  if (onStaffScreen()) go('home');
  toast(message);
}

/* ---------- dashboard ---------- */
const SVG = (inner: string) =>
  `<span class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${inner}</svg></span>`;

function drawDashboard() {
  const s = orderStats();
  $('#sd1').textContent = String(s.received);
  $('#sd2').textContent = String(s.ready);
  $('#sd3').textContent = String(s.today);
  $('#sdm').replaceChildren(
    ...allSections().map((sec) => {
      const b = document.createElement('button');
      b.className = 'utc';
      b.dataset.go = sec.view;
      b.innerHTML = SVG(sec.icon); // icons are fixed text from our own code
      const t = document.createElement('b'),
        n = document.createElement('small');
      t.textContent = sec.title;
      n.textContent = sec.note();
      b.append(t, n);
      return b;
    }),
  );
}

/** Wire up staff mode. Runs after the staff tools' init() and before navigation starts. */
export function init() {
  try {
    localStorage.removeItem('staffCashier'); // from v2.2, no longer used
  } catch {}
  for (const v of ['staff', ...lockedViews()])
    guardView(v, () => {
      if (isUnlocked()) return true;
      setTimeout(openStaff);
      return false;
    });
  onDashboardRedraw(drawDashboard);
  drawDashboard();

  /* hold the logo to open staff mode; a hold is not counted as a tap */
  const logo = $('#egg');
  let timer = 0,
    held = false;
  const cancel = () => clearTimeout(timer);
  logo.addEventListener('pointerdown', () => {
    held = false;
    cancel();
    timer = window.setTimeout(() => {
      held = true;
      try {
        navigator.vibrate?.(15);
      } catch {}
      openStaff();
    }, HOLD_MS);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => logo.addEventListener(t, cancel));
  logo.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener(
    'click',
    (e) => {
      if (held && closest(e, '#egg')) {
        held = false;
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  /* code dialog */
  $('#stff').addEventListener('submit', (e) => {
    e.preventDefault();
    void submit();
  });
  $('#stfx').onclick = closeDlg;
  $('#stfr').onclick = () => void resetStaff();

  /* dashboard buttons */
  $('#vStaff').addEventListener('click', (e) => {
    const f = closest(e, '[data-filter]');
    if (f) showOrders(f.dataset.filter);
  });
  $('#stchg').onclick = () => openDialog('change');
  $('#stlk').onclick = () => lockNow('Staff mode locked.');
  $('#strs').onclick = () => void resetStaff();

  /* keep the session alive while in use; lock after 1 hour idle */
  const check = () => {
    const now = isUnlocked();
    if (was && !now) lockNow('Staff mode locked after 1 hour without use.');
    was = now;
  };
  ['pointerdown', 'keydown'].forEach((t) =>
    document.addEventListener(
      t,
      () => {
        check();
        touch();
      },
      { capture: true, passive: true },
    ),
  );
  setInterval(check, 30_000);
}
