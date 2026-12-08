// Breaks found by trying hard to break the app, each with the test that proves it stays fixed.
//
// The first group checks docs.js (the PDF and Word writer) directly in Node, with no browser. The rest run the real
// app at phone width with every outside request blocked.
const fs = require('fs');
const JSZip = require('jszip');
const Docs = require('../docs.js');
const { test, expect, settle, openApp } = require('./fixtures');
const { ymd, data, start, stored, tab, PROFILE } = require('./app');

const BRAIN = 'https://systems-api.victis.systems/api';
const LINE = 612 - 54 * 2; // the PDF's text width in points

/** The strings drawn on a PDF, as written in its content streams. */
function pdfStrings(bytes) {
  return (Buffer.from(bytes).toString('latin1').match(/\((?:\\.|[^\\)])*\) Tj/g) || []).map((s) => s.slice(1, -4));
}

// ---- docs.js: the PDF ------------------------------------------------------------------------------------

test('a very long word after other words is cut to fit the page, not drawn off the edge', () => {
  const lines = Docs.wrap('My page: ' + 'x'.repeat(200), 'Helvetica', 11, LINE);
  expect(lines.length).toBeGreaterThan(2);
  for (const ln of lines) expect(Docs.textWidth(ln, 'Helvetica', 11)).toBeLessThanOrEqual(LINE);
  expect(lines.join('')).toBe('My page:' + 'x'.repeat(200));
});

test('a pasted line with no spaces makes a PDF in moments instead of freezing the phone', () => {
  const t0 = Date.now();
  const lines = Docs.wrap('a'.repeat(20000), 'Helvetica', 11, LINE);
  expect(Date.now() - t0).toBeLessThan(2000);
  expect(lines.join('')).toHaveLength(20000);
  for (const ln of lines) expect(Docs.textWidth(ln, 'Helvetica', 11)).toBeLessThanOrEqual(LINE);
});

test('accents typed as a separate mark, letters outside Latin-1 and emoji come out readable on the PDF', () => {
  // "José" with the accent as its own mark (as some keyboards and copied text give it), "Łukasz", one emoji.
  const pdf = Docs.toPdf([{ t: 'para', text: 'José Łukasz \u{1F600} Zoë' }], 'clear', 'Test');
  const strings = pdfStrings(pdf);
  // é and ë are WinAnsi bytes 351 and 353 (octal); Ł becomes L; the emoji is one "?", not two.
  expect(strings).toContain('Jos\\351 Lukasz ? Zo\\353');
});

test('a month that does not exist is kept as typed, not shown as "undefined"', () => {
  expect(Docs.monthText('2024-13')).toBe('2024-13');
  expect(Docs.monthText('2024-00')).toBe('2024-00');
  expect(Docs.monthText('2024-03')).toBe('Mar 2024');
});

test('a look name from a hand-edited backup like "__proto__" falls back to Clear instead of crashing', async () => {
  const blocks = Docs.resumeBlocks(PROFILE);
  for (const id of ['__proto__', 'constructor', 'toString']) {
    expect(Docs.toHtml(blocks, id)).toContain('paper clear');
    expect(Buffer.from(Docs.toPdf(blocks, id, 'x')).toString('latin1')).toContain('/BaseFont /Helvetica ');
    expect(Docs.docxFiles(blocks, id, 'x')['word/styles.xml']).toContain('w:ascii="Arial"');
  }
});

// ---- docs.js: the Word file -------------------------------------------------------------------------------

test('a letter\'s own line breaks stay line breaks in the Word file ("Sincerely," then the name)', async () => {
  const blocks = Docs.letterBlocks({ name: 'Maria Lopez' }, { body: 'Dear Hiring Manager,\n\nThank you.\n\nSincerely,\nMaria Lopez' });
  const doc = Docs.docxFiles(blocks, 'clear', 'Letter')['word/document.xml'];
  expect(doc).toContain('Sincerely,</w:t><w:br/><w:t xml:space="preserve">Maria Lopez');
});

