// The optional writing helper. It never runs without AI blocks, asks before the first send, never sends the
// person's name, phone, email or city, and nothing else in the app touches the internet.
const { test, expect, settle } = require('./fixtures');
const { ymd, data, start, stored, tab } = require('./app');

const BRAIN = 'https://systems-api.victis.systems/api';

/** Answer the brain's calls in the test, and keep every request body it got. */
async function fakeBrain(page, reply) {
  const calls = [];
  calls.teach = [];
  await page.route(`${BRAIN}/**`, async (route) => {
    const req = route.request();
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    // The Help teach the Victis AI choice read at start (GET /api/teach) is answered here and kept apart in calls.teach.
    if (req.url().endsWith('/api/teach') || req.url().includes('/api/teach/')) {
      calls.teach.push({ url: req.url().replace(BRAIN, ''), method: req.method(), body });
      return route.fulfill({ status: 200, contentType: 'application/json', body: req.method() === 'GET' ? '{"choices":{}}' : '{"app":"job","on":false}' });
    }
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
  expect(calls[0].body).toEqual({ input: { task: 'polish', kind: 'duties', role: 'Cashier', text: 'Ran the register\nStocked shelves' }, teachChoice: true });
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
// everything this app taught. The choice is kept on the brain with the person (Derek, 2026-12-08), so it's sent there.
test('teach is sent only while Help teach the Victis AI is on, and turning it off sends PUT /api/teach/job { on: false }', async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': data({ settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true } }) });
  await openApp(page);
  const calls = [];
  await page.route(`${BRAIN}/**`, async (route) => {
    const req = route.request();
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    calls.push({ url: req.url().replace(BRAIN, ''), method: req.method(), auth: req.headers()['authorization'], body });
    if (req.url().endsWith('/ai/job.write')) {
      const gift = body.teach ? { teachGift: { given: true, creditsLeft: 200000, centsLeft: 2, givenNow: true }, taught: true, teachChoice: true } : { teachChoice: false };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({ ok: true, reply: 'New words.', balance: 499100 }, gift)) });
    }
    if (req.url().endsWith('/teach/job') && req.method() === 'PUT') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ app: 'job', on: body.on, deleted: body.on ? 0 : 1 }) });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"no"}' });
  });
  const writes = () => calls.filter((c) => c.url === '/ai/job.write');

  await tab(page, 'More').click();
  const sw = page.getByLabel('Help teach the Victis AI');
  await expect(sw).not.toBeChecked();
  await expect(page.getByText(/Off unless you turn it on\./)).toBeVisible();
  await expect(page.getByText(/while signed in to your Victis account, you get 3¢ of free AI/)).toBeVisible();

  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await page.getByRole('button', { name: 'Keep mine' }).click();
  expect(writes()[0].body).not.toHaveProperty('teach');
  expect(writes()[0].body.teachChoice).toBe(true);

  await tab(page, 'More').click();
  await sw.check();
  expect(await page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBe('1');
  await expect.poll(() => calls.filter((c) => c.method === 'PUT').length).toBe(1);
  expect(calls.find((c) => c.method === 'PUT')).toMatchObject({ url: '/teach/job', auth: 'Key vk_testkey123456', body: { on: true } });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('victis.teachSyncPending'))).toBeNull();
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByRole('dialog')).toContainText('You got 3¢ of free AI, one time.');
  await page.getByRole('button', { name: 'Keep mine' }).click();
  expect(writes()[1].body).toMatchObject({ teach: true, teachChoice: true });

  await tab(page, 'More').click();
  await expect(page.getByText('Free start left: 2¢')).toBeVisible();
  await page.getByLabel('Help teach the Victis AI').uncheck();
  await expect(page.getByText('Turned off. Everything this app taught the Victis AI was deleted.')).toBeVisible();
  expect(calls[calls.length - 1]).toMatchObject({ url: '/teach/job', method: 'PUT', auth: 'Key vk_testkey123456', body: { on: false } });
  expect(calls.some((c) => c.url.startsWith('/ai/teach'))).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('victis.teachSyncPending'))).toBeNull();
});

/** A brain that keeps one stored choice for job, like the real one, and records every call. */
async function choiceBrain(page, stored) {
  const calls = [];
  const brain = { stored, calls };
  await page.route(`${BRAIN}/**`, async (route) => {
    const req = route.request();
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    const url = req.url().replace(BRAIN, '');
    calls.push({ url, method: req.method(), body });
    const json = (o, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (url === '/teach' && req.method() === 'GET') return json({ choices: brain.stored === undefined ? {} : { job: brain.stored }, apps: ['dream', 'legacy', 'analyze', 'job'], account: true });
    if (url === '/teach/job' && req.method() === 'PUT') { brain.stored = body.on; return json({ app: 'job', on: body.on, deleted: 0 }); }
    if (url === '/wallet/link') return body.code === 'VL-ABCDE-FGHJK' ? json({ linked: true, balance: 2500000 }) : json({ error: "That link code isn't known or has run out." }, 404);
    if (url === '/key') return json({ key: 'vk_testkey123456', balance: 0 }, 201);
    if (url === '/ai/job.write') {
      if (brain.signIn) return json({ error: 'The free start for helping teach the Victis AI needs you signed in to a Victis account. Link this app to your account, or add a block.', needsSignIn: true, balance: 0 }, 402);
      return json({ ok: true, reply: 'New words.', balance: 499100, teachChoice: brain.stored === true });
    }
    return json({ error: 'no' }, 404);
  });
  return brain;
}
const withKey = (extra = {}) => data({ settings: Object.assign({ template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true }, extra) });

test("at start the brain's stored choice wins over this phone's copy, both ways", async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  // This phone says off; the brain (the person's account) says on: a reinstall keeps it on.
  await seedStorage(page, { 'jobHuntLife.v1': withKey() });
  let brain = await choiceBrain(page, true);
  await openApp(page);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBe('1');
  await tab(page, 'More').click();
  await expect(page.getByLabel('Help teach the Victis AI')).toBeChecked();
  expect(brain.calls.filter((c) => c.method === 'PUT')).toEqual([]);
  // This phone says on; the brain says off: off wins.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await seedStorage(page, { 'jobHuntLife.v1': withKey() }, { 'victis.teachBrain': '1' });
  brain = await choiceBrain(page, false);
  await openApp(page);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBeNull();
  expect(brain.calls.filter((c) => c.method === 'PUT')).toEqual([]);
});

