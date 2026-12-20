/**
 * Staff mode: a PIN-protected order book for the shop's own phones.
 *
 * - Hold the header logo for about a second to open it (set a PIN the first time).
 * - Stamp and name tag orders submitted on a phone with staff mode set up are
 *   saved here automatically, with status Received → Ready → Collected.
 * - Phones don't sync (no server): staff share an order file to the staff
 *   WhatsApp group and other phones import it. Duplicates are skipped.
 * - Collected orders are removed 90 days after pickup.
 */
import { $, closest } from '../../core/dom';
import { go, guardView } from '../../core/nav';
import { type NewOrder, type Order, type OrderStatus, onOrderCreated } from '../../core/orders';
import { day, shareOrSave } from '../../core/output';
import { toast } from '../../core/toast';
import { fromFile, keep, merge, newestFirst, search, toFile } from './order-book';
import { checkPin, forgetPin, hasPin, isUnlocked, lock, setPin, touch, unlock, validPin } from './pin';
import { allOrders, deleteOrders, getOrder, putOrders, wipeOrders } from './store';

const HOLD_MS = 800;
const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Received',
  ready: 'Ready',
  collected: 'Collected',
};
const KIND_LABEL = { stamp: 'Stamp', tag: 'Name tag' };

const dlg = $<HTMLDialogElement>('#stf');
const pin1 = $<HTMLInputElement>('#stp1'),
  pin2 = $<HTMLInputElement>('#stp2');
let orders: Order[] = [];
let wrongTries = 0,
  waitUntil = 0;

/* ---------- cashier name, remembered on this phone ---------- */
const cashier = () => {
  try {
    return localStorage.staffCashier || '';
  } catch {
    return '';
  }
};
/** Fill empty "Cashier name" boxes on the booking screens. */
function fillCashier() {
  if (!isUnlocked() || !cashier()) return;
  document.querySelectorAll<HTMLInputElement>('[data-cashier]').forEach((i) => {
    if (!i.value.trim()) i.value = cashier();
  });
}

/* ---------- PIN dialog ---------- */
function openStaff() {
  if (isUnlocked()) return go('staff');
  const setup = !hasPin();
  $('#stft').textContent = setup ? 'Set up staff mode' : 'Staff mode';
  $('#stfm').textContent = setup
    ? 'Choose a 4 to 6 digit PIN for this phone. It keeps staff tools out of sight of customers.'
    : 'Enter this phone’s staff PIN.';
  $('#stp2w').hidden = !setup;
  $('#stfo').textContent = setup ? 'Set PIN' : 'Unlock';
  $('#stfr').hidden = setup;
  $('#stfe').textContent = '';
  pin1.value = pin2.value = '';
  dlg.showModal ? dlg.showModal() : dlg.setAttribute('open', '');
  pin1.focus();
}
const closeDlg = () => (dlg.close ? dlg.close() : dlg.removeAttribute('open'));
const err = (m: string) => ($('#stfe').textContent = m);

async function submitPin() {
  const p = pin1.value.trim();
  if (!hasPin()) {
    if (!validPin(p)) return err('Use 4 to 6 digits.');
    if (p !== pin2.value.trim()) return err('The two PINs are different.');
    await setPin(p);
  } else {
    if (Date.now() < waitUntil) return err('Too many tries. Wait 30 seconds.');
    if (!(await checkPin(p))) {
      pin1.value = '';
      if (++wrongTries >= 5) {
        wrongTries = 0;
        waitUntil = Date.now() + 30_000;
        return err('Too many tries. Wait 30 seconds.');
      }
      return err('Wrong PIN.');
    }
    wrongTries = 0;
  }
  unlock();
  closeDlg();
  onUnlocked();
  go('staff');
}

