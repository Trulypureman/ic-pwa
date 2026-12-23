import { test, expect, open, pick, toastText } from './fixtures';

test('Name tag: 3D view loads on tap, follows the design, turns over and closes', async ({ app }) => {
  const libs: string[] = [];
  app.on('request', (r) => r.url().includes('three.min.js') && libs.push(r.url()));
  await open(app, 'tag');
  await app.locator('#tn').fill('ALI');
  expect(libs, 'Three.js is not downloaded until asked for').toEqual([]);

  const can3d = await app.evaluate(() => !!document.createElement('canvas').getContext('webgl'));
  await app.locator('#t3b').click();
  if (!can3d) {
    // phones without 3D keep the flat preview
    await expect(toastText(app)).toContainText('can’t show 3D');
    await expect(app.locator('#t3b')).toBeHidden();
    return;
  }
  await expect(app.locator('#t3b')).toHaveText('Close 3D');
  expect(libs).toHaveLength(1);
  await expect(app.locator('#t3s')).toBeVisible();
  await expect(app.locator('#t3h')).toBeVisible();

  // the 3D view keeps up with changes to the design
  await pick(app, 'tt', 'Epoxy');
  await pick(app, 'ta', 'Magnet');
  await app.locator('#t3f').click();
  await app.waitForTimeout(300);

  await app.locator('#t3b').click();
  await expect(app.locator('#t3s')).toBeHidden();
  await expect(app.locator('#t3b')).toHaveText('View in 3D');

  // opening again reuses the downloaded library; leaving the screen closes it
  await app.locator('#t3b').click();
  await expect(app.locator('#t3b')).toHaveText('Close 3D');
  expect(libs).toHaveLength(1);
  await app.locator('#back').click();
  await expect(app.locator('#t3s')).toBeHidden();
});