test('at start, nothing stored and on here sends on; a change that never reached the brain is sent first', async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': withKey() }, { 'victis.teachBrain': '1' });
  let brain = await choiceBrain(page, undefined);
  await openApp(page);
  await expect.poll(() => brain.stored).toBe(true);
  expect(brain.calls.map((c) => c.method + ' ' + c.url)).toEqual(['GET /teach', 'PUT /teach/job']);
  // Turned off while offline last time (pending): sent as off, not overwritten by the brain's old "on".
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await seedStorage(page, { 'jobHuntLife.v1': withKey() }, { 'victis.teachSyncPending': '1' });
  brain = await choiceBrain(page, true);
  await openApp(page);
  await expect.poll(() => brain.stored).toBe(false);
  expect(brain.calls.map((c) => c.method + ' ' + c.url)).toEqual(['PUT /teach/job']);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('victis.teachSyncPending'))).toBeNull();
  // An off an older version couldn't send (victis.teachForgetPending) is sent the same way.
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await seedStorage(page, { 'jobHuntLife.v1': withKey() }, { 'victis.teachForgetPending': '1' });
  brain = await choiceBrain(page, true);
  await openApp(page);
  await expect.poll(() => brain.stored).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('victis.teachForgetPending'))).toBeNull();
});

test('offline at start keeps the phone copy, and turning it off offline is sent later', async ({ page, blocked }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': withKey() }, { 'victis.teachBrain': '1' });
  await openApp(page);
  await tab(page, 'More').click();
  const sw = page.getByLabel('Help teach the Victis AI');
  await expect(sw).toBeChecked();
  await sw.uncheck();
  await expect(page.getByText(/what this app taught will be deleted the next time the app is online/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('victis.teachSyncPending'))).toBe('1');
  expect(blocked.some((u) => u.endsWith('/api/teach/job'))).toBe(true);
});

test('an AI answer that says the stored choice is off turns the switch off here', async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': withKey() }, { 'victis.teachBrain': '1' });
  await openApp(page);
  const brain = await choiceBrain(page, false);
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await page.getByRole('button', { name: 'Keep mine' }).click();
  expect(brain.calls.find((c) => c.url === '/ai/job.write').body).toMatchObject({ teach: true, teachChoice: true });
  expect(await page.evaluate(() => localStorage.getItem('victis.teachBrain'))).toBeNull();
});

test('a link code in the block code box links this app to the Victis account, then reads its choice', async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': data() });
  await openApp(page);
  const brain = await choiceBrain(page, true);
  await tab(page, 'More').click();
  await expect(page.getByText(/Make a link code at victis\.systems\/blocks and type it here/)).toBeVisible();
  await page.getByLabel('Add a block code').fill('VL-ABCDE-FGHJK');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Linked to your Victis account. AI balance 2,500,000 credits.')).toBeVisible();
  await expect(page.getByLabel('Help teach the Victis AI')).toBeChecked();
  expect(brain.calls.map((c) => c.method + ' ' + c.url)).toEqual(['POST /key', 'POST /wallet/link', 'GET /teach']);
  expect(brain.calls[1].body).toEqual({ code: 'VL-ABCDE-FGHJK' });
  expect(brain.calls.some((c) => c.url === '/wallet/redeem')).toBe(false);
  await page.getByLabel('Add a block code').fill('VL-ZZZZZ-ZZZZZ');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText("That link code isn't known or has run out.")).toBeVisible();
});

test("a 402 saying the free start needs signing in shows the brain's words", async ({ page }) => {
  const { seedStorage, openApp } = require('./fixtures');
  await seedStorage(page, { 'jobHuntLife.v1': withKey({ balance: 0 }) }, { 'victis.teachBrain': '1' });
  await openApp(page);
  const brain = await choiceBrain(page, true);
  brain.signIn = true;
  await tab(page, 'Resume').click();
  await page.getByRole('button', { name: /Summary/ }).click();
  await page.getByRole('button', { name: /Polish my summary with AI/ }).click();
  await expect(page.getByText('The free start for helping teach the Victis AI needs you signed in to a Victis account. Link this app to your account, or add a block.')).toBeVisible();
});

test('the privacy text says the choice is kept with the Victis account', async ({ page }) => {
  await start(page, data());
  await tab(page, 'More').click();
  await expect(page.getByText(/Your sharing choice is kept with your Victis account so it stays the same after reinstalling\./).first()).toBeVisible();
});
