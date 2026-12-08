// The undo copy after "Delete everything", deleting one part at a time, and no Delete everything inside Victis Dev.
const { test, expect, settle, seedStorage, openApp } = require('./fixtures');
const { ymd, data, start, stored, tab, KEY } = require('./app');

const UNDO = KEY + '.undo';
const BRAIN = 'https://systems-api.victis.systems/api';

function full() {
  return data({
    jobs: [
      { id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-3), status: 'heard', followUp: ymd(2), history: [{ date: ymd(-3), text: 'Applied' }], prep: [true], notes: 'Ask for Dana' },
      { id: 'j2', company: 'Bolt', role: 'Driver', applied: ymd(-1), status: 'applied', followUp: '', history: [], prep: [] },
    ],
    letters: [{ id: 'l1', jobId: 'j1', company: 'Acme', role: 'Picker', to: 'Dana', date: 'December 1, 2026', body: 'Dear Dana,', updated: 5 }],
    settings: { template: 'compact', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true },
  });
}
async function undoCopies(page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), UNDO);
}

test('delete everything keeps an undo copy, and the toast Undo brings every job, the resume and every letter back', async ({ page, errors, blocked }) => {
  const before = full();
  await start(page, before);
  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Delete everything in the app' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('A copy is kept on this phone for 30 days');
  await expect(dialog).not.toContainText("can't be undone");
  await dialog.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('button', { name: '+ Add a job I applied for' })).toBeVisible();
  await settle(page);
  const wiped = await stored(page);
  expect(wiped.jobs).toHaveLength(0);
  expect(wiped.letters).toHaveLength(0);
  expect(wiped.profile.name).toBe('');
  expect(wiped.settings.aiKey).toBe('vk_testkey123456');

  const copies = await undoCopies(page);
  expect(copies).toHaveLength(1);
  expect(copies[0].label).toBe('Delete everything');
  expect(Number.isNaN(Date.parse(copies[0].at))).toBe(false);
  expect(copies[0].data.jobs).toEqual(before.jobs);
  expect(copies[0].data.profile).toEqual(before.profile);
  expect(JSON.stringify(copies)).not.toContain('vk_testkey123456');

  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Acme')).toBeVisible();
  await settle(page);
  const after = await stored(page);
  expect(after.jobs).toEqual(before.jobs);
  expect(after.letters).toEqual(before.letters);
  expect(after.profile).toEqual(before.profile);
  expect(after.settings.template).toBe('compact');
  expect(after.settings.aiKey).toBe('vk_testkey123456');
  expect(await undoCopies(page)).toBeNull();
  expect(errors).toEqual([]);
  // With an AI key the app reads its Help teach the Victis AI choice from the brain at start (blocked here); nothing else.
  expect(blocked.filter((u) => u !== 'https://systems-api.victis.systems/api/teach')).toEqual([]);
});