async function resetStaff() {
  if (
    !confirm(
      'Reset staff mode on this phone?\n\nThis deletes the PIN and every order saved on this phone. Orders shared to WhatsApp can be imported again.',
    )
  )
    return;
  await wipeOrders();
  forgetPin();
  try {
    localStorage.removeItem('staffCashier');
  } catch {}
  orders = [];
  lock();
  closeDlg();
  onLocked();
  toast('Staff mode reset. Hold the logo to set a new PIN.');
}

/* ---------- lock / unlock ---------- */
function onUnlocked() {
  $('#hStaff').hidden = false;
  $<HTMLInputElement>('#stcn').value = cashier();
  fillCashier();
  void load();
}
function onLocked() {
  $('#hStaff').hidden = true;
  $('#sto').textContent = '';
  if (location.hash == '#staff') go('home');
}

/* ---------- the order book ---------- */
async function load() {
  try {
    const all = await allOrders(),
      kept = keep(all, Date.now());
    if (kept.length < all.length) {
      const k = new Set(kept.map((o) => o.no));
      await deleteOrders(all.filter((o) => !k.has(o.no)).map((o) => o.no));
    }
    orders = newestFirst(kept);
  } catch {
    orders = [];
    toast('Could not open the order book on this phone.');
  }
  render();
}

