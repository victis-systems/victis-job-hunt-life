// The resume maker: fill the forms once, see it, save a real PDF and a real Word file. No internet needed.
const fs = require('fs');
const JSZip = require('jszip');
const { test, expect, settle } = require('./fixtures');
const { data, start, stored, tab } = require('./app');

async function save(page, testInfo, label) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: label }).click()]);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  return { name: download.suggestedFilename(), bytes: fs.readFileSync(file) };
}

test('filling the forms from empty builds a resume with every part', async ({ page, errors, blocked }) => {
  await start(page, null);
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /About you/ }).click();
  await page.getByLabel('Full name').fill('Sam Rivera');
  await page.getByLabel('Phone').fill('555-000-1111');
  await page.getByLabel('The job you want').fill('Line cook');
  await page.getByRole('button', { name: /Resume/ }).first().click();
  await expect(page.locator('.section-btn', { hasText: 'About you' })).toContainText('✓');

  await page.getByRole('button', { name: /^Work/ }).click();
  await page.getByRole('button', { name: '+ Add a job' }).click();
  await page.getByLabel('Job title').fill('Prep cook');
  await page.getByLabel('Company').fill('Taco Place');
  await page.getByLabel('I still work here').check();
  // The Started and Ended month boxes must fit side by side: a page wider than the phone zooms out and breaks taps.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Ideas for this job' }).click();
  await page.getByRole('button', { name: 'Restaurant or food' }).click();
  await page.getByRole('button', { name: /Prepared food following recipes/ }).click();
  await page.getByRole('button', { name: /Washed dishes/ }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByLabel(/What you did/)).toHaveValue('Prepared food following recipes and food safety rules\nWashed dishes and kept the line stocked');
  await page.getByRole('button', { name: /Resume/ }).first().click();

  await page.getByRole('button', { name: /^Skills/ }).click();
  await page.getByRole('button', { name: '+ Food safety' }).click();
  await page.getByLabel('Add your own skill').fill('Knife skills');
  await page.getByLabel('Add your own skill').press('Enter');
  await page.getByRole('button', { name: /Resume/ }).first().click();

  await page.getByRole('button', { name: 'See my resume' }).click();
  const paper = page.locator('.paper');
  await expect(paper).toContainText('Sam Rivera');
  await expect(paper).toContainText('Prep cook, Taco Place');
  await expect(paper).toContainText('Washed dishes and kept the line stocked');
  await expect(paper).toContainText('Food safety');
  await expect(paper).toContainText('Knife skills');
  await settle(page);

  const d = await stored(page);
  expect(d.profile).toMatchObject({ name: 'Sam Rivera', headline: 'Line cook', skills: ['Food safety', 'Knife skills'] });
  expect(d.profile.jobs[0]).toMatchObject({ title: 'Prep cook', employer: 'Taco Place', current: true });
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('the three resume looks are named Clear, Classic and Compact, on the Resume tab and on the resume itself', async ({ page, errors }) => {
  await start(page, data());
  await tab(page, 'Resume').click();
  const looks = page.getByRole('group', { name: 'Resume look' }).getByRole('button');
  await expect(looks).toHaveText(['Clear', 'Classic', 'Compact']);
  await page.getByRole('button', { name: 'Classic', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Classic', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'See my resume' }).click();
  await expect(page.locator('.chips').getByRole('button')).toHaveText(['Clear', 'Classic', 'Compact']);
  // Each look keeps its own size for the name at the top, apart from what the look is called.
  expect(await page.evaluate(() => ['clear', 'classic', 'compact'].map((k) => window.JobDocs.TEMPLATES[k].nameSize))).toEqual([22, 20, 18]);
  expect(errors).toEqual([]);
});

for (const template of ['clear', 'classic', 'compact']) {
  test(`the ${template} look saves a real PDF and a real Word file with the person's details`, async ({ page, errors, blocked }, testInfo) => {
    await start(page, data({ settings: { template, aiKey: null, balance: null, aiOk: false } }));
    await tab(page, 'Resume').click();
    await page.getByRole('button', { name: 'See my resume' }).click();
    await expect(page.locator('.paper')).toContainText('Maria Lopez');

    const pdf = await save(page, testInfo, 'Save as PDF');
    expect(pdf.name).toBe('Maria-Lopez-Resume.pdf');
    const text = pdf.bytes.toString('latin1');
    expect(text.startsWith('%PDF-1.')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('(Maria Lopez)');
    expect(text).toContain('Corner Store');

    const word = await save(page, testInfo, 'Save as Word');
    expect(word.name).toBe('Maria-Lopez-Resume.docx');
    const zip = await JSZip.loadAsync(word.bytes);
    expect(Object.keys(zip.files)).toEqual(expect.arrayContaining(['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml']));
    const doc = await zip.file('word/document.xml').async('string');
    expect(doc).toContain('Maria Lopez');
    expect(doc).toContain('Ran the register');
    expect(doc).toContain('Food handler card');
    expect(errors).toEqual([]);
    expect(blocked).toEqual([]);
  });
}

test('removing a job from the resume asks first', async ({ page }) => {
  await start(page, data());
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /^✓ Work|^Work/ }).click();
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
  await settle(page);
  expect((await stored(page)).profile.jobs).toHaveLength(0);
});
