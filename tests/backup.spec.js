// Backup and restore, delete everything, and that the app opens with no internet and no errors.
const { test, expect, settle } = require('./fixtures');
const { ymd, data, start, stored, tab, KEY } = require('./app');

test('a backup file brings everything back on an empty phone', async ({ page, errors, blocked }, testInfo) => {
  const before = data({
    jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-3), status: 'heard', followUp: ymd(2), history: [{ date: ymd(-3), text: 'Applied' }], prep: [], notes: 'Ask for Dana' }],
    letters: [{ id: 'l1', jobId: 'j1', company: 'Acme', role: 'Picker', to: 'Dana', date: 'December 1, 2026', body: 'Dear Dana,', updated: 5 }],
  });
  await start(page, before);
  await tab(page, 'More').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  expect(download.suggestedFilename()).toBe(`job-hunt-life-backup-${ymd(0)}.json`);
  const file = testInfo.outputPath('backup.json');
  await download.saveAs(file);

  await page.getByRole('button', { name: 'Delete everything in the app' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('button', { name: '+ Add a job I applied for' })).toBeVisible();
  await settle(page);
  expect((await stored(page)).jobs).toHaveLength(0);

  await tab(page, 'More').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup' }).click()]);
  await chooser.setFiles(file);
  await expect(page.getByRole('dialog')).toContainText('It has 1 jobs and 1 cover letters.');
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('Acme')).toBeVisible();
  await settle(page);

  const after = await stored(page);
  expect(after.jobs).toEqual(before.jobs);
  expect(after.letters).toEqual(before.letters);
  expect(after.profile).toEqual(before.profile);
  expect(after.app).toBeUndefined();
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('a file that is not a backup is refused and changes nothing', async ({ page }, testInfo) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(0), status: 'applied', history: [], prep: [] }] }));
  const bad = testInfo.outputPath('other.json');
  require('fs').writeFileSync(bad, JSON.stringify({ app: 'budget-life', jobs: [] }));
  await tab(page, 'More').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup' }).click()]);
  await chooser.setFiles(bad);
  await expect(page.getByText("That isn't a Job Hunt Life backup.")).toBeVisible();
  expect((await stored(page)).jobs).toHaveLength(1);
});

test('broken saved data still opens the app', async ({ page, errors }) => {
  await page.goto('/manifest.json');
  await page.evaluate((k) => localStorage.setItem(k, '{"jobs":[null,{"company":"X"}],"profile":"oops","settings":7}'), KEY);
  await page.goto('/index.html');
  await expect(page.getByRole('heading', { name: 'Your job hunt' })).toBeVisible();
  await expect(page.getByText('X', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('every screen opens with no internet, no errors and nothing sent anywhere', async ({ page, errors, blocked }) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(0), status: 'interview', interviewDate: ymd(2), history: [], prep: [] }] }));
  for (const name of ['Resume', 'Letters', 'More', 'Jobs']) {
    await tab(page, name).click();
    await expect(page.locator('#app h1')).toBeVisible();
  }
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await expect(page.getByText('Plan your ride so you arrive 10 minutes early')).toBeVisible();
  // The More tab's video links are plain YouTube links, opened only when tapped.
  await tab(page, 'More').click();
  const hrefs = await page.locator('a[href*="youtube"]').evaluateAll((as) => as.map((a) => a.href));
  expect(hrefs.length).toBeGreaterThanOrEqual(6);
  for (const h of hrefs) expect(h).toMatch(/^https:\/\/www\.youtube\.com\/results\?search_query=/);
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});
