// "Created by Victis Systems": a plain link as the last line of the home screen (Jobs), only there. It opens
// https://victis.systems outside the app (a new tab on the web; in the APK Capacitor hands any other site to the
// phone's browser), with no query string and no referrer. victis.systems is faked here: the click is only recorded.
const { test, expect } = require('./fixtures');
const { data, start, tab } = require('./app');

const NAME = 'Created by Victis Systems';

test('Jobs ends with the Victis Systems link, which opens outside the app', async ({ page, context, blocked, errors }) => {
  const site = [];
  await context.route(/^https:\/\/victis\.systems\//, (route) => {
    site.push({ url: route.request().url(), referer: route.request().headers()['referer'] || '' });
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Victis Systems</title>' });
  });
  await start(page, data());

  const link = page.getByRole('link', { name: NAME });
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('href', 'https://victis.systems');
  await expect(link).toHaveAttribute('target', '_blank');
  const rel = ((await link.getAttribute('rel')) || '').split(/\s+/);
  expect(rel).toContain('noreferrer');
  expect(rel).toContain('noopener');
  // The last thing on the screen, in the quiet text color.
  expect(await page.evaluate(() => document.getElementById('app').lastElementChild.classList.contains('victis-footer'))).toBe(true);
  expect(await link.evaluate((a) => getComputedStyle(a).color)).toBe(await page.evaluate(() => {
    const p = document.createElement('p'); p.className = 'faint'; document.body.appendChild(p);
    const c = getComputedStyle(p).color; p.remove(); return c;
  }));

  // Not covered by the bottom tab bar once scrolled to the end.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(200);
  const box = await link.boundingBox();
  const barTop = await page.evaluate(() => document.getElementById('tabs').getBoundingClientRect().top);
  expect(box.y + box.height).toBeLessThanOrEqual(barTop);

  const before = page.url();
  const popup = page.waitForEvent('popup');
  await link.click();
  const pop = await popup;
  await pop.waitForLoadState();
  expect(page.url()).toBe(before);
  expect(site).toEqual([{ url: 'https://victis.systems/', referer: '' }]);
  await pop.close();

  for (const name of ['Resume', 'Letters', 'More']) {
    await tab(page, name).click();
    await expect(page.getByRole('link', { name: NAME })).toHaveCount(0);
  }
  await tab(page, 'Jobs').click();
  await expect(page.getByRole('link', { name: NAME })).toHaveCount(1);
  expect(blocked).toEqual([]);
  expect(errors).toEqual([]);
});

test('with no jobs yet, the first screen still ends with the link', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page, null);
  const link = page.getByRole('link', { name: NAME });
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  const box = await link.boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(320);
});
