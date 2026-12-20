/**
 * Staff dashboard → Orders: stamp and name tag orders kept on this phone.
 *
 * - Orders submitted on a phone with staff mode set up are saved here
 *   automatically, with status Received → Ready → Collected.
 * - Phones don't sync (no server): staff share an order file to the staff
 *   WhatsApp group and other phones import it. Duplicates are skipped and the
 *   newer status wins.
 * - Collected orders are removed 90 days after pickup.
 */
import { $, closest } from '../../core/dom';
import { go } from '../../core/nav';
import { type NewOrder, type Order, type OrderStatus, onOrderCreated } from '../../core/orders';
import { day, shareOrSave } from '../../core/output';
import { toast } from '../../core/toast';
import { fromFile, keep, merge, newestFirst, search, toFile } from './order-book';
import { hasPin, isUnlocked } from './pin';
import { addSection, lockedView, redrawDashboard } from './sections';
import { allOrders, deleteOrders, getOrder, putOrders } from './store';

const STATUS_LABEL: Record<OrderStatus, string> = {
  received: 'Received',
  ready: 'Ready',
  collected: 'Collected',
};
const KIND_LABEL = { stamp: 'Stamp', tag: 'Name tag' };

let orders: Order[] = [];

/* ---------- for the dashboard ---------- */
const startOfToday = () => new Date().setHours(0, 0, 0, 0);
export const orderStats = () => ({
  received: orders.filter((o) => o.status == 'received').length,
  ready: orders.filter((o) => o.status == 'ready').length,
  today: orders.filter((o) => o.at >= startOfToday()).length,
});
/** Open the Orders screen showing one status ('all' for every order). */
export function showOrders(filter: OrderStatus | 'all' = 'all') {
  const r = $<HTMLInputElement>(`input[name="stfl"][value="${filter}"]`);
  if (r) r.checked = true;
  $<HTMLInputElement>('#stq').value = '';
  render();
  go('orders');
}
/** Read the order book from the phone (and clear out old collected orders). */
export async function loadOrders() {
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
    toast('Could not open the orders on this phone.');
  }
  render();
}
/** Forget the orders shown on screen (on lock or reset). */
export function hideOrders() {
  orders = [];
  $('#sto').textContent = '';
}

/* ---------- the list ---------- */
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

// Built with textContent, never innerHTML: imported files are not trusted.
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
  const who = el('p', 'ow', o.name || 'No name'),
    digits = o.phone.replace(/[^\d+]/g, '');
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
    shown = search(orders, q).filter((o) => f == 'all' || o.status == f);
  $('#sto').replaceChildren(...shown.map(card));
  const open = orders.filter((o) => o.status != 'collected').length;
  $('#stc').textContent = orders.length ? `${open} open · ${orders.length} total` : '';
  $('#ste').hidden = shown.length > 0;
  $('#ste').textContent = orders.length
    ? 'No orders match.'
    : 'No orders yet. They appear here when a stamp or name tag order is submitted on this phone, or when you import a shared file.';
  $<HTMLButtonElement>('#stsa').disabled = !orders.length;
  redrawDashboard();
}

async function setStatus(no: string, status: OrderStatus) {
  const o = orders.find((x) => x.no == no);
  if (!o || o.status == status) return;
  o.status = status;
  o.statusAt = Date.now();
  await putOrders([o]);
  render();
}

/* ---------- share and import ---------- */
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
  if (!hasPin()) return; // only phones set up for staff keep orders
  try {
    const have = await getOrder(n.no),
      o: Order = have ? { ...have, ...n } : { ...n, status: 'received', statusAt: n.at };
    await putOrders([o]);
    if (isUnlocked()) await loadOrders();
  } catch {
    toast('The order PDF is ready, but it could not be saved in Orders.');
  }
}

/** Wire up the screen. */
export function init() {
  lockedView('orders');
  addSection({
    view: 'orders',
    title: 'Orders',
    note: () => {
      const n = orders.filter((o) => o.status != 'collected').length;
      return n ? `${n} open` : 'Stamps and name tags';
    },
    icon: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  });
  onOrderCreated((o) => void saveOrder(o));

  $('#stq').addEventListener('input', render);
  $('#vOrders').addEventListener('change', (e) => {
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
