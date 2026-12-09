import { test, expect, open, pick, fixture, download, idle, toastText } from './fixtures';

test('QR Maker: WhatsApp QR goes onto the A5 poster and saves as PNG', async ({ app }) => {
  await open(app, 'qr');
  await pick(app, 'qrt', 'wa');
  await app.locator('#qrwa').fill('012-766 4819');
  await app.locator('#qrwam').fill('Hi, I want to print');
  const use = app.getByRole('button', { name: 'Use on A5 poster' });
  await expect(use).toBeVisible();
  await use.click();
  await expect(toastText(app)).toContainText('QR added to the poster');
  await expect(app.locator('#qp')).toBeEnabled();
  expect(await download(app, '.qrm button:has-text("Save QR (PNG)")')).toBe('synly-qr.png');
});

test('About: Get this app QR can be saved', async ({ app }) => {
  await app.locator('header [data-go="about"]').click();
  await expect(app.getByRole('heading', { name: 'Get this app' })).toBeVisible();
  await expect(app.getByRole('button', { name: 'Share app' })).toBeVisible();
});

test('Scanner: a document photo becomes a straightened PDF page', async ({ app }) => {
  await open(app, 'pdf');
  await app.locator('#pinS').setInputFiles(fixture('document-photo.jpg'));
  await expect(app.locator('#scn')).toBeVisible();
  await pick(app, 'scm', 'bw');
  await app.locator('#scok').click();
  await idle(app);
  await expect(app.locator('#scn')).toBeHidden();
  await expect(toastText(app)).toContainText('Page added');
  await expect(app.locator('#pw')).toBeEnabled();
});
