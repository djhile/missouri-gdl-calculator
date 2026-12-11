const test = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');
const { validateApplicantInput } = require('../input-validation');

const base = {
  dob: '2006-06-23', asof: '2026-12-08', credential: 'None', status: 'none',
  trafficHistory: 'No', alcoholHistory: 'No'
};
const full = {
  credential: 'Full License', credentialIssue: '2025-07-11', credentialExpiry: '2026-06-05'
};
const intermediate = {
  credential: 'Intermediate License', credentialIssue: '2024-07-03', credentialExpiry: '2026-12-05'
};
function calculate(overrides) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('A02: Sunday day 184 rolls to Monday, with retest first required Tuesday', () => {
  // June 5 + 184 days = Sunday Dec 6. Monday Dec 7 is the inclusive deadline.
  assert.equal(calculate({ ...full, asof: '2026-12-07' }).baseline.expiredBeyond184, false);
  assert.equal(calculate(full).baseline.expiredBeyond184, true);
});

test('A02: a Sunday holiday moves the deadline past the observed Monday', () => {
  const observed = { ...full, dob: '2000-01-01', credentialIssue: '2022-01-01', credentialExpiry: '2022-06-30' };
  // June 30 + 184 days = Saturday Dec 31. Jan 1 is Sunday; Monday Jan 2
  // is the observed holiday. Tuesday Jan 3 is the first working day.
  assert.equal(calculate({ ...observed, asof: '2023-01-03' }).baseline.expiredBeyond184, false);
  assert.equal(calculate({ ...observed, asof: '2023-01-04' }).baseline.expiredBeyond184, true);
});

test('A09: Intermediate validity includes exactly five business days', () => {
  // Printed expiry Thursday Thanksgiving, Nov 26. Count Fri Nov 27,
  // then Nov 30 through Dec 3. Friday Dec 4 is outside validity.
  const credential = { ...intermediate, credentialExpiry: '2026-11-26' };
  assert.equal(calculate({ ...credential, asof: '2026-12-03' }).intermediate.state, 'current');
  assert.notEqual(calculate({ ...credential, asof: '2026-12-04' }).intermediate.state, 'current');
  assert.equal(calculate(intermediate).intermediate.state, 'current');
  // Monday expiry has no extension.
  assert.notEqual(calculate({ ...intermediate, credentialExpiry: '2026-12-07' }).intermediate.state, 'current');
});

test('A05: a noncommercial permit may be issued after a coexisting Nondriver ID', () => {
  const result = calculate({
    dob: '2010-07-01', credential: 'Nondriver ID',
    credentialIssue: '2025-06-01', credentialExpiry: '2029-06-01',
    priorHeld: 'Yes', priorCredentialType: 'Instruction Permit',
    priorCredentialIssue: '2025-09-01', priorLicenseExpiry: '2027-09-01',
    hours40: 'Yes', night10: 'Yes'
  });
  assert.equal(result.intermediate.state, 'eligible');
});

test('A05/A12: chronology rejects impossible issue dates and future record events', () => {
  const cases = [
    [{ ...full, credentialIssue: '2006-06-13' }, 'credentialIssue', 'before_birth'],
    [{ ...intermediate, credentialIssue: '2022-06-13' }, 'credentialIssue', 'before_minimum_age'],
    [{ credential: 'Nondriver ID', credentialIssue: '2026-07-17', credentialExpiry: '2029-07-17',
      priorHeld: 'Yes', priorCredentialType: 'Full License', priorCredentialIssue: '2026-07-18',
      priorLicenseExpiry: '2027-06-23' }, 'priorCredentialIssue', 'after_nondriver_id'],
    [{ status: 'suspended', restoreDate: '2027-01-01', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-12-09' },
      'trafficDate', 'future_event_date']
  ];
  for (const [input, field, code] of cases) {
    assert.ok(validateApplicantInput({ ...base, ...input }).errors.some(error => error.field === field && error.code === code));
  }
});

test('A07: a projected reinstatement today does not authorize issuance today', () => {
  const result = calculate({ status: 'suspended', restoreDate: '2026-12-08' });
  assert.equal(result.full.dateISO, '2026-12-08');
  assert.equal(result.full.state, 'conditional');
  assert.equal(result.baseline.full.state, 'conditional');
  assert.equal(result.calculationFacts.projectedRestore, true);
});

test('A08/A19: a held Full License has no new lookbacks or fabricated earlier dates', () => {
  const result = calculate({ ...full, credentialExpiry: '2027-06-23', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-13' });
  assert.equal(result.full.state, 'current');
  assert.equal(result.full.dateISO, '2025-07-11');
  assert.equal(result.permit.dateISO, null);
  assert.equal(result.intermediate.dateISO, null);
  assert.equal(result.next, null);
  assert.ok(!result.full.requirements.some(requirement => requirement.id.endsWith('LOOKBACK')));
});

test('A14: the fall DST transition does not add a day to a lookback countdown', () => {
  // Nov 1, 2025 + 12 months + 1 calendar day = Nov 2, 2026.
  const result = calculate({ asof: '2026-10-31', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2025-11-01' });
  const gate = result.full.requirements.find(requirement => requirement.id === 'FULL-TRAFFIC-LOOKBACK');
  assert.equal(result.full.dateISO, '2026-11-02');
  assert.equal(gate.remaining, 2);
});

test('A11: an expired Intermediate cannot supply the pre-18 graduation window', () => {
  const result = calculate({
    ...intermediate, dob: '2009-01-01', credentialIssue: '2025-01-01', credentialExpiry: '2026-12-01'
  });
  assert.equal(result.full.state, 'future');
  assert.equal(result.full.dateISO, '2027-01-01');
});

test('A12: an older reported event is explained and does not hold up issuance', () => {
  const result = calculate({ trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2025-12-01' });
  assert.equal(result.full.state, 'eligible');
  assert.ok(result.notices.some(notice => notice.includes('outside the current 12-month')));
  assert.equal(result.full.requirements.find(requirement => requirement.id === 'FULL-TRAFFIC-LOOKBACK').isControlling, false);
});

test('A17: first-time age-21 applicants still see ordinary examinations', () => {
  const result = calculate({ dob: '2005-12-08', trafficHistory: '', alcoholHistory: '' });
  assert.equal(result.full.dateISO, '2026-12-08');
  assert.equal(result.full.requirements.find(requirement => requirement.id === 'FULL-ADULT-EXAMINATIONS').status, 'review');
});
