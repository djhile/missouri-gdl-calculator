const test = require('node:test');
const assert = require('node:assert/strict');
const { buildRoadmap, lookbackEligibilityDate, addMonths, addDays, addYears, ageAt } = require('../gdl-engine');

const d = value => value ? new Date(`${value}T00:00:00`) : null;
const iso = value => value ? value.toISOString().slice(0, 10) : null;
const baseInput = overrides => ({
  dob: d('2000-01-01'),
  asof: d('2026-12-07'),
  credential: 'None',
  status: 'eligible',
  restoreDate: null,
  chemicalRefusal: '',
  credentialExpiry: null,
  priorCredentialType: '',
  priorLicenseExpiry: null,
  permitDate: null,
  priorCredentialIssue: null,
  hours40: 'No',
  night10: 'No',
  trafficDate: null,
  alcoholDate: null,
  ...overrides
});

test('calendar arithmetic clamps month-end and leap-day dates', () => {
  assert.equal(iso(addMonths(d('2026-01-31'), 1)), '2026-02-28');
  assert.equal(iso(addMonths(d('2024-01-31'), 1)), '2024-02-29');
  assert.equal(iso(addYears(d('2024-02-29'), 1)), '2025-02-28');
  assert.equal(iso(addDays(d('2026-01-01'), 182)), '2026-07-02');
});

test('ageAt counts a birthday only when the date has arrived', () => {
  assert.equal(ageAt(d('2008-06-14'), d('2026-06-13')), 17);
  assert.equal(ageAt(d('2008-06-14'), d('2026-06-14')), 18);
});

test('reapplication scenario baseline: Intermediate follows six-month traffic lookback; age-21 full route is projected', () => {
  const result = buildRoadmap(baseInput({
    dob: d('2006-06-23'),
    asof: d('2026-11-05'),
    credential: 'Nondriver ID',
    credentialExpiry: d('2029-07-17'),
    priorCredentialType: 'Intermediate License',
    priorLicenseExpiry: d('2029-10-05'),
    trafficDate: d('2026-09-13')
  }));
  assert.equal(iso(result.intermediate.date), '2027-03-14');
  assert.equal(result.intermediate.state, 'future');
  assert.equal(iso(result.full.date), '2027-06-23');
  assert.equal(result.full.state, 'future');
});

test('nonchemical revocation scenario baseline: permit after reinstatement, Intermediate after alcohol lookback', () => {
  const result = buildRoadmap(baseInput({
    dob: d('2010-10-05'),
    asof: d('2026-11-05'),
    credential: 'Intermediate License',
    credentialIssue: d('2026-10-05'),
    credentialExpiry: d('2029-10-05'),
    status: 'revoked',
    restoreDate: d('2027-10-01'),
    chemicalRefusal: 'No',
    alcoholDate: d('2026-11-02')
  }));
  assert.equal(iso(result.permit.date), '2027-10-01');
  assert.equal(iso(result.intermediate.date), '2027-11-03');
  assert.equal(result.retestingRequired, true);
  // A revoked Intermediate does not establish a valid credential for early graduation.
  assert.equal(iso(result.full.date), '2028-10-05');
});

test('first-time age-15 baseline retains a conditional traditional path and the supported adult date', () => {
  const result = buildRoadmap(baseInput({
    dob: d('2011-01-01'),
    asof: d('2026-12-07')
  }));
  assert.equal(iso(result.permit.date), '2026-12-07');
  assert.equal(result.permit.state, 'eligible');
  assert.equal(iso(result.intermediate.date), '2029-01-01');
  assert.equal(result.intermediate.state, 'future');
  assert.deepEqual(result.traditionalIntermediate, { state: 'conditional', date: null });
});

test('baseline full-license calculation does not treat age 18 as clearing an active lookback', () => {
  const result = buildRoadmap(baseInput({
    dob: d('2009-01-01'),
    asof: d('2026-12-07'),
    credential: 'Intermediate License',
    credentialExpiry: d('2027-12-31'),
    trafficDate: d('2026-06-15'),
    alcoholDate: d('2026-06-01')
  }));
  assert.equal(iso(result.full.date), '2027-06-16');
  assert.match(result.full.reason, /record-lookback/);
});

// Explicit owner-confirmed boundary: eligibility starts the day after the calendar anniversary.
test('lookback eligibility adds exactly one calendar day, including month-end and leap-year cases', () => {
  assert.equal(iso(lookbackEligibilityDate(d('2026-09-13'),6)), '2027-03-14');
  assert.equal(iso(lookbackEligibilityDate(d('2026-11-02'),12)), '2027-11-03');
  assert.equal(iso(lookbackEligibilityDate(d('2024-02-29'),12)), '2025-03-01');
  assert.equal(iso(lookbackEligibilityDate(d('2026-08-31'),6)), '2027-03-01');
});
