import type { Page } from '@playwright/test';
import { test, expect, open, toastText, lastShare } from './fixtures';

/** Hold the header logo like a finger would. */
async function hold(page: Page) {
  const box = (await page.locator('#egg').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
}

async function setUp(page: Page, pin = '2468') {
  await hold(page);
  await expect(page.locator('#stf')).toBeVisible();
  await expect(page.locator('#stft')).toHaveText('Set up staff mode');
  await page.locator('#stp1').fill(pin);
  await page.locator('#stp2').fill(pin);
  await page.locator('#stfo').click();
  await expect(page.locator('#vStaff')).toBeVisible();
}

test('Staff mode: hold logo, set PIN, lock, wrong PIN, unlock', async ({ app }) => {
  await hold(app);
  await app.locator('#stp1').fill('12');
  await app.locator('#stp2').fill('12');
  await app.locator('#stfo').click();
  await expect(app.locator('#stfe')).toHaveText('Use 4 to 6 digits.');
  await app.locator('#stp1').fill('2468');
  await app.locator('#stp2').fill('2469');
  await app.locator('#stfo').click();
  await expect(app.locator('#stfe')).toHaveText('The two PINs are different.');
  await app.locator('#stp2').fill('2468');
  await app.locator('#stfo').click();
  await expect(app.locator('#vStaff')).toBeVisible();
  await expect(app.locator('#ste')).toContainText('No orders yet');

  await app.locator('#stlk').click();
  await expect(app.locator('#vHome')).toBeVisible();
  await expect(app.locator('#hStaff')).toBeHidden();
  // a link to the order book needs the PIN
  await app.evaluate(() => (location.hash = '#staff'));
  await expect(app.locator('#stf')).toBeVisible();
  await expect(app.locator('#vStaff')).toBeHidden();
  await app.locator('#stp1').fill('1111');
  await app.locator('#stfo').click();
  await expect(app.locator('#stfe')).toHaveText('Wrong PIN.');
  await app.locator('#stp1').fill('2468');
  await app.locator('#stfo').click();
  await expect(app.locator('#vStaff')).toBeVisible();
  await expect(app.locator('#hStaff')).toBeHidden(); // hidden only because we are not on Home
});

test('Staff mode: a held logo is not counted as an Easter egg tap', async ({ app }) => {
  for (let i = 0; i < 14; i++) await app.locator('#egg').click();
  await hold(app);
  await expect(app.locator('#stf')).toBeVisible();
  await expect(app.locator('#cofd')).toBeHidden();
});

test('Order book: a stamp order is saved, its status changes, and it is found by search', async ({ app }) => {
  await setUp(app);
  await app.locator('#stcn').fill('Ana');
  await app.locator('#back').click();
  await open(app, 'stamp');
  await app.locator('#r1').fill('SYNLY TRADING');
  await app.locator('#sn').fill('Ali bin Abu');
  await app.locator('#st').fill('0127664819');
  await app.locator('#scs').focus();
  await expect(app.locator('#scs')).toHaveValue('Ana'); // cashier name filled in
  await app.locator('#sm').fill('S-844');
  await app.locator('#sb').click();
  await expect(app.locator('#srt')).toContainText('is ready');
  const no = (await app.locator('#ssn').textContent())!;

  await app.locator('#back').click();
  await app.locator('#vHome [data-go="staff"]').click();
  const card = app.locator(`.oc[data-no="${no}"]`);
  await expect(card).toContainText('Ali bin Abu');
  await expect(card).toContainText('Rectangle · Regular · Blue ink · model S-844 · SYNLY TRADING');
  await expect(card.locator('.st')).toHaveText('Received');
  await card.locator('[data-status="ready"]').click();
  await expect(card.locator('.st')).toHaveText('Ready');
  await app.locator('#stq').fill('nobody');
  await expect(app.locator('#ste')).toHaveText('No orders match.');
  await app.locator('#stq').fill('4819');
  await expect(card).toBeVisible();

  // saved on the phone: still there after the app restarts (and is unlocked again)
  await app.reload();
  await expect(app.locator('#stf')).toBeVisible();
  await app.locator('#stp1').fill('2468');
  await app.locator('#stfo').click();
  await expect(app.locator(`.oc[data-no="${no}"] .st`)).toHaveText('Ready');
});

test('Order book: share all, import skips duplicates, reset wipes the phone', async ({ app }) => {
  await setUp(app);
  const file = (orders: object[]) => ({
    name: 'Synly-orders.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(JSON.stringify({ app: 'synly-orders', v: 1, orders })),
  });
  const base = {
    kind: 'tag',
    at: Date.now(),
    name: 'Mei Ling',
    phone: '0198887777',
    cashier: 'Bob',
    summary: 'Engraved · Pin · "MEI LING"',
    thumb: '',
    status: 'received',
    statusAt: Date.now(),
  };
  await app.locator('#stif').setInputFiles(file([{ ...base, no: 'NTAGS222222' }]));
  await expect(toastText(app)).toHaveText('Import: 1 added.');
  await app.locator('#stif').setInputFiles(
    file([
      { ...base, no: 'NTAGS222222' },
      { ...base, no: 'NTAGS333333', status: 'ready' },
    ]),
  );
  await expect(toastText(app)).toHaveText('Import: 1 added, 1 already here.');
  await expect(app.locator('.oc')).toHaveCount(2);
  await app.locator('#stsa').click();
  expect((await lastShare(app))?.files[0]).toMatch(/^Synly-orders-\d{4}-\d\d-\d\d\.txt$/);

  await app.locator('#stlk').click();
  await expect(app.locator('#vHome')).toBeVisible();
  await app.waitForTimeout(500); // let the slide back to Home finish
  await hold(app);
  app.once('dialog', (d) => d.accept());
  await app.locator('#stfr').click();
  await expect(toastText(app)).toContainText('Staff mode reset');
  await hold(app);
  await expect(app.locator('#stft')).toHaveText('Set up staff mode');
  await app.locator('#stp1').fill('1357');
  await app.locator('#stp2').fill('1357');
  await app.locator('#stfo').click();
  await expect(app.locator('.oc')).toHaveCount(0);
});

test('Without staff mode, bookings are not stored on the phone', async ({ app }) => {
  await open(app, 'tag');
  await app.locator('#tn').fill('ALI');
  await app.locator('#tct').fill('0127664819');
  await app.locator('#tcs').fill('Ana');
  await app.locator('#tb').click();
  await expect(app.locator('#trt')).toContainText('is ready');
  const stored = await app.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const r = indexedDB.open('synly-staff', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('orders', { keyPath: 'no' });
        r.onsuccess = () => {
          const q = r.result.transaction('orders').objectStore('orders').count();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );
  expect(stored).toBe(0);
});