test('characters Word refuses (U+FFFF, half an emoji) are left out so the Word file still opens', async () => {
  const bytes = await Docs.toDocx(JSZip, [{ t: 'para', text: 'A￿B￾C\uD800D\uDC00E \u{1F600} F & <G>' }], 'clear', 'x', 'uint8array');
  const zip = await JSZip.loadAsync(bytes);
  const doc = await zip.file('word/document.xml').async('string');
  expect(doc).toContain('ABCDE \u{1F600} F &amp; &lt;G&gt;');
  // Nothing outside what XML 1.0 allows is left in the file.
  expect(/[\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(doc)).toBe(false);
});

// ---- Saved data from an old, hand-made or damaged backup --------------------------------------------------

test('saved data with wrong types and repeated ids still opens every screen', async ({ page, errors }) => {
  const d = data({
    jobs: [
      { id: 7, company: 'Acme', role: 'Picker', applied: ymd(-2), status: 'applied', contactPhone: 5551234567, history: [null, { date: ymd(-2), text: 'Applied' }], prep: [] },
      { id: 'dup', company: 'One Co', role: 'Clerk', applied: ymd(-1), status: 'applied', history: [], prep: [] },
      { id: 'dup', company: 'Two Co', role: 'Clerk', applied: ymd(-1), status: 'applied', history: [], prep: [] },
    ],
    settings: { template: '__proto__', aiKey: null, balance: null, aiOk: false },
  });
  d.profile.skills = [null, 'Teamwork', 42];
  d.profile.jobs = [null, { title: 'Cashier', employer: 'Corner Store', duties: 'Ran the register' }];
  await start(page, d);

  // A job whose id was saved as a number opens, and its phone number (saved as a number) gives Call and Text.
  await page.getByRole('button', { name: /Acme/ }).click();
  await expect(page.getByRole('heading', { name: 'Acme' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:5551234567');
  await page.getByRole('button', { name: /Jobs/ }).first().click();

  // Two jobs with the same id: each opens itself, and deleting one leaves the other.
  await page.getByRole('button', { name: /Two Co/ }).click();
  await expect(page.getByRole('heading', { name: 'Two Co' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete this job' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: /One Co/ })).toBeVisible();

  // The resume and a new letter draw with the odd skills and jobs.
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: 'See my resume' }).click();
  await expect(page.locator('.paper')).toContainText('Cashier, Corner Store');
  await expect(page.locator('.paper')).toContainText('Teamwork');
  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: '+ New cover letter' }).click();
  await page.getByLabel('Or type it in. Company').fill('Fresh Market');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /Standard/ }).click();
  await expect(page.getByLabel('Your letter')).toHaveValue(/I'm good at teamwork and 42\./);
  await settle(page);

  const after = await stored(page);
  expect(after.jobs.map((j) => j.company)).toEqual(['Acme', 'One Co']);
  expect(after.settings.template).toBe('clear');
  expect(errors).toEqual([]);
});

test('a date that is not a real day is ignored instead of showing "undefined"', async ({ page, errors }) => {
  await start(page, data({
    jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: '2026-00-10', status: 'interview', followUp: '2026-13-45', interviewDate: '2026-02-30', history: [{ date: '2026-02-31', text: 'Applied' }], prep: [] }],
  }));
  await expect(page.getByRole('button', { name: /Acme/ }).first()).toBeVisible();
  expect(await page.locator('#app').innerText()).not.toContain('undefined');
  await page.getByRole('button', { name: /Acme/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Acme' })).toBeVisible();
  expect(await page.locator('#app').innerText()).not.toContain('undefined');
  expect(errors).toEqual([]);
});

// ---- Storage full, two tabs ------------------------------------------------------------------------------

async function fillStorage(page) {
  await page.evaluate(() => {
    Storage.prototype.setItem = function () { throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); };
  });
}

test('when the phone is out of space, saving a job says so instead of "Saved"', async ({ page }) => {
  await start(page, data());
  await fillStorage(page);
  await page.getByRole('button', { name: /\+ Add a job/ }).first().click();
  await page.getByLabel('Company').fill('Acme');
  await page.getByLabel('Job title').fill('Picker');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#toast')).toHaveText("Couldn't save. Your phone may be out of space.");
});

test('a restore that cannot be saved keeps what the phone has, instead of showing data that vanishes on restart', async ({ page }, testInfo) => {
  await start(page, data({ jobs: [{ id: 'j1', company: 'Acme', role: 'Picker', applied: ymd(0), status: 'applied', history: [], prep: [] }] }));
  const file = testInfo.outputPath('backup.json');
  fs.writeFileSync(file, JSON.stringify(data({ app: 'job-hunt-life', jobs: [{ id: 'z1', company: 'Zed Corp', role: 'Driver', applied: ymd(0), status: 'applied', history: [], prep: [] }] })));
  await tab(page, 'More').click();
  await fillStorage(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Restore from a backup' }).click()]);
  await chooser.setFiles(file);
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  // Delete protection keeps a copy of what's here in Recently deleted before a restore replaces it; with no room for
  // that copy the restore stops there, and the message says nothing was deleted.
  await expect(page.locator('#toast')).toContainText('nothing was deleted');
  await tab(page, 'Jobs').click();
  await expect(page.getByRole('button', { name: /Acme/ })).toBeVisible();
  await expect(page.getByText('Zed Corp')).toHaveCount(0);
});

test('two tabs of the web app: a job added in one is not wiped out by a save in the other', async ({ page, context }) => {
  await start(page, data());
  const other = await context.newPage();
  await openApp(other);
  await other.getByRole('button', { name: /\+ Add a job/ }).first().click();
  await other.getByLabel('Company').fill('Beta Foods');
  await other.getByLabel('Job title').fill('Cook');
  await other.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(other.getByRole('heading', { name: 'Beta Foods' })).toBeVisible();

  // The first tab picks up the other tab's job, and its own new job is saved next to it.
  await expect(page.getByRole('button', { name: /Beta Foods/ })).toBeVisible();
  await page.getByRole('button', { name: /\+ Add a job/ }).first().click();
  await page.getByLabel('Company').fill('Alpha Mart');
  await page.getByLabel('Job title').fill('Cashier');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Alpha Mart' })).toBeVisible();
  await settle(page);
  expect((await stored(page)).jobs.map((j) => j.company).sort()).toEqual(['Alpha Mart', 'Beta Foods']);
});

test('an accented name gives a file name with plain letters, not missing ones', async ({ page }, testInfo) => {
  const d = data();
  d.profile.name = 'José Núñez';
  await start(page, d);
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: 'See my resume' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as PDF' }).click()]);
  expect(download.suggestedFilename()).toBe('Jose-Nunez-Resume.pdf');
});

// ---- The writing helper -----------------------------------------------------------------------------------

const AI_ON = { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true };

function answer(route, reply, extra = {}) {
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({ feature: 'job.write', ok: true, reply, balance: 499000 }, extra)) });
}

