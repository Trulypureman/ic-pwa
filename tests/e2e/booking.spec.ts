import { test, expect, open, pick, tap, toastText, lastShare } from './fixtures';

test('Stamp booking: checks required fields, then makes an order PDF', async ({ app }) => {
  await open(app, 'stamp');
  await expect(app.locator('#ssn')).toHaveText(/^STMP\d{6}$/);
  await app.locator('#r1').fill('SYNLY TRADING');
  await app.locator('#r2').fill('BINTULU');
  await app.locator('#sb').click();
  await expect(toastText(app)).toContainText('phone number');
  await app.locator('#st').fill('0127664819');
  await app.locator('#sb').click();
  await expect(toastText(app)).toContainText('Cashier');
  await app.locator('#scs').fill('Ana');
  await app.locator('#sb').click();
  await expect(toastText(app)).toContainText('model');
  await app.locator('#sm').fill('S-844');
  await app.locator('#sb').click();
  await expect(app.locator('#srt')).toContainText(/STMP\d{6}\.pdf is ready \(1 page\)/);
  const no = (await app.locator('#ssn').textContent())!;
  await app.locator('#sshare').click();
  const shared = await lastShare(app);
  expect(shared?.files).toEqual([no + '.pdf']);
  await expect(app.locator('#sr')).toBeHidden();
  await expect(app.locator('#r1')).toHaveValue('');
  await expect(app.locator('#ssn')).not.toHaveText(no);
});

test('Stamp booking: two stamps (rectangle + combination) in one order', async ({ app }) => {
  await open(app, 'stamp');
  await app.locator('#r1').fill('FIRST STAMP');
  await app.locator('#sadd').click();
  await expect(toastText(app)).toContainText('Stamp 1 saved');
  await pick(app, 'ss', 'combo');
  await app.locator('#r1').fill('SECOND');
  await app.locator('#c1').fill('SEAL');
  await app.locator('#st').fill('0127664819');
  await app.locator('#scs').fill('Ana');
  await app.locator('#sml [data-m="0"]').fill('S-844');
  await app.locator('#sm').fill('Combo 1');
  // v1.3: the toast covers Submit for 3 s (fixed in the redesign).
  await expect(app.locator('#tst')).not.toHaveClass(/\bon\b/, { timeout: 10_000 });
  await tap(app, '#sb');
  await expect(app.locator('#srt')).toContainText('2 stamps, one page each');
});

test('Name tag: epoxy with Malaysia emblem makes an NTAGS order', async ({ app }) => {
  await open(app, 'tag');
  await expect(app.locator('#tsn')).toHaveText(/^NTAGS\d{6}$/);
  await pick(app, 'tt', 'Epoxy');
  await pick(app, 'te', 'Malaysia');
  await expect(app.locator('#tph')).toContainText('Malaysia emblem');
  await app.locator('#tn').pressSequentially('Abdul Rahman bin Ali');
  // Letters stop at 10.
  expect((await app.locator('#tn').inputValue()).replace(/[^A-Za-z]/g, '').length).toBe(10);
  await app.locator('#tct').fill('0127664819');
  await app.locator('#tcs').fill('Ana');
  await app.locator('#tb').click();
  await expect(app.locator('#trt')).toContainText(/NTAGS\d{6}\.pdf is ready/);
  await app.locator('#tshare').click();
  expect((await lastShare(app))?.files[0]).toMatch(/^NTAGS\d{6}\.pdf$/);
});

test('Stamp booking: models that fit are suggested and fill the Model box', async ({ app }) => {
  await open(app, 'stamp');
  await expect(app.locator('#sfit')).toBeHidden();
  for (const [id, t] of [
    ['#r1', 'SYNLY TRADING'],
    ['#r2', 'BINTULU'],
    ['#r3', '086-123 456'],
  ])
    await app.locator(id).fill(t);
  await expect(app.locator('#sfit')).toContainText('Self-ink models for 3 lines: Shiny S-842 (38 × 14 mm)');
  await expect(app.locator('#sfit')).not.toContainText('4910');
  await app.locator('#smsug [data-model^="Shiny S-843"]').click();
  await expect(app.locator('#sm')).toHaveValue('Shiny S-843 (47 × 18 mm)');
  await pick(app, 'ss', 'round');
  await expect(app.locator('#sfit')).toContainText('Round self-ink models: Shiny R-532 (Ø 32 mm)');
  await expect(app.locator('#sm')).toHaveAttribute('list', 'dm-round');
});
