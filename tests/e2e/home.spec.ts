import { test, expect, open, toastText } from './fixtures';

const SERVICES = [
  'stamp',
  'tag',
  'ic',
  'photo',
  'pdf',
  'pdft',
  'unlock',
  'resize',
  'collage',
  'labels',
  'qr',
];

test('home lists Booking and Printing utilities, and every service opens', async ({ app }) => {
  await expect(app.getByRole('heading', { name: 'Booking' })).toBeVisible();
  await expect(app.getByRole('heading', { name: 'Printing utilities' })).toBeVisible();
  for (const s of SERVICES) {
    await open(app, s);
    await app.locator('#back').click();
    await expect.poll(() => app.evaluate(() => location.hash)).toBe('');
  }
});

test('About and Contact show shop details and opening hours', async ({ app }) => {
  await app.locator('header [data-go="contact"]').click();
  await expect(app.locator('#hrs')).toContainText('Monday');
  await expect(app.locator('#opn')).toHaveText(/Open now|Closed/);
  await app.locator('#back').click();
  await app.locator('header [data-go="about"]').click();
  await expect(app.locator('#vAbout')).toContainText('Synly Trading');
});

test('theme switch is remembered', async ({ app }) => {
  const dark = () => app.evaluate(() => document.documentElement.classList.contains('dark'));
  const before = await dark();
  await app.locator('#thm').click();
  expect(await dark()).toBe(!before);
  await app.reload();
  expect(await dark()).toBe(!before);
});

test('Easter egg: 15 taps on the logo show the donation QR, counting down from the 5th tap', async ({
  app,
}) => {
  for (let i = 0; i < 4; i++) await app.locator('#egg').click();
  await expect(app.locator('#tst')).not.toHaveClass(/on/);
  await app.locator('#egg').click();
  await expect(toastText(app)).toHaveText('10 taps to go');
  for (let i = 0; i < 9; i++) await app.locator('#egg').click();
  await expect(toastText(app)).toHaveText('1 tap to go');
  await app.locator('#egg').click();
  await expect(app.locator('#cofd')).toBeVisible();
  await app.locator('#cdx').click();
  await expect(app.locator('#cofd')).toBeHidden();
});