test('More shows what was deleted after a restart, brings it back, and Clear the undo copy deletes it', async ({ page, errors }) => {
  const before = full();
  await start(page, before);
  await page.evaluate(() => window.JobHuntUndo.wipe());
  await settle(page);
  await openApp(page);
  await tab(page, 'More').click();
  const card = page.locator('#undo-card');
  await expect(page.getByRole('heading', { name: 'Bring back what was deleted' })).toBeVisible();
  await expect(card).toContainText('Delete everything (2 jobs, 1 letter)');
  await card.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.getByText('Bolt')).toBeVisible();
  await settle(page);
  expect((await stored(page)).profile).toEqual(before.profile);

  // Bringing a copy back over what's there keeps that as a copy too, after asking.
  await page.evaluate(() => window.JobHuntUndo.wipe());
  await page.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.jobs.push({ id: 'n1', company: 'Newco', role: 'Clerk', applied: '2026-12-01', status: 'applied', history: [], prep: [] });
    localStorage.setItem(k, JSON.stringify(d));
  }, KEY);
  await openApp(page);
  await tab(page, 'More').click();
  await card.getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.getByRole('dialog')).toContainText('It replaces what');
  await page.getByRole('dialog').getByRole('button', { name: 'Bring it back' }).click();
  await expect(page.getByText('Acme')).toBeVisible();
  await settle(page);
  const copies = await undoCopies(page);
  expect(copies).toHaveLength(1);
  expect(copies[0].data.jobs.map((j) => j.company)).toEqual(['Newco']);

  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Clear the undo copy' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear' }).click();
  await settle(page);
  expect(await undoCopies(page)).toBeNull();
  await expect(page.getByRole('heading', { name: 'Bring back what was deleted' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('undo copies leave out the AI key, keep at most 3, and are gone after 30 days', async ({ page }) => {
  await start(page, full());
  const r = await page.evaluate(() => {
    for (let i = 0; i < 4; i++) window.JobHuntUndo.snapshot('copy ' + i);
    return window.JobHuntUndo.undoList().map((s) => ({ label: s.label, key: s.data.settings.aiKey, balance: s.data.settings.balance }));
  });
  expect(r).toHaveLength(3);
  expect(r[0].label).toBe('copy 3');
  for (const s of r) { expect(s.key).toBeNull(); expect(s.balance).toBeNull(); }
  expect(JSON.stringify(await undoCopies(page))).not.toContain('vk_');

  // A copy brought back keeps this phone's key, not a blank one.
  await page.evaluate(() => window.JobHuntUndo.wipe());
  expect(await page.evaluate(() => window.JobHuntUndo.undo(0))).toBe(true);
  expect((await stored(page)).settings.aiKey).toBe('vk_testkey123456');

  // 31 days old: gone, and the stored list is trimmed.
  const old = new Date(Date.now() - 31 * 86400000).toISOString();
  const fresh = new Date(Date.now() - 29 * 86400000).toISOString();
  await seedStorage(page, { [KEY]: full(), [UNDO]: [{ at: old, label: 'old', data: full() }, { at: fresh, label: 'recent', data: full() }] });
  await openApp(page);
  await tab(page, 'More').click();
  await expect(page.locator('#undo-card')).toContainText('recent');
  await expect(page.locator('#undo-card')).not.toContainText('old (');
  expect((await undoCopies(page)).map((s) => s.label)).toEqual(['recent']);
});

test('with no room for the undo copy, nothing is deleted without asking', async ({ page }) => {
  await start(page, full());
  await page.evaluate((u) => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === u) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
  }, UNDO);
  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Delete everything in the app' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.getByRole('dialog')).toContainText('too full to keep a copy');
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await settle(page);
  expect((await stored(page)).jobs).toHaveLength(2);
});

test('inside a Victis Dev tab there is no Delete everything, and the wipe does nothing', async ({ page, errors }) => {
  await page.addInitScript(() => { window.__victisDevTab = true; });
  await seedStorage(page, { [KEY]: full(), [UNDO]: [{ at: new Date().toISOString(), label: 'Delete everything', data: data0() }] });
  await openApp(page);
  await tab(page, 'More').click();
  await expect(page.getByRole('button', { name: 'Save a backup' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete everything in the app' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear the undo copy' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Bring it back' })).toBeVisible();
  expect(await page.evaluate(() => window.JobHuntUndo.isDevTab())).toBe(true);
  expect(await page.evaluate(() => window.JobHuntUndo.wipe(true))).toBe(false);
  // Even a stray click on a drawn button does nothing.
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'wipe'; b.id = 'stray'; document.body.appendChild(b); b.click(); });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await settle(page);
  expect((await stored(page)).jobs).toHaveLength(2);
  expect(errors).toEqual([]);

  function data0() { return { v: 1, jobs: [], letters: [], profile: {}, settings: {} }; }
});

test('deleting one job, one letter, one resume part or the AI key leaves everything else', async ({ page, errors }) => {
  await page.route(`${BRAIN}/**`, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const before = full();
  await start(page, before);
  await page.evaluate(() => window.JobHuntUndo.snapshot('Delete everything'));
  const copyBefore = await undoCopies(page);

  // One job.
  await page.getByRole('button', { name: /Bolt/ }).first().click();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await settle(page);
  let now = await stored(page);
  expect(now.jobs.map((j) => j.id)).toEqual(['j1']);
  expect(now.jobs[0]).toEqual(before.jobs[0]);
  expect(now.letters).toEqual(before.letters);
  expect(now.profile).toEqual(before.profile);

  // One letter.
  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await page.getByRole('button', { name: 'Delete this letter' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await settle(page);
  now = await stored(page);
  expect(now.letters).toHaveLength(0);
  expect(now.jobs[0]).toEqual(before.jobs[0]);
  expect(now.profile).toEqual(before.profile);

  // One school on the resume.
  await tab(page, 'Resume').click();
  await page.locator('[data-act="edit-section"][data-v="education"]').click();
  await page.locator('[data-act="remove-item"][data-list="education"]').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await settle(page);
  now = await stored(page);
  expect(now.profile.education).toHaveLength(0);
  expect(now.profile.jobs).toEqual(before.profile.jobs);
  expect(now.profile.skills).toEqual(before.profile.skills);
  expect(now.jobs[0]).toEqual(before.jobs[0]);

  // The AI key.
  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Remove my AI key from this phone and the server' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await settle(page);
  now = await stored(page);
  expect(now.settings.aiKey).toBeNull();
  expect(now.settings.template).toBe('compact');
  expect(now.jobs[0]).toEqual(before.jobs[0]);
  expect(now.profile.jobs).toEqual(before.profile.jobs);

  // None of it touched the undo copy.
  expect(await undoCopies(page)).toEqual(copyBefore);
  expect(errors).toEqual([]);
});

test('a backup never carries the undo copy, and restoring one keeps what was there as a copy and keeps the AI key', async ({ page, errors }, testInfo) => {
  await start(page, full());
  await page.evaluate(() => window.JobHuntUndo.snapshot('Delete everything'));
  await tab(page, 'More').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  const file = testInfo.outputPath('backup.json');
  await download.saveAs(file);
  const text = require('fs').readFileSync(file, 'utf8');
  expect(text).not.toContain('.undo');
  expect(text).not.toContain('Delete everything');
  expect(JSON.parse(text).undo).toBeUndefined();

  // A backup with no AI key, restored over a phone that has one.
  const other = testInfo.outputPath('other.json');
  require('fs').writeFileSync(other, JSON.stringify(Object.assign(data({ jobs: [{ id: 'x1', company: 'Zeta', role: 'Cook', applied: ymd(0), status: 'applied', history: [], prep: [] }] }), { app: 'job-hunt-life' })));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup' }).click()]);
  await chooser.setFiles(other);
  await expect(page.getByRole('dialog')).toContainText('kept on this phone for 30 days');
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText('Zeta')).toBeVisible();
  await settle(page);
  const now = await stored(page);
  expect(now.jobs.map((j) => j.company)).toEqual(['Zeta']);
  expect(now.settings.aiKey).toBe('vk_testkey123456');
  const copies = await undoCopies(page);
  expect(copies[0].label).toBe('What was here before a backup was restored');
  expect(copies[0].data.jobs.map((j) => j.company)).toEqual(['Acme', 'Bolt']);
  expect(errors).toEqual([]);
});
