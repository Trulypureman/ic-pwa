import { readFileSync } from 'node:fs';
import { test, expect, fixture, idle, lastShare, toastText } from './fixtures';

/** Pages in a PDF file, by counting its /Type /Page objects. */
const pagesIn = (path: string) =>
  (readFileSync(path, 'latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;

test('Combine & Print: PDFs, a photo and a locked PDF become one PDF; Word is left out', async ({ app }) => {
  await app.evaluate(() => (location.hash = '#combine'));
  await expect(app.locator('#vCombine')).toBeVisible();
  await app
    .locator('#cbi')
    .setInputFiles([
      fixture('two-landscape.pdf'),
      fixture('card.jpg'),
      fixture('print-locked.pdf'),
      fixture('locked-900101.pdf'),
      fixture('letter.docx'),
      fixture('five-pages.pdf'),
    ]);
  const rows = app.locator('#cbl .uf');
  await expect(rows).toHaveCount(6);
  // the PDF engine loads on first use; on a busy test machine that can take a while
  await expect(app.locator('#cbl')).not.toContainText('Reading…', { timeout: 30_000 });
  await expect(rows.nth(4)).toContainText('Word file');
  await expect(rows.nth(3)).toContainText('Password needed');
  await expect(app.locator('#cbw')).toHaveText('2 files will be left out. Check the list.');

  // unlock the password-protected one on the spot
  await rows.nth(3).locator('input').fill('111111');
  await rows.nth(3).locator('[data-unlock]').click();
  await expect(toastText(app)).toContainText('Wrong password');
  await rows.nth(3).locator('input').fill('900101');
  await rows.nth(3).locator('[data-unlock]').click();
  await expect(app.locator('#cbw')).toHaveText('1 file will be left out. Check the list.');

  // remove the Word file, sort, then check the total the screen promises
  await rows.nth(4).locator('[data-rm]').click();
  await app.locator('#cbs').click();
  await expect(rows.first()).toContainText('card.jpg');
  const total = async () => +(await app.locator('#cbc').textContent())!.match(/(\d+) pages/)![1];
  const plain = await total();

  const [d1] = await Promise.all([app.waitForEvent('download'), app.locator('#cbv').click()]);
  await idle(app);
  expect(d1.suggestedFilename()).toMatch(/^Print-5files-\d{4}-\d\d-\d\d\.pdf$/);
  expect(pagesIn((await d1.path())!)).toBe(plain);

  // blank pages after odd-length files, for 2-sided printing
  await app.locator('#cbb').check();
  const withBlanks = await total();
  expect(withBlanks).toBeGreaterThan(plain);
  const [d2] = await Promise.all([app.waitForEvent('download'), app.locator('#cbv').click()]);
  await idle(app);
  expect(pagesIn((await d2.path())!)).toBe(withBlanks);

  await app.locator('#cbp').click();
  await idle(app);
  expect((await lastShare(app))?.files).toEqual([d2.suggestedFilename()]);
});

test('On a staff phone, PDFs shared or dropped into the app open Combine & Print', async ({ app }) => {
  await app.evaluate(() => localStorage.setItem('staffPin', JSON.stringify({ salt: 'x', hash: 'y' })));
  const pdf = [...readFileSync(fixture('five-pages.pdf'))];
  await app.evaluate((bytes) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(bytes)], 'Order 12.pdf', { type: 'application/pdf' }));
    document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, pdf);
  await expect(app.locator('#vCombine')).toBeVisible();
  await expect(app.locator('#cbl .uf')).toContainText('Order 12.pdf');
  await expect(app.locator('#cbc')).toHaveText('1 file · 5 pages');
});

test('Files shared from WhatsApp keep their names and order', async ({ app }) => {
  await app.evaluate(() => localStorage.setItem('staffPin', JSON.stringify({ salt: 'x', hash: 'y' })));
  const a = [...readFileSync(fixture('five-pages.pdf'))],
    b = [...readFileSync(fixture('two-landscape.pdf'))];
  // what the offline worker stores when files are shared to the app
  await app.evaluate(
    async ([a, b]) => {
      const c = await caches.open('ic-share');
      const put = (i: number, bytes: number[], name: string) =>
        c.put(
          new Request('shared/' + i),
          new Response(new Uint8Array(bytes), {
            headers: { 'content-type': 'application/pdf', 'x-name': encodeURIComponent(name) },
          }),
        );
      await put(0, a, 'Bab 1 nota.pdf');
      await put(1, b, 'Bab 2 latihan.pdf');
    },
    [a, b],
  );
  await app.goto('/?shared=1');
  await expect(app.locator('#vCombine')).toBeVisible();
  const rows = app.locator('#cbl .uf');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('1. Bab 1 nota.pdf');
  await expect(rows.nth(1)).toContainText('2. Bab 2 latihan.pdf');
  await expect(app.locator('#cbc')).toHaveText('2 files · 7 pages');
});