const el = (tag: string, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const when = (t: number) =>
  t
    ? new Date(t).toLocaleString('en-MY', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

function card(o: Order) {
  const c = el('article', 'oc');
  c.dataset.no = o.no;
  if (o.thumb) {
    const img = el('img') as HTMLImageElement;
    img.src = o.thumb;
    img.alt = '';
    c.append(img);
  }
  const body = el('div', 'ob'),
    top = el('div', 'ot');
  top.append(el('b', '', o.no), el('span', 'st ' + o.status, STATUS_LABEL[o.status]));
  body.append(
    top,
    el('small', '', `${KIND_LABEL[o.kind]} · ${when(o.at)}${o.cashier ? ' · ' + o.cashier : ''}`),
  );
  const who = el('p', 'ow', o.name || 'No name');
  const digits = o.phone.replace(/[^\d+]/g, '');
  if (digits) {
    const a = el('a', '', o.phone) as HTMLAnchorElement;
    a.href = 'tel:' + digits;
    who.append(' · ', a);
  }
  body.append(who, el('p', 'os', o.summary));
  const seg = el('div', 'oss');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', 'Status of ' + o.no);
  (Object.keys(STATUS_LABEL) as OrderStatus[]).forEach((s) => {
    const b = el('button', '', STATUS_LABEL[s]);
    b.dataset.status = s;
    b.setAttribute('aria-pressed', String(o.status == s));
    seg.append(b);
  });
  const act = el('div', 'oa'),
    share = el('button', '', 'Share'),
    del = el('button', 'lnk', 'Delete');
  share.dataset.act = 'share';
  del.dataset.act = 'del';
  act.append(share, del);
  body.append(seg, act);
  c.append(body);
  return c;
}

function render() {
  const f = document.querySelector<HTMLInputElement>('input[name="stfl"]:checked')?.value || 'all',
    q = $<HTMLInputElement>('#stq').value,
    shown = search(orders, q).filter((o) => f == 'all' || o.status == f),
    list = $('#sto');
  list.replaceChildren(...shown.map(card));
  const open = orders.filter((o) => o.status != 'collected').length;
  $('#stc').textContent = orders.length ? `${open} open · ${orders.length} total` : '';
  $('#hsc').textContent = orders.length
    ? `${open} open order${open == 1 ? '' : 's'}`
    : 'Orders on this phone';
  $('#ste').hidden = shown.length > 0;
  $('#ste').textContent = orders.length
    ? 'No orders match.'
    : 'No orders yet. They appear here when a stamp or name tag order is submitted on this phone, or when you import a shared file.';
  $<HTMLButtonElement>('#stsa').disabled = !orders.length;
}

async function setStatus(no: string, status: OrderStatus) {
  const o = orders.find((x) => x.no == no);
  if (!o || o.status == status) return;
  o.status = status;
  o.statusAt = Date.now();
  await putOrders([o]);
  render();
}

const orderFile = (list: Order[], name: string) => new File([toFile(list)], name, { type: 'text/plain' });

async function importFiles(files: File[]) {
  const incoming: Order[] = [];
  for (const f of files) incoming.push(...fromFile(await f.text()));
  if (!incoming.length) return toast('That file has no Synly orders.');
  const r = merge(orders, keep(incoming, Date.now()));
  await putOrders(r.orders);
  orders = r.orders;
  render();
  const parts = [];
  if (r.added) parts.push(`${r.added} added`);
  if (r.updated) parts.push(`${r.updated} updated`);
  if (r.same) parts.push(`${r.same} already here`);
  toast('Import: ' + (parts.join(', ') || 'nothing new') + '.');
}

/* ---------- orders from the booking screens ---------- */
async function saveOrder(n: NewOrder) {
  if (!hasPin()) return; // only phones set up for staff keep an order book
  try {
    const have = await getOrder(n.no),
      o: Order = have ? { ...have, ...n } : { ...n, status: 'received', statusAt: n.at };
    await putOrders([o]);
    if (isUnlocked()) await load();
  } catch {
    toast('The order PDF is ready, but it could not be saved in the order book.');
  }
}

/** Wire up the screen. Runs before navigation starts, so a #staff link is guarded. */
export function init() {
  guardView('staff', () => {
    if (isUnlocked()) return true;
    setTimeout(openStaff);
    return false;
  });
  onOrderCreated((o) => void saveOrder(o));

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

  /* PIN dialog */
  $('#stff').addEventListener('submit', (e) => {
    e.preventDefault();
    void submitPin();
  });
  $('#stfx').onclick = closeDlg;
  $('#stfr').onclick = () => void resetStaff();

  /* keep the session alive while in use; lock after 1 hour idle */
  let was = false;
  const check = () => {
    const now = isUnlocked();
    if (was && !now) {
      onLocked();
      toast('Staff mode locked after 1 hour without use.');
    }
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

  /* cashier name */
  $('#stcn').addEventListener('input', () => {
    try {
      localStorage.staffCashier = $<HTMLInputElement>('#stcn').value.trim();
    } catch {}
  });
  document.addEventListener('focusin', (e) => {
    if ((e.target as Element)?.matches?.('[data-cashier]')) fillCashier();
  });
  $('#stlk').onclick = $('#hlock').onclick = () => {
    lock();
    was = false;
    onLocked();
    toast('Staff mode locked.');
  };

  /* order list */
  $('#stq').addEventListener('input', render);
  $('#vStaff').addEventListener('change', (e) => {
    if ((e.target as HTMLInputElement).name == 'stfl') render();
  });
  $('#sto').addEventListener('click', async (e) => {
    const c = closest(e, '.oc');
    if (!c) return;
    const no = c.dataset.no,
      s = closest(e, '[data-status]'),
      a = closest(e, '[data-act]');
    if (s) return setStatus(no, s.dataset.status);
    if (a?.dataset.act == 'share') {
      const o = orders.find((x) => x.no == no);
      if (o) await shareOrSave([orderFile([o], `Synly-order-${no}.txt`)]);
    } else if (a?.dataset.act == 'del' && confirm(`Delete order ${no} from this phone?`)) {
      await deleteOrders([no]);
      orders = orders.filter((x) => x.no != no);
      render();
    }
  });
  $('#stsa').onclick = () => shareOrSave([orderFile(orders, `Synly-orders-${day()}.txt`)]);
  const inp = $<HTMLInputElement>('#stif');
  $('#sti').onclick = () => inp.click();
  inp.onchange = async () => {
    const fs = [...(inp.files || [])];
    inp.value = '';
    if (fs.length) await importFiles(fs);
  };
}
