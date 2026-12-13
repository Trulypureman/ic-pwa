import { test, expect, open } from './fixtures';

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

test('Easter eggs: 15 taps on the logo, 10 taps on "&"', async ({ app }) => {
  for (let i = 0; i < 15; i++) await app.locator('#egg').click();
  await expect(app.locator('#cofd')).toBeVisible();
  await app.locator('#cdx').click();
  for (let i = 0; i < 10; i++) await app.locator('#egg2').click();
  await expect(app.locator('#eg2')).toBeVisible();
});
