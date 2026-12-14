// Interview practice: built-in questions picked on the phone for one job, answers and notes kept with that job,
// a quick check done by plain rules, and the one optional AI step (tighten an "about you" answer) through the
// same writing helper as everything else. The brain is faked here; no test makes a real AI call.
const fs = require('fs');
const { test, expect, settle } = require('./fixtures');
const { ymd, data, start, stored, tab, KEY } = require('./app');
const Help = require('../help.js');

const BRAIN = 'https://systems-api.victis.systems/api';
const TRASH = 'victis-delete-guard.victis-job-hunt-life.trash';

function job(extra = {}) {
  return Object.assign({ id: 'j1', company: 'Fresh Market', role: 'Cashier', applied: ymd(-5), status: 'interview', followUp: ymd(2), interviewDate: ymd(1), history: [], prep: [] }, extra);
}

async function fakeBrain(page, reply) {
  const calls = [];
  await page.route(`${BRAIN}/**`, async (route) => {
    const req = route.request();
    const body = req.postData() ? JSON.parse(req.postData()) : null;
    if (req.url().endsWith('/api/teach') || req.url().includes('/api/teach/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: req.method() === 'GET' ? '{"choices":{}}' : '{"app":"job","on":false}' });
    }
    calls.push({ url: req.url().replace(BRAIN, ''), method: req.method(), auth: req.headers()['authorization'], body });
    if (req.url().endsWith('/ai/job.write')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ feature: 'job.write', ok: true, reply, tokensUsed: 700, balance: 499300 }) });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"no"}' });
  });
  return calls;
}

test.describe('the question bank (help.js)', () => {
  test('every built-in question has its own id, a question and plain text', () => {
    const Q = Help.QUESTIONS;
    const all = [...Q.general, ...Q.kinds.flatMap((k) => k.list), ...Q.topics, ...Q.ask];
    expect(all.length).toBeGreaterThanOrEqual(60);
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    for (const q of all) {
      expect(q.q.trim().length).toBeGreaterThan(10);
      expect(q.q).not.toMatch(/[—–]/);
    }
    for (const q of [...Q.general, ...Q.kinds.flatMap((k) => k.list), ...Q.topics]) expect((q.tip || '').length).toBeGreaterThan(10);
    // Only the "about you" answers can go to the writing helper.
    expect(Q.general.filter((q) => q.about).map((q) => q.id)).toEqual(['g-about', 'g-hire', 'g-strength']);
    expect([...Q.kinds.flatMap((k) => k.list), ...Q.topics, ...Q.ask].some((q) => q.about)).toBe(false);
  });

  test('the job title picks the questions for that kind of work', () => {
    const cashier = Help.interviewQuestions({ company: 'Fresh Market', role: 'Cashier' });
    expect(cashier.general).toHaveLength(14);
    expect(cashier.general[1].q).toBe('Why do you want to work at Fresh Market?');
    // A cashier handles cash, so the cash question comes with the store ones.
    expect(cashier.role.map((q) => q.id)).toEqual(['k-retail-1', 'k-retail-2', 'k-retail-3', 'k-retail-4', 't-cash']);
    expect(cashier.ask).toHaveLength(7);

    const picker = Help.interviewQuestions({ company: 'Acme', role: 'Warehouse Associate' });
    expect(picker.role.map((q) => q.id)).toEqual(['k-warehouse-1', 'k-warehouse-2', 'k-warehouse-3', 'k-warehouse-4']);

    const other = Help.interviewQuestions({ company: '', role: 'Zookeeper' });
    expect(other.role).toEqual([]);
    expect(other.general[1].q).toBe('Why do you want to work at this company?');
  });

  test('a pasted posting adds the questions that fit its words, with no repeats', () => {
    const posting = 'Must be able to lift 50 lbs. Nights and weekends required. Fast-paced store, cash handling, background check.';
    const q = Help.interviewQuestions({ company: 'Acme', role: 'Zookeeper', posting });
    const ids = q.role.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['t-cash', 't-lift', 't-shifts', 't-busy', 't-check']));
    // No kind fits "Zookeeper", so the posting's word "store" picks the store questions.
    expect(ids.slice(0, 4)).toEqual(['k-retail-1', 'k-retail-2', 'k-retail-3', 'k-retail-4']);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeLessThanOrEqual(12);
  });

  test('the person\'s own questions come back in their own list', () => {
    const q = Help.interviewQuestions({ company: 'Acme', role: 'Driver', ownQs: [{ id: 'own-1', q: ' Can you work Sundays? ' }, { id: '', q: 'x' }, null] });
    expect(q.own).toEqual([{ id: 'own-1', q: 'Can you work Sundays?', tip: '', story: false, names: false, about: false }]);
  });

  test('the quick check says what works and what to add, in plain sentences', () => {
    const story = { id: 'g-problem', story: true };
    expect(Help.checkAnswer('', story, {})).toEqual({ words: 0, seconds: 0, good: [], add: ["Write a few sentences first, the way you'd say them out loud."] });

    const short = Help.checkAnswer('I guess I work hard.', story, {});
    expect(short.words).toBe(5);
    expect(short.add).toEqual(expect.arrayContaining([
      "It's short. Aim for three or four sentences.",
      'Add one real example: what happened, what you did, how it turned out.',
      'End with how it turned out.',
      'Drop words like "I guess" and "kind of". Say it plainly.',
    ]));
    expect(short.good).toEqual([]);

    const good = Help.checkAnswer(
      'At my last job the freezer broke on a Saturday. I helped move all the food to the other freezer in 20 minutes and called the manager. ' +
      'Because we moved fast, nothing was lost and the store opened on time.', story, {});
    expect(good.add).toEqual([]);
    expect(good.good).toEqual([
      'A good length to say out loud, about 15 seconds.',
      'You gave a real example.',
      'You said how it turned out.',
      'You used a number or a length of time. That makes it stick.',
    ]);

    const why = Help.checkAnswer('I shop at Fresh Market every week and the workers are always kind, so I want to be part of that team for years.', { id: 'g-why', names: true }, { company: 'Fresh Market', role: 'Cashier' });
    expect(why.good).toContain('You named the company or the job.');
    const bad = Help.checkAnswer('My last boss was a jerk and the place was awful so I left after two months and now I want something better than that.', { id: 'g-left' }, {});
    expect(bad.add).toContain('Leave out hard words about a past job or boss. Say what you want next.');
  });
});

