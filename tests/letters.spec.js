// Cover letters: start one from a tracked job, the resume details fill in, edit it, save it.
const fs = require('fs');
const { test, expect, settle } = require('./fixtures');
const { ymd, data, start, stored, tab } = require('./app');

test('a letter for a tracked job fills in from the resume and saves as a PDF', async ({ page, errors, blocked }, testInfo) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Fresh Market', role: 'Stocker', applied: ymd(-2), status: 'applied', followUp: '', history: [], prep: [] }] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Write a cover letter' }).click();
  await page.getByRole('button', { name: /^Standard/ }).click();
  const body = page.getByLabel('Your letter');
  await expect(body).toHaveValue(/apply for the Stocker job at Fresh Market/);
  await expect(body).toHaveValue(/In my current job as a cashier at Corner Store/);
  await expect(body).toHaveValue(/customer service and cash handling/);
  await expect(body).toHaveValue(/Sincerely,\nMaria Lopez$/);
  await body.fill('Dear Hiring Manager,\n\nI want this job.\n\nSincerely,\nMaria Lopez');
  await settle(page);

  await page.getByRole('button', { name: 'See it and save' }).click();
  await expect(page.locator('.paper')).toContainText('I want this job.');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]);
  expect(download.suggestedFilename()).toBe('Maria-Lopez-Cover-Letter-Fresh-Market.pdf');
  const file = testInfo.outputPath('letter.pdf');
  await download.saveAs(file);
  const pdf = fs.readFileSync(file, 'latin1');
  expect(pdf).toContain('(I want this job.)');

  const d = await stored(page);
  expect(d.letters).toHaveLength(1);
  expect(d.letters[0]).toMatchObject({ jobId: 'j1', company: 'Fresh Market', role: 'Stocker' });

  // The job now opens its letter.
  await tab(page, 'Jobs').click();
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Open my cover letter' }).click();
  await expect(page.getByLabel('Your letter')).toHaveValue(/I want this job/);
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('a first-job letter can be made for a company that is not tracked', async ({ page }) => {
  await start(page, data({ profile: { name: '', phone: '', email: '', city: '', headline: '', summary: '', jobs: [], skills: [], certs: [], education: [], volunteer: [], languages: '', references: '' } }));
  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: '+ New cover letter' }).click();
  await page.getByLabel(/Company/).fill('Burger Barn');
  await page.getByLabel('Job title').fill('Crew member');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /^First job/ }).click();
  const body = page.getByLabel('Your letter');
  await expect(body).toHaveValue(/Crew member job at Burger Barn/);
  await expect(body).toHaveValue(/working with people and getting the job done/);
  await expect(body).not.toHaveValue(/\{/);
});
