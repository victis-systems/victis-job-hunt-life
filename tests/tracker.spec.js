// The job tracker: add a job, move it through the statuses, follow-ups, and that it all stays after a restart.
const { test, expect, settle } = require('./fixtures');
const { ymd, data, start, stored } = require('./app');

test('a new person can add a job and it stays after a restart', async ({ page, errors, blocked }) => {
  await start(page, null);
  await expect(page.getByRole('heading', { name: 'Your job hunt' })).toBeVisible();
  await page.getByRole('button', { name: '+ Add a job I applied for' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Add the company and the job title.')).toBeVisible();
  await page.getByLabel('Company').fill('Fresh Market');
  await page.getByLabel('Job title').fill('Stocker');
  await page.getByLabel('Phone').fill('(555) 222-3333');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Fresh Market' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:5552223333');
  await settle(page);

  await page.reload();
  await expect(page.getByText('Fresh Market')).toBeVisible();
  const d = await stored(page);
  expect(d.jobs).toHaveLength(1);
  expect(d.jobs[0]).toMatchObject({ company: 'Fresh Market', role: 'Stocker', status: 'applied', applied: ymd(0), followUp: ymd(7) });
  expect(d.jobs[0].history[0].text).toBe('Applied');
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('a status change is kept with its date, and an interview shows the get-ready list', async ({ page, errors }) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-10), status: 'applied', followUp: ymd(-1), history: [], prep: [] }] }));
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await page.getByRole('button', { name: 'Interview', exact: true }).click();
  await expect(page.getByText('Bring two copies of your resume')).toBeVisible();
  await page.getByLabel('Bring two copies of your resume').check();
  await settle(page);
  const d = await stored(page);
  expect(d.jobs[0].status).toBe('interview');
  expect(d.jobs[0].history.at(-1)).toEqual({ date: ymd(0), text: 'Interview' });
  expect(d.jobs[0].prep[2]).toBe(true);
  expect(errors).toEqual([]);
});

test('a follow-up that is due shows at the top, and "I followed up" sets the next one a week out', async ({ page }) => {
  await start(page, data({ jobs: [
    { id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-8), status: 'applied', followUp: ymd(-1), history: [], prep: [] },
    { id: 'j2', company: 'Later Co', role: 'Clerk', applied: ymd(-1), status: 'applied', followUp: ymd(6), history: [], prep: [] },
  ] }));
  await expect(page.getByRole('heading', { name: 'Follow up today' })).toBeVisible();
  await expect(page.locator('.job.due')).toHaveCount(1);
  await expect(page.locator('.job.due')).toContainText('Acme');
  await page.locator('.job.due').click();
  await page.getByRole('button', { name: 'I followed up' }).click();
  await settle(page);
  const d = await stored(page);
  expect(d.jobs[0].followUp).toBe(ymd(7));
  expect(d.jobs[0].history.at(-1).text).toBe('Followed up');
});

test('an offer or a no stops the follow-up reminder, and the filter shows each status', async ({ page }) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-8), status: 'applied', followUp: ymd(0), history: [], prep: [] }] }));
  await page.locator('.job.due').click();
  await page.getByRole('button', { name: 'Offer', exact: true }).click();
  await expect(page.getByText('You got an offer. Well done!')).toBeVisible();
  await page.getByRole('button', { name: /Jobs/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Follow up today' })).toHaveCount(0);
  await page.getByRole('button', { name: 'No 0' }).click();
  await expect(page.getByText('Nothing here yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Offer 1' }).click();
  await expect(page.locator('.job')).toHaveCount(1);
});

test('deleting a job asks first', async ({ page }) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-8), status: 'applied', followUp: '', history: [], prep: [] }] }));
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Acme' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Your job hunt' })).toBeVisible();
  expect((await stored(page)).jobs).toHaveLength(0);
});

test("Android's Back closes a sheet, then goes back a screen, then lets the app go to the background", async ({ page }) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(-8), status: 'applied', followUp: '', history: [], prep: [] }] }));
  expect(await page.evaluate(() => window.__jobHuntBack())).toBe(false);
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => window.__jobHuntBack())).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => window.__jobHuntBack())).toBe(true);
  await expect(page.getByRole('heading', { name: 'Your job hunt' })).toBeVisible();
  expect(await page.evaluate(() => window.__jobHuntBack())).toBe(false);
});
