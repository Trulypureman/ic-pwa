import { test as base, expect, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

/** Folder with the app to test: the Vite build by default. */
const APP_DIR = resolve(process.env.APP_DIR ?? 'dist');
export const FIXTURES = resolve('tests/fixtures');
export const fixture = (name: string) => join(FIXTURES, name);

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

/** Records what the app passed to the phone's share sheet (WhatsApp etc.). */
export type Shared = { files: string[]; text: string };

export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    // Serve the app folder on https://app.test/ (no real server needed).
    await page.route('https://app.test/**', (route) => {
      let path = decodeURIComponent(new URL(route.request().url()).pathname);
      if (path.endsWith('/')) path += 'index.html';
      const file = join(APP_DIR, path);
      if (!existsSync(file)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({
        status: 200,
        contentType: TYPES[extname(file)] ?? 'application/octet-stream',
        body: readFileSync(file),
      });
    });
    // Pretend the phone can share files, and remember what was shared.
    await page.addInitScript(() => {
      const w = window as unknown as { __shared: Shared[] };
      w.__shared = [];
      navigator.canShare = (d?: ShareData) => !!d?.files;
      navigator.share = async (d?: ShareData) => {
        w.__shared.push({ files: (d?.files ?? []).map((f) => f.name), text: d?.text ?? '' });
      };
      try {
        if (!sessionStorage.seeded) {
          localStorage.theme = 'light';
          sessionStorage.seeded = '1';
        }
      } catch {
        /* storage blocked */
      }
    });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await use(page);
    expect(errors, 'no JavaScript errors in the app').toEqual([]);
  },
});
export { expect };

/** Open a service from the home screen and wait for its screen. */
export async function open(page: Page, service: string) {
  await page.locator(`#vHome [data-go="${service}"]`).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(`#${service}`);
  await page.waitForTimeout(450); // let the slide transition finish
}

/** Wait until the busy overlay ("Converting…") is gone. */
export async function idle(page: Page) {
  await expect(page.locator('#bz')).toBeHidden({ timeout: 60_000 });
}

/** Click a button that saves a file and return the suggested file name. */
export async function download(page: Page, selector: string) {
  const [d] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  return d.suggestedFilename();
}

export const lastShare = (page: Page) =>
  page.evaluate(() => (window as unknown as { __shared: Shared[] }).__shared.at(-1));

/** Pick a radio option the way a person does: tap its label. */
export async function pick(page: Page, name: string, value: string): Promise<void> {
  await page.locator(`label:has(input[name="${name}"][value="${value}"])`).first().click();
}

/** The text of the toast message currently on screen. */
export function toastText(page: Page) {
  return page.locator('#tst span').first();
}

/**
 * Tap an element with a real pointer at its centre, without Playwright's
 * scroll-and-recheck loop (the shrinking header can make that loop chase a
 * moving target on long pages).
 */
export async function tap(page: Page, selector: string): Promise<void> {
  const el = page.locator(selector);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  const box = (await el.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
