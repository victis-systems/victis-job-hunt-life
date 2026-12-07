// The app's font is Inter, shipped inside the app in fonts/ (Derek, 2026-12-07: "Inter in all apps"), so the phone's
// own font (Google's Roboto on Android) isn't used and no font is fetched from outside.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./fixtures');
const { data, start, tab } = require('./app');

const WEIGHTS = { 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold' };

test('text is drawn in the bundled Inter, loaded from the app itself', async ({ page, blocked, errors, baseURL }) => {
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await start(page, data());
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^"?Inter"?,/);
  for (const w of Object.keys(WEIGHTS)) {
    await page.evaluate((w) => document.fonts.load(`${w} 16px Inter`), w);
    expect(await page.evaluate((w) => document.fonts.check(`${w} 16px Inter`), w)).toBe(true);
  }
  // The Report a bug screen uses it too.
  await tab(page, 'More').click();
  await page.getByRole('button', { name: 'Report a bug' }).click();
  expect(await page.locator('.vrb').evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Inter"?,/);

  const origin = new URL(baseURL).origin;
  const fonts = requests.filter((u) => /\.woff2(\?|$)/.test(u));
  expect(fonts.length).toBeGreaterThan(0);
  for (const u of fonts) expect(u.startsWith(origin + '/fonts/Inter-')).toBe(true);
  expect(requests.filter((u) => !u.startsWith(origin) && !/^(data|blob):/.test(u))).toEqual([]);
  expect(blocked).toEqual([]);
  expect(errors).toEqual([]);
});

test('every weight the page names is bundled, with the licence, and every build carries fonts/', async () => {
  const root = path.resolve(__dirname, '..');
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  expect(page).not.toMatch(/fonts\.googleapis|fonts\.gstatic|@font-face[^}]*url\(\s*['"]?https?:/);
  for (const [w, n] of Object.entries(WEIGHTS)) {
    expect(page).toContain(`font-weight: ${w}; font-display: swap; src: url(fonts/Inter-${n}.woff2)`);
    expect(fs.existsSync(path.join(root, 'fonts', `Inter-${n}.woff2`))).toBe(true);
    expect(fs.readFileSync(path.join(root, 'sw.js'), 'utf8')).toContain(`"fonts/Inter-${n}.woff2"`);
  }
  expect(fs.existsSync(path.join(root, 'fonts', 'LICENSE-Inter.txt'))).toBe(true);
  expect(fs.readFileSync(path.join(root, 'android-app/scripts/copy-web.mjs'), 'utf8')).toMatch(/optional = \["fonts"\]/);
});
