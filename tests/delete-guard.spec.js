// Delete protection (victis-delete-guard.js, the shared _kits/delete-guard kit): the optional delete PIN asked before
// anything is deleted, and Recently deleted, which keeps what's deleted for 30 days on this phone (this device, on the
// website). Derek, 2026-12-08: "Add it to all apps". Made-up people and jobs only.
const fs = require('fs');
const { test, expect, settle, seedStorage, openApp } = require('./fixtures');
const { ymd, data, start, stored, tab, KEY } = require('./app');

const PIN_KEY = 'victis-delete-guard.victis-job-hunt-life.pin';
const TRASH = 'victis-delete-guard.victis-job-hunt-life.trash';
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

const appSheet = (page) => page.locator('.sheet');
const pinSheet = (page) => page.locator('.vdg-back[data-vdg="pin"]');
const trashRaw = (page) => page.evaluate((k) => localStorage.getItem(k), TRASH);
const trashItems = async (page) => JSON.parse((await trashRaw(page)) || '[]');

async function setPin(page, pin) {
  await tab(page, 'More').click();
  await page.locator('[data-act="guard-settings"]').click();
  const s = page.locator('.vdg-back[data-vdg="settings"]');
  await s.getByRole('button', { name: 'Set a PIN' }).click();
  const set = page.locator('.vdg-back[data-vdg="set-pin"]');
  await set.locator('input').nth(0).fill(pin);
  await set.locator('input').nth(1).fill(pin);
  await set.getByRole('button', { name: 'Save the PIN' }).click();
  await expect(set).toHaveCount(0);
  await s.getByRole('button', { name: 'Close' }).click();
}
async function typePin(page, pin, button = 'Delete') {
  await pinSheet(page).locator('input').fill(pin);
  await pinSheet(page).getByRole('button', { name: button }).click();
}
async function openTrash(page) {
  await tab(page, 'More').click();
  await page.locator('[data-act="guard-trash"]').click();
  return page.locator('.vdg-back[data-vdg="trash"]');
}
async function bringBack(page, label) {
  const trash = await openTrash(page);
  await trash.getByRole('button', { name: new RegExp('^Bring back ' + label) }).click();
  await expect(trash).toContainText('Brought back: ');
  await trash.getByRole('button', { name: 'Close' }).click();
  await expect(trash).toHaveCount(0);
}

