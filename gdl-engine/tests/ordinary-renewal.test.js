const test = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

const base = {
  dob: '2008-08-12', asof: '2026-12-08', status: 'none',
  credential: 'Intermediate License', credentialIssue: '2024-08-12',
  credentialExpiry: '2027-01-08', ordinaryRenewalConfirmed: 'Yes', outstandingRetest: 'No',
  trafficHistory: 'No', alcoholHistory: 'No'
};
const traffic = { trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-10-10' };
const alcohol = { alcoholHistory: 'Yes', alcoholDate: '2026-09-20' };

function calculate(overrides) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return { result, renewal: result.transactions.ordinaryRenewal };
}

for (const [label, history] of [['traffic', traffic], ['alcohol', alcohol], ['overlapping', { ...traffic, ...alcohol }]]) {
  test(`P01: ordinary Intermediate renewal with outstanding ${label} lookbacks`, () => {
    const { renewal } = calculate(history);
    assert.equal(renewal.state, 'eligible');
    assert.equal(renewal.dateISO, '2026-12-08');
    assert.equal(renewal.gdlLookbacks, 'not_applicable');
  });
}

test('P01: a credential expired within 184 days can renew without being valid for driving', () => {
  const { result, renewal } = calculate({ ...traffic, credentialExpiry: '2026-10-08' });
  assert.equal(renewal.state, 'eligible');
  assert.equal(renewal.effectiveExpirationDate, '2026-10-08');
  assert.notEqual(result.intermediate.state, 'current');
});

test('P01: day 184 on Sunday rolls to Monday, then reapplication is required', () => {
  // June 5 + 184 days is Sunday December 6, 2026.
  const input = { credentialExpiry: '2026-06-05', ...traffic };
  const { renewal } = calculate({ ...input, asof: '2026-12-07' });
  assert.equal(renewal.deadline, '2026-12-07');
  assert.equal(renewal.state, 'eligible');
  assert.equal(calculate(input).renewal.state, 'reapplication_required');
  assert.equal(calculate(input).renewal.reason, 'renewal_deadline_passed');
});

test('P01: observed holiday extends the inclusive renewal deadline', () => {
  // June 30 + 184 days is Saturday December 31, 2022. New Year’s Day
  // is Sunday, observed Monday. Tuesday January 3 is the next working day.
  const { renewal } = calculate({
    dob: '2004-04-01', asof: '2023-01-03', credentialIssue: '2022-04-01',
    credentialExpiry: '2022-06-30'
  });
  assert.equal(renewal.deadline, '2023-01-03');
  assert.equal(renewal.state, 'eligible');
});

test('P01: early renewal opens exactly 184 days before printed expiration', () => {
  const input = { asof: '2025-12-08', credentialExpiry: '2026-07-01' };
  assert.equal(calculate(input).renewal.state, 'future');
  assert.equal(calculate(input).renewal.dateISO, '2025-12-29');
  assert.equal(calculate({ ...input, asof: '2025-12-29' }).renewal.state, 'eligible');
});

test('P01: the five-business-day Intermediate driving validity extension remains separate', () => {
  // Saturday December 5 expiry extends through Friday December 11.
  const { result, renewal } = calculate({ credentialExpiry: '2026-12-05' });
  assert.equal(result.intermediate.state, 'current');
  assert.equal(renewal.effectiveExpirationDate, '2026-12-11');
  assert.notEqual(renewal.deadline, renewal.effectiveExpirationDate);
});

test('P01: ordinary Under-21 Full renewal bypasses both lookbacks', () => {
  const { renewal } = calculate({
    ...traffic, ...alcohol, credential: 'Full License', credentialIssue: '2026-08-12'
  });
  assert.equal(renewal.credentialType, 'Full License');
  assert.equal(renewal.state, 'eligible');
  assert.equal(renewal.gdlLookbacks, 'not_applicable');
});

test('P01: an independent complete retest overrides an otherwise open renewal window', () => {
  const { renewal } = calculate({ outstandingRetest: 'Yes' });
  assert.equal(renewal.state, 'reapplication_required');
  assert.equal(renewal.reason, 'outstanding_retest');
  assert.equal(renewal.dateISO, null);
  const revoked = calculate({ status: 'revoked', chemicalRefusal: 'No', restoreDate: '2027-01-01' }).renewal;
  assert.equal(revoked.state, 'reapplication_required');
  assert.equal(revoked.reason, 'nonchemical_revocation_retest');
});

test('P01: invalidation and unresolved return or retest remain review states', () => {
  for (const evidence of [
    { credentialValidity: 'invalid' },
    { outstandingRetest: '', actualReinstatementDate: '2026-12-01' },
    { ordinaryRenewalConfirmed: '' }
  ]) {
    const { renewal } = calculate(evidence);
    assert.equal(renewal.state, 'review');
    assert.equal(renewal.dateISO, null);
  }
  assert.equal(calculate({ status: 'suspended', restoreDate: '2027-01-01' }).renewal.state, 'blocked');
});

test('P01: Intermediate renewal does not clear Full graduation lookbacks', () => {
  const { result, renewal } = calculate({ ...traffic, ...alcohol });
  assert.equal(renewal.state, 'eligible');
  // The later Full traffic anniversary is October 10, 2027. Graduation
  // is still unavailable now and starts the next day, before age 21.
  assert.equal(result.full.state, 'future');
  assert.equal(result.full.dateISO, '2027-10-11');
});

test('P01: confirmed Nondriver ID reapplication retains the synthetic regression milestones', () => {
  const { result, renewal } = calculate({
    dob: '2006-06-23', credential: 'Nondriver ID', credentialIssue: '2026-07-17',
    credentialExpiry: '2029-07-17', priorHeld: 'Yes', priorCredentialType: 'Full License',
    priorCredentialIssue: '2025-07-11', priorLicenseExpiry: '2027-06-23',
    permitCompletion: 'Yes', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-13'
  });
  assert.equal(renewal.state, 'review');
  assert.equal(renewal.dateISO, null);
  assert.equal(result.calculationFacts.retestingRequired, true);
  assert.equal(result.permit.dateISO, '2026-12-08');
  assert.equal(result.intermediate.state, 'future');
  assert.equal(result.intermediate.dateISO, '2027-03-14');
  assert.equal(result.full.dateISO, '2027-06-23');
});
