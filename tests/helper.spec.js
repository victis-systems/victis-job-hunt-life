// The optional writing helper. It never runs without AI blocks, asks before the first send, never sends the
// person's name, phone, email or city, and nothing else in the app touches the internet.
const { test, expect, settle } = require('./fixtures');
const { ymd, data, start, stored, tab } = require('./app');

const BRAIN = 'https://systems-api.victis.systems/api';

/** Answer the brain's calls in the test, and keep every request body it got. */
async function fakeBrain(page, reply) {
  const calls = [];
  await page.route(`${BRAIN}/**`, async (route) => {
    const req = route.request();
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    calls.push({ url: req.url(), method: req.method(), auth: req.headers()['authorization'], body });
    if (req.url().endsWith('/ai/job.write')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ feature: 'job.write', ok: true, reply, tokensUsed: 900, balance: 499100 }) });
    }
    if (req.url().endsWith('/wallet/redeem')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ balance: 500000 }) });
    }
    if (req.url().endsWith('/key')) {
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ key: 'vk_testkey123456', balance: 0 }) });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"no"}' });
  });
  return calls;
}

test('with no AI blocks, a writing helper button sends nothing and points to More', async ({ page, blocked }) => {
  await start(page, data());
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByText(/uses AI blocks\. Add a block code in More first/)).toBeVisible();
  expect(blocked).toEqual([]);
});

test('adding a block code makes a key and shows the balance', async ({ page }) => {
  await start(page, data());
  const calls = await fakeBrain(page, 'x');
  await tab(page, 'More').click();
  await page.getByLabel('Add a block code').fill('VB-AAAA-BBBB-CCCC-DDDD');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Added. AI balance 500,000 credits.')).toBeVisible();
  expect(calls.map((c) => c.url.replace(BRAIN, ''))).toEqual(['/key', '/wallet/redeem']);
  expect(calls[1].auth).toBe('Key vk_testkey123456');
  expect(calls[1].body).toEqual({ code: 'VB-AAAA-BBBB-CCCC-DDDD' });
  await settle(page);
  expect((await stored(page)).settings).toMatchObject({ aiKey: 'vk_testkey123456', balance: 500000 });
});

test('polishing work lines asks first, sends only those lines, and "Use this" puts the new lines in', async ({ page }) => {
  await start(page, data({ settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: false } }));
  const calls = await fakeBrain(page, '- Handled cash and card payments at the register\n- Restocked shelves to keep the store full');
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Work/ }).first().click();
  await page.getByRole('button', { name: /Polish with AI/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Never sent:');
  expect(calls).toHaveLength(0);
  await page.getByRole('button', { name: 'OK, go ahead' }).click();
  await expect(page.getByRole('dialog')).toContainText('Handled cash and card payments');
  await page.getByRole('button', { name: 'Use this' }).click();
  await expect(page.getByLabel(/What you did/)).toHaveValue('Handled cash and card payments at the register\nRestocked shelves to keep the store full');

  expect(calls).toHaveLength(1);
  expect(calls[0].body).toEqual({ input: { task: 'polish', kind: 'duties', role: 'Cashier', text: 'Ran the register\nStocked shelves' } });
  await settle(page);
  const d = await stored(page);
  expect(d.settings.aiOk).toBe(true);
  expect(d.settings.balance).toBe(499100);
});