test('More has Delete protection; a wrong PIN deletes nothing, the right one deletes a job, and Recently deleted brings it back', async ({ page, errors, blocked }) => {
  const before = full();
  await start(page, before);
  await tab(page, 'More').click();
  // The website (and these tests) say "this device"; the Android app says "this phone".
  await expect(page.locator('#guard-card')).toContainText('An optional PIN before anything is deleted, and Recently deleted keeps what you delete for 30 days, on this device only.');
  await expect(page.locator('#guard-card')).toContainText('Delete PIN is off. Nothing in Recently deleted.');
  await expect(page.getByText('Delete protection: an optional PIN before anything is deleted, and Recently deleted keeps what you delete for 30 days, on this device only.')).toBeVisible();
  await setPin(page, '2580');
  await expect(page.locator('#guard-card')).toContainText('Delete PIN is on.');
  expect(await page.evaluate((k) => localStorage.getItem(k), PIN_KEY)).not.toContain('2580');

  await tab(page, 'Jobs').click();
  await page.getByRole('button', { name: /Bolt/ }).first().click();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete' }).click();
  await expect(pinSheet(page)).toContainText('To delete this job (Bolt, Driver), enter the delete PIN.');
  await typePin(page, '0000');
  await expect(pinSheet(page)).toContainText("That PIN isn't right.");
  await pinSheet(page).getByRole('button', { name: 'Cancel' }).click();
  await settle(page);
  expect((await stored(page)).jobs.map((j) => j.id)).toEqual(['j1', 'j2']);
  expect(await trashRaw(page)).toBeNull();

  await page.getByRole('button', { name: 'Delete this job' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete' }).click();
  await typePin(page, '2580');
  await expect(page.getByRole('heading', { name: 'Your job hunt' })).toBeVisible();
  expect((await stored(page)).jobs.map((j) => j.id)).toEqual(['j1']);
  const trash = await openTrash(page);
  await expect(trash).toContainText('Job: Bolt, Driver (applied ');
  await trash.getByRole('button', { name: 'Close' }).click();
  await bringBack(page, 'Job: Bolt');
  const now = await stored(page);
  expect(now.jobs.find((j) => j.id === 'j2')).toEqual(before.jobs[1]);
  expect(await trashItems(page)).toEqual([]);
  expect(errors).toEqual([]);
  // With an AI key the app reads its Help teach the Victis AI choice from the brain at start (blocked here); nothing else.
  expect(blocked.filter((u) => u !== 'https://systems-api.victis.systems/api/teach')).toEqual([]);
});

test('a letter, a resume part and a skill each go to Recently deleted and come back where they were', async ({ page, errors }) => {
  const before = full();
  before.profile.education.push({ school: 'City College', what: 'Forklift class', year: '2024' });
  await start(page, before);

  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await page.getByRole('button', { name: 'Delete this letter' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete' }).click();
  await settle(page);
  expect((await stored(page)).letters).toHaveLength(0);

  await tab(page, 'Resume').click();
  await page.locator('[data-act="edit-section"][data-v="education"]').click();
  await page.locator('[data-act="remove-item"][data-list="education"]').first().click();
  await appSheet(page).getByRole('button', { name: 'Remove' }).click();
  await settle(page);
  expect((await stored(page)).profile.education.map((e) => e.school)).toEqual(['City College']);

  await tab(page, 'Resume').click();
  await page.locator('[data-act="edit-section"][data-v="skills"]').click();
  await page.getByRole('button', { name: 'Remove Customer service' }).click();
  await settle(page);
  expect((await stored(page)).profile.skills).toEqual(['Cash handling']);

  const labels = (await trashItems(page)).map((x) => x.label).sort();
  expect(labels).toEqual(['Cover letter: Acme, Picker', 'Resume, school: High school diploma, Roosevelt High', 'Skill: Customer service']);

  await bringBack(page, 'Cover letter: Acme');
  await bringBack(page, 'Resume, school');
  await bringBack(page, 'Skill: Customer service');
  const now = await stored(page);
  expect(now.letters).toEqual(before.letters);
  expect(now.profile.education).toEqual(before.profile.education);
  expect(now.profile.skills.sort()).toEqual(before.profile.skills.slice().sort());
  expect(await trashItems(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('Delete everything asks the PIN after its own question, never keeps the AI key, and Recently deleted brings it all back', async ({ page, errors }) => {
  const before = full();
  await start(page, before);
  await setPin(page, '8642');
  await page.getByRole('button', { name: 'Delete everything in the app' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete everything' }).click();
  await expect(pinSheet(page)).toContainText('To delete everything in Job Hunt Life');
  await pinSheet(page).getByRole('button', { name: 'Cancel' }).click();
  await settle(page);
  expect((await stored(page)).jobs).toHaveLength(2);
  expect(await trashRaw(page)).toBeNull();

  await page.getByRole('button', { name: 'Delete everything in the app' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete everything' }).click();
  await typePin(page, '8642');
  await settle(page);
  let now = await stored(page);
  expect(now.jobs).toHaveLength(0);
  expect(now.settings.aiKey).toBe('vk_testkey123456');
  const raw = await trashRaw(page);
  expect(raw).not.toContain('vk_testkey123456');
  // The undo copy is still taken, exactly as before.
  expect((await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), UNDO))[0].label).toBe('Delete everything');

  await bringBack(page, 'Everything in the app');
  now = await stored(page);
  expect(now.jobs).toEqual(before.jobs);
  expect(now.letters).toEqual(before.letters);
  expect(now.profile).toEqual(before.profile);
  expect(now.settings.aiKey).toBe('vk_testkey123456');
  expect(now.settings.template).toBe('compact');
  expect(errors).toEqual([]);
});

test("Delete everything's toast Undo still works and leaves no stray copy in Recently deleted", async ({ page }) => {
  await start(page, full());
  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Delete everything in the app' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete everything' }).click();
  await expect(page.locator('#toast')).toContainText('Deleted');
  expect(await trashItems(page)).toHaveLength(1);
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await settle(page);
  expect((await stored(page)).jobs).toHaveLength(2);
  expect(await trashRaw(page)).toBeNull();
});

test('restoring a backup over the app asks the PIN, and what was here comes back from Recently deleted', async ({ page, errors }, testInfo) => {
  await start(page, full());
  const file = testInfo.outputPath('backup.json');
  fs.writeFileSync(file, JSON.stringify(data({ app: 'job-hunt-life', jobs: [{ id: 'z1', company: 'Zed Corp', role: 'Cook', applied: ymd(0), status: 'applied', history: [], prep: [] }] })));
  await setPin(page, '1357');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup' }).click()]);
  await chooser.setFiles(file);
  await appSheet(page).getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(pinSheet(page)).toContainText("what's in the app now (the backup replaces it)");
  await typePin(page, '1357', 'Restore');
  await expect(page.locator('#toast')).toHaveText('Restored');
  expect((await stored(page)).jobs.map((j) => j.id)).toEqual(['z1']);
  await bringBack(page, 'What was here before a backup was restored');
  const now = await stored(page);
  expect(now.jobs.map((j) => j.id).sort()).toEqual(['j1', 'j2', 'z1']);
  expect(now.letters.map((l) => l.id)).toEqual(['l1']);
  expect(errors).toEqual([]);
});

test('bringing back an undo copy over what is here asks the PIN and keeps what was here', async ({ page }) => {
  const old = data({ jobs: [{ id: 'o1', company: 'Old Co', role: 'Clerk', applied: ymd(-40), status: 'applied', history: [], prep: [] }] });
  await seedStorage(page, { [KEY]: full(), [UNDO]: [{ at: new Date().toISOString(), label: 'Delete everything', data: old }] });
  await openApp(page);
  await setPin(page, '4444');
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await appSheet(page).getByRole('button', { name: 'Bring it back' }).click();
  await expect(pinSheet(page)).toContainText("what's in the app now (the copy replaces it)");
  await typePin(page, '4444', 'Bring it back');
  await settle(page);
  expect((await stored(page)).jobs.map((j) => j.id)).toEqual(['o1']);
  expect((await trashItems(page)).map((x) => x.label)).toEqual(['What was here before a copy was brought back']);
});

test('removing the AI key and clearing the undo copy ask the PIN only, and keep nothing', async ({ page }) => {
  await page.route(`${BRAIN}/**`, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await seedStorage(page, { [KEY]: full(), [UNDO]: [{ at: new Date().toISOString(), label: 'Delete everything', data: data() }] });
  await openApp(page);
  await setPin(page, '9753');
  await page.getByRole('button', { name: 'Remove my AI key from this phone and the server' }).click();
  await appSheet(page).getByRole('button', { name: 'Remove' }).click();
  await expect(pinSheet(page)).toContainText('To delete your AI key');
  await typePin(page, '1111', 'Remove');
  await pinSheet(page).getByRole('button', { name: 'Cancel' }).click();
  await settle(page);
  expect((await stored(page)).settings.aiKey).toBe('vk_testkey123456');
  await page.getByRole('button', { name: 'Remove my AI key from this phone and the server' }).click();
  await appSheet(page).getByRole('button', { name: 'Remove' }).click();
  await typePin(page, '9753', 'Remove');
  await settle(page);
  expect((await stored(page)).settings.aiKey).toBeNull();

  await page.getByRole('button', { name: 'Clear the undo copy' }).click();
  await appSheet(page).getByRole('button', { name: 'Clear' }).click();
  await expect(pinSheet(page)).toContainText('To delete the undo copy');
  await typePin(page, '9753', 'Clear');
  await expect(page.locator('#undo-card')).toHaveCount(0);
  expect(await trashRaw(page)).toBeNull();
});

test('when Recently deleted can\'t keep a copy (storage full), nothing is deleted', async ({ page }) => {
  await start(page, full());
  await page.getByRole('button', { name: /Bolt/ }).first().click();
  await page.evaluate(() => {
    let i = 0, size = 1 << 20;
    while (size >= 256) { try { localStorage.setItem('junk' + i++, 'x'.repeat(size)); } catch (e) { size >>= 1; } }
  });
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#toast')).toContainText('nothing was deleted');
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('junk')).forEach((k) => localStorage.removeItem(k)));
  expect((await stored(page)).jobs.map((j) => j.id)).toEqual(['j1', 'j2']);
});

test("a restore that can't be saved keeps what's here and leaves no copy behind in Recently deleted", async ({ page }, testInfo) => {
  await start(page, full());
  const file = testInfo.outputPath('backup.json');
  fs.writeFileSync(file, JSON.stringify(data({ app: 'job-hunt-life', jobs: [{ id: 'z1', company: 'Zed Corp', role: 'Cook', applied: ymd(0), status: 'applied', history: [], prep: [] }] })));
  await tab(page, 'More').click();
  await page.evaluate((k) => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, v) { if (key === k) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, key, v); };
  }, KEY);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup' }).click()]);
  await chooser.setFiles(file);
  await appSheet(page).getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.locator('#toast')).toHaveText("Couldn't save. Your phone may be out of space.");
  expect((await stored(page)).jobs.map((j) => j.id)).toEqual(['j1', 'j2']);
  expect(await trashItems(page)).toEqual([]);
});

test('Back closes the PIN sheet first, and inside Victis Dev the card stays but Delete everything does not', async ({ page }) => {
  await start(page, full());
  await setPin(page, '2468');
  await tab(page, 'Jobs').click();
  await page.getByRole('button', { name: /Bolt/ }).first().click();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await appSheet(page).getByRole('button', { name: 'Delete' }).click();
  await expect(pinSheet(page)).toBeVisible();
  expect(await page.evaluate(() => window.__jobHuntBack())).toBe(true);
  await expect(pinSheet(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Bolt' })).toBeVisible();
  expect((await stored(page)).jobs).toHaveLength(2);

  await page.evaluate(() => { window.__victisDevTab = true; });
  await tab(page, 'More').click();
  await expect(page.locator('#guard-card')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Delete everything in the app' })).toHaveCount(0);
});

test('the kit file is an unchanged copy, loaded from its own file, and the website keeps it offline', async () => {
  const path = require('path');
  const root = path.resolve(__dirname, '..');
  const kit = path.resolve(root, '../_kits/delete-guard/web/victis-delete-guard.js');
  if (fs.existsSync(kit)) expect(fs.readFileSync(path.join(root, 'victis-delete-guard.js'), 'utf8').replace(/\r\n/g, '\n')).toBe(fs.readFileSync(kit, 'utf8').replace(/\r\n/g, '\n'));
  expect(fs.readFileSync(path.join(root, 'index.html'), 'utf8')).toContain('<script src="victis-delete-guard.js"></script>');
  expect(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')).toContain('"victis-delete-guard.js"');
});
