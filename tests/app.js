// Helpers shared by Job Hunt Life's tests.
const { expect, seedStorage, openApp } = require('./fixtures');

const KEY = 'jobHuntLife.v1';

function ymd(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const PROFILE = {
  name: 'Maria Lopez', phone: '555-123-4567', email: 'maria@example.com', city: 'Fresno, CA',
  headline: 'Warehouse associate', summary: 'Reliable and always on time.',
  jobs: [{ title: 'Cashier', employer: 'Corner Store', city: 'Fresno', start: '2023-03', end: '', current: true, duties: 'Ran the register\nStocked shelves' }],
  skills: ['Customer service', 'Cash handling'], certs: ['Food handler card'],
  education: [{ school: 'Roosevelt High', what: 'High school diploma', year: '2021' }],
  volunteer: [], languages: 'English and Spanish', references: 'Available on request',
};

function data(extra = {}) {
  return Object.assign({
    v: 1, jobs: [], letters: [], profile: JSON.parse(JSON.stringify(PROFILE)),
    settings: { template: 'clear', aiKey: null, balance: null, aiOk: false },
  }, extra);
}

/** Start the app with `d` saved (or empty storage when d is null). */
async function start(page, d) {
  await seedStorage(page, d ? { [KEY]: d } : {});
  await openApp(page);
}

async function stored(page) {
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
}

function tab(page, name) {
  return page.locator('nav#tabs button', { hasText: name });
}

module.exports = { KEY, ymd, PROFILE, data, start, stored, tab, expect };