test("a letter draft sends the job and work history, never the person's name, phone, email or city", async ({ page }) => {
  await start(page, data({
    settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true },
    jobs: [{ id: 'j1', company: 'Fresh Market', role: 'Stocker', applied: ymd(-1), status: 'applied', followUp: '', history: [], prep: [] }],
    letters: [{ id: 'l1', jobId: 'j1', company: 'Fresh Market', role: 'Stocker', to: 'Hiring Manager', date: 'December 4, 2026', body: 'Dear Hiring Manager,', updated: 1 }],
  }));
  const calls = await fakeBrain(page, 'Dear Hiring Manager,\n\nI would like to stock shelves at Fresh Market.\n\nSincerely,');
  await tab(page, 'Letters').click();
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: /Write it for this job/ }).click();
  await page.getByLabel(/Job posting/).fill('Early mornings. Must lift 50 lbs.');
  await page.getByRole('button', { name: 'Write it', exact: true }).click();
  await page.getByRole('button', { name: 'Use this' }).click();
  await expect(page.getByLabel('Your letter')).toHaveValue('Dear Hiring Manager,\n\nI would like to stock shelves at Fresh Market.\n\nSincerely,\nMaria Lopez');

  const sent = JSON.stringify(calls[0].body);
  expect(calls[0].body.input).toMatchObject({ task: 'letter', company: 'Fresh Market', role: 'Stocker', posting: 'Early mornings. Must lift 50 lbs.' });
  expect(calls[0].body.input.background.jobs[0]).toMatchObject({ title: 'Cashier', employer: 'Corner Store' });
  for (const secret of ['Maria', 'Lopez', '555-123-4567', 'maria@example.com', 'Fresno, CA']) expect(sent).not.toContain(secret);
});

test('an out-of-credits answer says so and changes nothing', async ({ page }) => {
  await start(page, data({ settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 0, aiOk: true } }));
  await page.route(`${BRAIN}/**`, (route) => route.fulfill({ status: 402, contentType: 'application/json', body: JSON.stringify({ error: "You're out of AI credits.", balance: 0 }) }));
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByText("You're out of AI credits. Add a block code in More.")).toBeVisible();
  await expect(page.getByLabel('Summary')).toHaveValue('Reliable and always on time.');
});

test('with no connection, the helper says so and everything else keeps working', async ({ page }) => {
  await start(page, data({ settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 9, aiOk: true } }));
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByText(/Couldn't reach the writing helper/)).toBeVisible();
});

// Help teach the Victis AI: off by default, teach is sent only while the switch is on, and turning it off deletes
// everything this app taught.
test('teach is sent only while Help teach the Victis AI is on, and turning it off calls DELETE /api/ai/teach', async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': data({ settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true } }) });
  await openApp(page);
  const calls = [];
  await page.route(`${BRAIN}/**`, async (route) => {
    const req = route.request();
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    calls.push({ url: req.url().replace(BRAIN, ''), method: req.method(), auth: req.headers()['authorization'], body });
    if (req.url().endsWith('/ai/job.write')) {
      const gift = body.teach ? { teachGift: { given: true, creditsLeft: 200000, centsLeft: 2, givenNow: true }, taught: true } : {};
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({ ok: true, reply: 'New words.', balance: 499100 }, gift)) });
    }
    if (req.url().endsWith('/ai/teach') && req.method() === 'DELETE') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"deleted":1}' });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"no"}' });
  });

  await tab(page, 'More').click();
  const sw = page.getByLabel('Help teach the Victis AI');
  await expect(sw).not.toBeChecked();
  await expect(page.getByText(/Off unless you turn it on\./)).toBeVisible();

  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await page.getByRole('button', { name: 'Keep mine' }).click();
  expect(calls[0].body).not.toHaveProperty('teach');

  await tab(page, 'More').click();
  await sw.check();
  expect(await page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBe('1');
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByRole('dialog')).toContainText('You got 3¢ of free AI, one time.');
  await page.getByRole('button', { name: 'Keep mine' }).click();
  expect(calls[1].body.teach).toBe(true);

  await tab(page, 'More').click();
  await expect(page.getByText('Free start left: 2¢')).toBeVisible();
  await page.getByLabel('Help teach the Victis AI').uncheck();
  await expect(page.getByText('Turned off. Everything this app taught the Victis AI was deleted.')).toBeVisible();
  expect(calls[2]).toMatchObject({ url: '/ai/teach', method: 'DELETE', auth: 'Key vk_testkey123456' });
  expect(await page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBeNull();
});
