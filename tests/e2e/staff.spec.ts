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

/** First time on this phone: hold the logo, choose the staff code. Ends on the dashboard. */
async function setUp(page: Page, code = '2468') {
  await hold(page);
  await expect(page.locator('#stft')).toHaveText('Set up staff mode');
  await page.locator('#stp1').fill(code);
  await page.locator('#stp2').fill(code);
  await page.locator('#stfo').click();
  await expect(page.locator('#vStaff')).toBeVisible();
}

async function unlockWith(page: Page, code: string) {
  await expect(page.locator('#stf')).toBeVisible();
  await page.locator('#stp1').fill(code);
  await page.locator('#stfo').click();
}

test('Staff: hold logo, set code, dashboard, lock, wrong code, unlock', async ({ app }) => {
  await hold(app);
  await expect(app.locator('#stp2w')).toBeVisible();
  await app.locator('#stp1').fill('12');
  await app.locator('#stp2').fill('12');
  await app.locator('#stfo').click();
  await expect(app.locator('#stfe')).toHaveText('Use 4 to 6 digits.');
  await app.locator('#stp1').fill('2468');
  await app.locator('#stp2').fill('2469');
  await app.locator('#stfo').click();
  await expect(app.locator('#stfe')).toHaveText('The two codes are different.');
  await app.locator('#stp2').fill('2468');
  await app.locator('#stfo').click();

  // the dashboard: numbers, a tile per staff tool, phone settings
  await expect(app.locator('#ttl')).toHaveText('Staff dashboard');
  await expect(app.locator('#sd1')).toHaveText('0');
  await expect(app.locator('#sdm [data-go="orders"]')).toContainText('Orders');
  await expect(app.locator('#sdm [data-go="combine"]')).toContainText('Combine & Print');

  await app.locator('#stlk').click();
  await expect(app.locator('#vHome')).toBeVisible();
  // a link to staff screens needs the code
  await app.evaluate(() => (location.hash = '#orders'));
  await expect(app.locator('#stft')).toHaveText('Staff');
  await expect(app.locator('#vOrders')).toBeHidden();
  await unlockWith(app, '1111');
  await expect(app.locator('#stfe')).toHaveText('Wrong staff code.');
  await unlockWith(app, '2468');
  await expect(app.locator('#vStaff')).toBeVisible();
  // while unlocked, holding the logo goes straight to the dashboard
  await app.locator('#back').click();
  await expect(app.locator('#vHome')).toBeVisible();
  await app.waitForTimeout(500);
  await hold(app);
  await expect(app.locator('#vStaff')).toBeVisible();
  await expect(app.locator('#stf')).toBeHidden();
});

test('Staff: change the staff code', async ({ app }) => {
  await setUp(app);
  await app.locator('#stchg').click();
  await expect(app.locator('#stp0w')).toBeVisible();
  await app.locator('#stp0').fill('0000');
  await app.locator('#stp1').fill('1357');
  await app.locator('#stp2').fill('1357');
  await app.locator('#stfo').click();
  await expect(app.locator('#stfe')).toHaveText('Wrong staff code.');
  await app.locator('#stp0').fill('2468');
  await app.locator('#stfo').click();
  await expect(toastText(app)).toHaveText('Staff code changed on this phone.');
  await app.locator('#stlk').click();
  await expect(app.locator('#vHome')).toBeVisible();
  await app.waitForTimeout(500);
  await hold(app);
  await unlockWith(app, '2468');
  await expect(app.locator('#stfe')).toHaveText('Wrong staff code.');
  await unlockWith(app, '1357');
  await expect(app.locator('#vStaff')).toBeVisible();
});

test('Staff: a held logo is not counted as an Easter egg tap', async ({ app }) => {
  for (let i = 0; i < 14; i++) await app.locator('#egg').click();
  await hold(app);
  await expect(app.locator('#stf')).toBeVisible();
  await expect(app.locator('#cofd')).toBeHidden();
});

test('Orders: a stamp order is saved, counted, its status changes, and search finds it', async ({ app }) => {
  await setUp(app);
  await app.locator('#back').click();
  await open(app, 'stamp');
  await app.locator('#r1').fill('SYNLY TRADING');
  await app.locator('#sn').fill('Ali bin Abu');
  await app.locator('#st').fill('0127664819');
  await app.locator('#scs').fill('Ana');
  await app.locator('#sm').fill('S-844');
  await app.locator('#sb').click();
  await expect(app.locator('#srt')).toContainText('is ready');
  const no = (await app.locator('#ssn').textContent())!;

  await app.locator('#back').click();
  await expect(app.locator('#vHome')).toBeVisible();
  await app.waitForTimeout(500);
  await hold(app);
  await expect(app.locator('#sd1')).toHaveText('1'); // to do
  await expect(app.locator('#sd3')).toHaveText('1'); // new today
  await app.locator('[data-filter="received"]').click();
  await expect(app.locator('#vOrders')).toBeVisible();
  const card = app.locator(`.oc[data-no="${no}"]`);
  await expect(card).toContainText('Ali bin Abu');
  await expect(card).toContainText('Rectangle · Regular · Blue ink · model S-844 · SYNLY TRADING');
  await card.locator('[data-status="ready"]').click();
  await expect(card).toBeHidden(); // the "Received" filter no longer matches
  await app.locator('input[name="stfl"][value="all"]').check();
  await expect(card.locator('.st')).toHaveText('Ready');
  await app.locator('#stq').fill('nobody');
  await expect(app.locator('#ste')).toHaveText('No orders match.');
  await app.locator('#stq').fill('4819');
  await expect(card).toBeVisible();
  await app.locator('#back').click();
  await expect(app.locator('#sd2')).toHaveText('1'); // ready for pickup

  // saved on the phone: still there after the app restarts
  await app.reload();
  await unlockWith(app, '2468');
  await app.locator('#sdm [data-go="orders"]').click();
  await expect(app.locator(`.oc[data-no="${no}"] .st`)).toHaveText('Ready');
});

test('Orders: share all, import skips duplicates, reset wipes the phone', async ({ app }) => {
  await setUp(app);
  await app.locator('#sdm [data-go="orders"]').click();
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

  await app.locator('#back').click();
  await expect(app.locator('#sd2')).toHaveText('1');
  app.once('dialog', (d) => d.accept());
  await app.locator('#strs').click();
  await expect(toastText(app)).toContainText('Staff mode reset');
  await expect(app.locator('#vHome')).toBeVisible();
  await app.waitForTimeout(500);
  await setUp(app, '1357');
  await expect(app.locator('#sd1')).toHaveText('0');
  await expect(app.locator('#sd2')).toHaveText('0');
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