test("polishing a letter never sends the person's name, phone, email or city, and puts the name back", async ({ page }) => {
  const d = data({
    settings: AI_ON,
    letters: [{ id: 'l1', company: 'Fresh Market', role: 'Stocker', to: 'Hiring Manager', date: 'December 4, 2026', updated: 1,
      body: 'Dear Hiring Manager,\n\nI live in Fresno, CA. Call me at 555-123-4567 or maria@example.com. Maria is ready.\n\nSincerely,\nMaria Lopez' }],
  });
  await start(page, d);
  const sent = [];
  await page.route(`${BRAIN}/**`, (route) => {
    sent.push(route.request().postData());
    return answer(route, 'Dear Hiring Manager,\n\nI am ready to work.\n\nSincerely,\n[my name]');
  });
  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: /Fresh Market/ }).click();
  await page.getByRole('button', { name: /Polish my wording/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Sincerely,\nMaria Lopez');
  await page.getByRole('button', { name: 'Use this' }).click();
  await expect(page.getByLabel('Your letter')).toHaveValue('Dear Hiring Manager,\n\nI am ready to work.\n\nSincerely,\nMaria Lopez');

  expect(sent).toHaveLength(1);
  for (const secret of ['Maria', 'Lopez', '555-123-4567', 'maria@example.com', 'Fresno']) expect(sent[0]).not.toContain(secret);
  expect(JSON.parse(sent[0]).input.text).toContain('Sincerely,\n[my name]');
});

test('a writing helper call that never answers gives up, and the buttons work again', async ({ page }) => {
  await page.clock.install();
  await start(page, data({ settings: AI_ON }));
  await page.route(`${BRAIN}/**`, () => { /* no answer, like a phone on a dead connection */ });
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByRole('button', { name: 'Working…' })).toBeVisible();
  await page.clock.fastForward(91_000);
  await expect(page.getByText(/took too long to answer/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Polish my summary with AI/ })).toBeEnabled();
  await expect(page.getByLabel('Summary')).toHaveValue('Reliable and always on time.');
});

test('a reply that is not text shows nothing came back, and never replaces the summary with "[object Object]"', async ({ page }) => {
  await start(page, data({ settings: AI_ON }));
  await page.route(`${BRAIN}/**`, (route) => answer(route, { words: 'x' }));
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByText("Nothing came back. You weren't charged.")).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByLabel('Summary')).toHaveValue('Reliable and always on time.');
});

test('new wording goes to the letter it was asked for, even after opening another letter', async ({ page }) => {
  await start(page, data({
    settings: AI_ON,
    letters: [
      { id: 'la', company: 'Acme', role: 'Picker', to: 'Hiring Manager', date: 'x', body: 'Dear Acme,\n\nOld A.', updated: 2 },
      { id: 'lb', company: 'Bolt', role: 'Driver', to: 'Hiring Manager', date: 'x', body: 'Dear Bolt,\n\nOld B.', updated: 1 },
    ],
  }));
  let release;
  const gate = new Promise((r) => { release = r; });
  await page.route(`${BRAIN}/**`, async (route) => { await gate; return answer(route, 'Dear Acme,\n\nNew A.'); });
  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: /Acme/ }).click();
  await page.getByRole('button', { name: /Polish my wording/ }).click();
  await expect(page.getByRole('button', { name: 'Working…' })).toBeVisible();
  await page.getByRole('button', { name: /Letters/ }).first().click();
  await page.getByRole('button', { name: /Bolt/ }).click();
  release();
  await page.getByRole('button', { name: 'Use this' }).click();
  await expect(page.getByLabel('Your letter')).toHaveValue('Dear Bolt,\n\nOld B.');
  await settle(page);
  const letters = (await stored(page)).letters;
  expect(letters.find((l) => l.id === 'lb').body).toBe('Dear Bolt,\n\nOld B.');
  expect(letters.find((l) => l.id === 'la').body).toBe('Dear Acme,\n\nNew A.');
});
