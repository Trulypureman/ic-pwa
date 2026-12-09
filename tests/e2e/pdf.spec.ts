import { test, expect, open, pick, fixture, download, idle, toastText, lastShare } from './fixtures';

test('To PDF: photo, Word file and PDF go into one PDF for WhatsApp', async ({ app }) => {
  await open(app, 'pdf');
  await app.locator('#pinI').setInputFiles(fixture('document-photo.jpg'));
  await idle(app);
  if (await app.locator('#cr').isVisible()) await app.locator('#ok').click();
  await app.locator('#pinF').setInputFiles([fixture('letter.docx'), fixture('two-landscape.pdf')]);
  await idle(app);
  await expect(app.locator('#pw')).toBeEnabled();
  await app.locator('#pw').click();
  await idle(app);
  const shared = await lastShare(app);
  expect(shared?.files.length).toBeGreaterThanOrEqual(1);
  expect(shared?.files.some((f) => f.endsWith('.pdf'))).toBe(true);
});

test('Unlock PDF: right password, wrong password then retry, print-locked', async ({ app }) => {
  await open(app, 'unlock');
  await app
    .locator('#u0 input')
    .setInputFiles([fixture('locked-900101.pdf'), fixture('locked-other.pdf'), fixture('print-locked.pdf')]);
  await app.locator('#upw').fill('900101');
  await app.locator('#ub').click();
  await idle(app);
  await expect(toastText(app)).toContainText('1 file needs a different password');
  await expect(app.locator('#ul .st.ok')).toHaveCount(2);
  await app.locator('#ul [data-p]').fill('OTHER99');
  await app.locator('#ul [data-a="r"]').click();
  await idle(app);
  await expect(app.locator('#ul .st.ok')).toHaveCount(3);
  await app.locator('#un').fill('Aminah statements');
  expect(await download(app, '#umv')).toBe('Aminah statements.pdf');
});

test('PDF tools: merge, pick pages, delete, rotate, split, compress', async ({ app }) => {
  await open(app, 'pdft');
  await app.locator('#pti').setInputFiles([fixture('five-pages.pdf'), fixture('two-landscape.pdf')]);
  await idle(app);
  await expect(app.locator('#pth')).toContainText('2 files, 7 pages');

  await pick(app, 'pto', 'merge');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(app.locator('#ptrt')).toContainText(/^Merged-.*\.pdf is ready/);

  await pick(app, 'pto', 'pages');
  await app.locator('#ptp').fill('9');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(toastText(app)).toContainText('Page 9 does not exist (this PDF has 7 pages)');
  await app.locator('#ptp').fill('7, 1-2, 5');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(app.locator('#ptrt')).toContainText('-pages.pdf is ready');

  await pick(app, 'pto', 'del');
  await app.locator('#ptd').fill('1-7');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(toastText(app)).toContainText('That would delete every page');
  await app.locator('#ptd').fill('2');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(app.locator('#ptrt')).toContainText('-edited.pdf is ready');

  await pick(app, 'pto', 'rot');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(app.locator('#ptrt')).toContainText('-rotated.pdf is ready');

  await pick(app, 'pto', 'split');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(app.locator('#ptrt')).toContainText('7 PDFs ready (one per page)');
  expect(await download(app, '#ptsv')).toMatch(/^Split-.*\.zip$/);

  await pick(app, 'pto', 'comp');
  await app.locator('#ptgo').click();
  await idle(app);
  await expect(app.locator('#ptrt')).toContainText('(was ');
});
