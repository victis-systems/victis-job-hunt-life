// Report a bug (in More): the shared Victis kit, victis-report-bug.js. The bug intake is faked here; nothing in these
// tests ever reaches the real https://bugs.victis.systems (its limits are shared by every app).
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./fixtures');
const { data, start, tab } = require('./app');

const INTAKE = 'https://bugs.victis.systems/report';

test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Mobile Safari/537.36' });

test('the kit file is the unchanged master copy, and the version sent matches the Android build', async () => {
  const root = path.resolve(__dirname, '..');
  const kit = path.resolve(root, '../_kits/report-bug/web/victis-report-bug.js');
  if (fs.existsSync(kit)) expect(fs.readFileSync(path.join(root, 'victis-report-bug.js'), 'utf8').replace(/\r\n/g, '\n')).toBe(fs.readFileSync(kit, 'utf8').replace(/\r\n/g, '\n'));
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const gradle = fs.readFileSync(path.join(root, 'android-app/android/app/build.gradle'), 'utf8');
  const appVersion = /var APP_VERSION = "([^"]+)"/.exec(page)[1];
  expect(appVersion).toBe(/versionName "([^"]+)"/.exec(gradle)[1]);
  expect(page).toContain('<script src="victis-report-bug.js"></script>');
  expect(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')).toContain('"victis-report-bug.js"');
});

test('Report a bug in More sends online, waits offline, and sends by itself when back online', async ({ page, context, errors, blocked }) => {
  const posts = [];
  let intakeUp = true;
  await page.route('https://bugs.victis.systems/**', (route) => {
    if (!intakeUp) return route.abort('internetdisconnected');
    posts.push({ url: route.request().url(), method: route.request().method(), body: JSON.parse(route.request().postData()) });
    return route.fulfill({ status: 202, contentType: 'application/json', body: '{"ok":true}', headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await start(page, data());
  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Report a bug' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report a bug' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Job Hunt Life');
  await expect(dialog.getByRole('button', { name: 'Send' })).toBeDisabled();

  // Online: one report, only what the screen shows.
  await dialog.getByLabel('What happened, and what did you expect?').fill('Tapped Save a backup and nothing happened at all.');
  await expect(dialog.locator('.vrb-what')).toContainText('Version: 1.0.1');
  await expect(dialog.locator('.vrb-what')).toContainText('Android 16');
  await dialog.getByRole('button', { name: 'Send' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Thanks, it is sent.');
  expect(posts).toHaveLength(1);
  expect(posts[0].url).toBe(INTAKE);
  expect(posts[0].method).toBe('POST');
  expect(posts[0].body).toEqual({ app: 'victis-job-hunt-life', version: '1.0.1', android: '16', description: 'Tapped Save a backup and nothing happened at all.' });
  expect(await page.evaluate(() => VictisReportBug.pendingCount())).toBe(0);
  // Back (the Android back button calls the page's own back) closes the screen and stays in More.
  expect(await page.evaluate(() => window.__jobHuntBack())).toBe(true);
  await expect(page.locator('.vrb-back')).toHaveCount(0);
  await expect(page.locator('#app h1')).toHaveText('More');

  // Offline: it waits on the phone.
  intakeUp = false;
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Report a bug' }).click();
  await dialog.getByLabel('What happened, and what did you expect?').fill('The cover letter PDF is missing my phone number.');
  await dialog.getByRole('button', { name: 'Send' }).click();
  await expect(dialog.getByRole('status')).toContainText("You're offline, so it's saved on this device.");
  expect(await page.evaluate(() => VictisReportBug.pendingCount())).toBe(1);
  expect(posts).toHaveLength(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.vrb-back')).toHaveCount(0);

  // Back online: it sends by itself.
  intakeUp = true;
  await context.setOffline(false);
  await expect.poll(() => page.evaluate(() => VictisReportBug.pendingCount()), { timeout: 15_000 }).toBe(0);
  expect(posts).toHaveLength(2);
  expect(posts[1].body.description).toBe('The cover letter PDF is missing my phone number.');
  expect(posts[1].body.app).toBe('victis-job-hunt-life');

  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});
