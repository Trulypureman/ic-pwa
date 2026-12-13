import { test, expect, open, fixture, download, idle } from './fixtures';

test('IC Copy: front and back, watermark, save PDF', async ({ app }) => {
  await open(app, 'ic');
  for (const slot of ['#s0', '#s1']) {
    await app.locator(`${slot} input`).setInputFiles(fixture('card.jpg'));
    await expect(app.locator('#cr')).toBeVisible();
    await app.locator('#ok').click();
    await expect(app.locator('#cr')).toBeHidden();
  }
  await expect(app.locator('#wt')).toBeVisible();
  await app.locator('#wm').uncheck();
  await expect(app.locator('#wt')).toBeHidden();
  await app.locator('#wm').check();
  expect(await download(app, '#bp')).toMatch(/^IC-\d{4}-\d\d-\d\d\.pdf$/);
});

test('IC Copy: several people on one A4, remove one, clear all', async ({ app }) => {
  await open(app, 'ic');
  await app.locator('#ba').click();
  await app.locator('#ba').click();
  await expect(app.locator('#ic1')).toBeVisible();
  for (const slot of ['#s0', '#s1', '#s2', '#s3', '#s4', '#s5']) {
    await app.locator(`${slot} input`).setInputFiles(fixture('card.jpg'));
    await expect(app.locator('#cr')).toBeVisible();
    await app.locator('#ok').click();
    await expect(app.locator('#cr')).toBeHidden();
  }
  await expect(app.locator('#s5')).toHaveClass(/has/);
  await app.locator('#sc').fill('130');
  await expect(app.locator('#sch')).toBeVisible();
  await app.locator('[data-rm="1"]').click();
  await expect(app.locator('#s5')).toHaveCount(0);
  await expect(app.locator('#s3')).toHaveClass(/has/);
  expect(await download(app, '#bp')).toMatch(/^IC-\d{4}-\d\d-\d\d\.pdf$/);
  app.once('dialog', (d) => d.accept());
  await app.locator('#br').click();
  await expect(app.locator('#s2')).toHaveCount(0);
  await expect(app.locator('#ic1')).toBeHidden();
});

test('A5 QR Poster: image to A5 PDF', async ({ app }) => {
  await open(app, 'qr');
  await app.locator('#q0 input').setInputFiles(fixture('poster.png'));
  await app.locator('#ok').click();
  await app.locator('#q2').check();
  expect(await download(app, '#qp')).toMatch(/^QR-A5-.*\.pdf$/);
});

test('Passport Photo: crop to 35 × 50 and fill 4R', async ({ app }) => {
  await open(app, 'photo');
  await app.locator('#phiG').setInputFiles(fixture('face.jpg'));
  await expect(app.locator('#ct')).toHaveText(/passport/i);
  await app.locator('#ok').click();
  await expect(app.locator('#phh')).toContainText('4 photos of 35 × 50 mm');
  await expect(app.locator('#phbg')).toContainText('plain and light');
  expect(await download(app, '#php')).toMatch(/^Photo-35x50-.*\.pdf$/);
});

test('Collage: two photos on one A4', async ({ app }) => {
  await open(app, 'collage');
  await expect(app.locator('#kp')).toBeDisabled();
  await app.locator('#k0 input').setInputFiles([fixture('face.jpg'), fixture('poster.png')]);
  await idle(app);
  await expect(app.locator('#kp')).toBeEnabled();
  expect(await download(app, '#kp')).toMatch(/^Collage-.*\.pdf$/);
});

test('Resize Photo: stays under the chosen limit', async ({ app }) => {
  await open(app, 'resize');
  // A big noisy photo is hard to compress, so it really has to shrink.
  const png = await app.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 1600;
    c.height = 1200;
    const g = c.getContext('2d')!;
    const d = g.createImageData(1600, 1200);
    for (let i = 0; i < d.data.length; i++) d.data[i] = (i * 2654435761) % 251;
    g.putImageData(d, 0, 0);
    const b = await new Promise<Blob>((r) => c.toBlob((x) => r(x!), 'image/png'));
    return Array.from(new Uint8Array(await b.arrayBuffer()));
  });
  await app
    .locator('#rsi')
    .setInputFiles({ name: 'noisy.png', mimeType: 'image/png', buffer: Buffer.from(png) });
  await idle(app);
  await app.locator('label.chip:has(input[name=rst][value="100"])').click();
  await idle(app);
  const size = await app.evaluate(() => (window as any).RS?.[0]?.out?.b?.size ?? null);
  if (size !== null) expect(size).toBeLessThanOrEqual(100_000);
  await expect(app.locator('#rsl small').first()).toContainText('KB');
  expect(await download(app, '#rsl [data-s="0"]')).toMatch(/-100KB\.jpg$/);
});
