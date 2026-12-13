import { test, expect, open, download, pick } from './fixtures';

test('Name labels: needs a name, fills the chosen sheet, skips used labels, saves PDF', async ({ app }) => {
  await open(app, 'labels');
  await expect(app.locator('#lbp')).toBeDisabled();
  await expect(app.locator('#lbn')).toHaveText('21 labels');
  await app.locator('#lb1').fill('Aisyah binti Ahmad');
  await app.locator('#lb2').fill('3 Bestari');
  await expect(app.locator('#lbp')).toBeEnabled();
  await pick(app, 'lbs', '65');
  await expect(app.locator('#lbn')).toHaveText('65 labels');
  await app.locator('#lbsk').fill('5');
  await expect(app.locator('#lbn')).toHaveText('60 labels');
  expect(await download(app, '#lbp')).toMatch(/^Labels-\d{4}-\d\d-\d\d\.pdf$/);
});

test('Name labels: style choices are remembered, the name is not', async ({ app }) => {
  await open(app, 'labels');
  await app.locator('#lb1').fill('Wei Ling');
  await pick(app, 'lbs', '40');
  await pick(app, 'lbi', 'blue');
  await app.reload(); // the app reopens on the same screen
  await expect(app.locator('#vLbl')).toBeVisible();
  await expect(app.locator('input[name="lbs"][value="40"]')).toBeChecked();
  await expect(app.locator('input[name="lbi"][value="blue"]')).toBeChecked();
  await expect(app.locator('#lb1')).toHaveValue('');
});