test('an interview job leads straight to practice, and the questions fit the job', async ({ page, errors, blocked }) => {
  await start(page, data({ jobs: [job()] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await expect(page.getByText('19 questions for this job, built into the app. No internet needed.')).toBeVisible();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await expect(page.getByRole('heading', { name: 'Interview practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tell me about yourself.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Why do you want to work at Fresh Market?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'What would you do if your register came up short?' })).toBeVisible();
  await expect(page.getByLabel('What does a normal day in this job look like?')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('a job at any other status has Interview practice on its page too', async ({ page }) => {
  await start(page, data({ jobs: [job({ status: 'applied' })] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await expect(page.getByRole('button', { name: 'Practice interview questions' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Interview practice' }).click();
  await expect(page.getByRole('heading', { name: 'Interview practice' })).toBeVisible();
});

test('a practice answer, notes and the tick are saved with the job and are still there after a restart', async ({ page, errors, blocked }) => {
  await start(page, data({ jobs: [job()] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await page.getByRole('button', { name: 'Tell me about a time something went wrong and how you fixed it.' }).click();
  await expect(page.getByText('Question 6 of 19')).toBeVisible();
  await expect(page.getByText('How to answer:')).toBeVisible();
  const answer = 'At my last job the freezer broke on a Saturday. I helped move all the food in 20 minutes and called the manager. Because we moved fast, nothing was lost.';
  await page.getByLabel('My answer').fill(answer);
  // Typing alone saves it: nothing else is tapped before the app is closed.
  await settle(page, 600);
  expect((await stored(page)).jobs[0].practice['g-problem'].answer).toBe(answer);

  await page.getByRole('button', { name: 'Check my answer' }).click();
  const check = page.locator('#p-check');
  await expect(check.getByText('You gave a real example.')).toBeVisible();
  await expect(check.getByText('You said how it turned out.')).toBeVisible();
  await expect(check.getByText("It isn't AI and nothing is sent.")).toBeVisible();
  // This question is not an "about you" one, so the writing helper is not offered on it.
  await expect(page.getByRole('button', { name: /with AI/ })).toHaveCount(0);

  await page.getByLabel('My notes').fill('Slow down at the start.');
  await page.getByLabel('I practiced this out loud').check();
  await settle(page, 600);
  await page.reload();
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await expect(page.getByText('1 of 19 questions practiced.')).toBeVisible();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await expect(page.getByRole('button', { name: /Tell me about a time something went wrong/ })).toContainText('✓ Practiced');
  await page.getByRole('button', { name: /Tell me about a time something went wrong/ }).click();
  await expect(page.getByLabel('My answer')).toHaveValue(answer);
  await expect(page.getByLabel('My notes')).toHaveValue('Slow down at the start.');
  await expect(page.getByLabel('I practiced this out loud')).toBeChecked();
  expect((await stored(page)).jobs[0].practice['g-problem']).toEqual({ answer, notes: 'Slow down at the start.', tight: '', done: true, pick: false });
  expect(errors).toEqual([]);
  expect(blocked).toEqual([]);
});

test('pasting the posting adds questions that fit it, a question to ask can be ticked, and nothing leaves the phone', async ({ page, blocked }) => {
  await start(page, data({ jobs: [job({ role: 'Team Member' })] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await expect(page.getByRole('button', { name: 'Can you work nights, weekends and holidays?' })).toHaveCount(0);
  await page.getByLabel('The job posting').fill('Nights and weekends. Must lift 40 lbs. Cash register experience a plus.');
  await page.getByRole('button', { name: 'Find questions for this posting' }).click();
  await expect(page.getByRole('button', { name: 'Can you work nights, weekends and holidays?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Have you handled cash before/ })).toBeVisible();
  await page.getByLabel('What does training look like in the first week?').check();
  await settle(page);
  const j = (await stored(page)).jobs[0];
  expect(j.posting).toBe('Nights and weekends. Must lift 40 lbs. Cash register experience a plus.');
  expect(j.practice['a-train'].pick).toBe(true);
  expect(blocked).toEqual([]);
});

test('a question of my own can be added and practiced, and removing it goes to Recently deleted and comes back', async ({ page, errors }) => {
  await start(page, data({ jobs: [job()] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Type the question first.')).toBeVisible();
  await page.getByLabel('A question you expect').fill('Can you work Sundays?');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Can you work Sundays?' }).click();
  await page.getByLabel('My answer').fill('Yes, every Sunday after ten in the morning.');
  await settle(page, 600);
  let j = (await stored(page)).jobs[0];
  expect(j.ownQs).toHaveLength(1);
  const qid = j.ownQs[0].id;
  expect(j.practice[qid].answer).toBe('Yes, every Sunday after ten in the morning.');

  await page.getByRole('button', { name: 'Remove this question' }).click();
  await page.locator('.sheet').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('heading', { name: 'Interview practice' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Can you work Sundays?' })).toHaveCount(0);
  await settle(page);
  j = (await stored(page)).jobs[0];
  expect(j.ownQs).toEqual([]);
  expect(j.practice[qid]).toBeUndefined();
  const kept = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), TRASH));
  expect(kept).toHaveLength(1);
  expect(kept[0]).toMatchObject({ kind: 'question', label: 'Interview question: Can you work Sundays?' });

  await tab(page, 'More').click();
  await page.locator('[data-act="guard-trash"]').click();
  await page.locator('.vdg-back[data-vdg="trash"]').getByRole('button', { name: /^Bring back/ }).first().click();
  await settle(page);
  j = (await stored(page)).jobs[0];
  expect(j.ownQs).toEqual([{ id: qid, q: 'Can you work Sundays?' }]);
  expect(j.practice[qid].answer).toBe('Yes, every Sunday after ten in the morning.');
  expect(errors).toEqual([]);
});

test('practice is in the backup file and comes back from it', async ({ page }) => {
  const practice = { 'g-about': { answer: 'I am a steady worker.', notes: 'Smile.', tight: 'A steady worker.', done: true, pick: false } };
  await start(page, data({ jobs: [job({ posting: 'Nights and weekends.', ownQs: [{ id: 'own-1', q: 'Can you work Sundays?' }], practice })] }));
  await tab(page, 'More').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
  const file = await download.path();
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(saved.jobs[0].practice).toEqual(practice);
  expect(saved.jobs[0].ownQs).toEqual([{ id: 'own-1', q: 'Can you work Sundays?' }]);
  expect(saved.jobs[0].posting).toBe('Nights and weekends.');

  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, jobs: [], letters: [] })), KEY);
  await page.reload();
  await tab(page, 'More').click();
  await page.locator('#f-import').setInputFiles(file);
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await settle(page);
  const j = (await stored(page)).jobs[0];
  expect(j.practice).toEqual(practice);
  expect(j.ownQs).toEqual([{ id: 'own-1', q: 'Can you work Sundays?' }]);
});

test('a hand-made backup with broken practice still opens', async ({ page, errors }) => {
  await start(page, data({ jobs: [job({ posting: 12, ownQs: [null, { id: 5, q: 'Why?' }, { q: 'no id' }], practice: { 'g-about': 'text', 'g-why': { answer: 7, done: 'yes' }, x: null } })] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await expect(page.getByRole('button', { name: 'Why?' })).toBeVisible();
  await page.getByRole('button', { name: 'Why do you want to work at Fresh Market?' }).click();
  await expect(page.getByLabel('My answer')).toHaveValue('7');
  await expect(page.getByLabel('I practiced this out loud')).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('with no AI blocks, tightening an answer sends nothing and points to More', async ({ page, blocked }) => {
  await start(page, data({ jobs: [job({ practice: { 'g-about': { answer: 'I have worked a register for two years and I like helping people find things.' } } })] }));
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await page.getByRole('button', { name: /Tell me about yourself\./ }).click();
  await expect(page.getByText('Sends this answer, the job title and the company to the writing helper.')).toBeVisible();
  await page.getByRole('button', { name: /Tighten my answer with AI/ }).click();
  await expect(page.getByText(/uses AI blocks\. Add a block code in More first/)).toBeVisible();
  expect(blocked).toEqual([]);
});

test('tightening an answer asks first, sends only that answer with the job title and company, and keeps the new version under mine', async ({ page, errors }) => {
  const answer = 'My name is Maria Lopez and I live in Fresno, CA. I have worked a register for two years at Corner Store and I like helping people.';
  await start(page, data({
    jobs: [job({ notes: 'Ask for Dana', posting: 'Nights and weekends.', practice: { 'g-about': { answer, notes: 'private note' } } }), job({ id: 'j2', company: 'Other Co', role: 'Driver', status: 'applied' })],
    settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: false },
  }));
  const calls = await fakeBrain(page, 'I am [my name], a reliable cashier with two years at a register who likes helping people.');
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await page.getByRole('button', { name: /Tell me about yourself\./ }).click();
  await page.getByRole('button', { name: /Tighten my answer with AI/ }).click();

  const sheet = page.locator('.sheet');
  await expect(sheet.getByText('This sends your practice answer, with the job title and the company, to the Victis server')).toBeVisible();
  expect(calls).toEqual([]);
  await sheet.getByRole('button', { name: 'OK, go ahead' }).click();
  await expect(sheet.getByText("Here's a version")).toBeVisible();

  expect(calls.map((c) => c.url)).toEqual(['/ai/job.write']);
  expect(calls[0].auth).toBe('Key vk_testkey123456');
  expect(calls[0].body).toEqual({
    input: {
      task: 'polish', kind: 'summary', role: 'Cashier', company: 'Fresh Market',
      text: 'My name is [my name] and I live in [my city]. I have worked a register for two years at Corner Store and I like helping people.',
    },
    teachChoice: true,
  });
  const sent = JSON.stringify(calls[0].body);
  for (const secret of ['Maria', 'Lopez', 'Fresno', '555-123-4567', 'maria@example.com', 'Ask for Dana', 'private note', 'Nights and weekends', 'Other Co']) expect(sent).not.toContain(secret);

  await expect(sheet.getByText('I am Maria Lopez, a reliable cashier with two years at a register who likes helping people.')).toBeVisible();
  await sheet.getByRole('button', { name: 'Save this' }).click();
  await expect(page.locator('#p-tight')).toHaveText('I am Maria Lopez, a reliable cashier with two years at a register who likes helping people.');
  await expect(page.getByLabel('My answer')).toHaveValue(answer);
  await settle(page);
  const d = await stored(page);
  expect(d.jobs[0].practice['g-about']).toMatchObject({ answer, tight: 'I am Maria Lopez, a reliable cashier with two years at a register who likes helping people.' });
  expect(d.settings.balance).toBe(499300);
  expect(errors).toEqual([]);
});

test('"Don\'t save" leaves the practice as it was, and Help teach the Victis AI off means no teach flag', async ({ page }) => {
  const answer = 'I have worked a register for two years and I like helping people find what they need.';
  await start(page, data({ jobs: [job({ practice: { 'g-hire': { answer } } })], settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true } }));
  const calls = await fakeBrain(page, 'A tighter one.');
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await page.getByRole('button', { name: 'Why should we hire you?' }).click();
  await page.getByRole('button', { name: /Tighten my answer with AI/ }).click();
  await page.locator('.sheet').getByRole('button', { name: "Don't save" }).click();
  await settle(page);
  expect(calls).toHaveLength(1);
  expect(calls[0].body.teach).toBeUndefined();
  expect((await stored(page)).jobs[0].practice['g-hire'].tight).toBe('');
});

test('a short answer is not sent to the writing helper', async ({ page }) => {
  await start(page, data({ jobs: [job({ practice: { 'g-about': { answer: 'I work hard.' } } })], settings: { template: 'clear', aiKey: 'vk_testkey123456', balance: 500000, aiOk: true } }));
  const calls = await fakeBrain(page, 'x');
  await page.getByRole('button', { name: /Fresh Market/ }).first().click();
  await page.getByRole('button', { name: 'Practice interview questions' }).click();
  await page.getByRole('button', { name: /Tell me about yourself\./ }).click();
  await page.getByRole('button', { name: /Tighten my answer with AI/ }).click();
  await expect(page.getByText('Write your answer first, a few sentences.')).toBeVisible();
  expect(calls).toEqual([]);
});
