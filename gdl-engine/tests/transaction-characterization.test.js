const test = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

// Synthetic cases for confirmed paths. Transaction decisions that still need
// DOR clarification are recorded in ELIGIBILITY_DECISIONS.md.
const base = {
  dob: '2006-08-10',
  asof: '2026-12-08',
  trafficHistory: 'No',
  alcoholHistory: 'No',
  status: 'none'
};

test('earliest credential and earliest Full License are distinct after confirmed retest', () => {
  const result = buildEligibility({
    ...base,
    credential: 'Full License',
    credentialIssue: '2025-09-01',
    credentialExpiry: '2027-08-10',
    status: 'revoked',
    chemicalRefusal: 'No',
    restoreDate: '2027-01-05',
    trafficHistory: 'Yes',
    trafficDate: '2026-11-12'
  });
  assert.equal(result.canCalculate, true);
  // The permit can be pursued at projected restoration. The six-month
  // anniversary falls on May 12; the Full traffic gate extends past age 21.
  assert.equal(result.next.baselineName, 'Instruction Permit');
  assert.equal(result.next.dateISO, '2027-01-05');
  assert.equal(result.intermediate.dateISO, '2027-05-13');
  assert.equal(result.full.dateISO, '2027-08-10');
  assert.equal(result.calculationFacts.projectedRestore, true);
  assert.equal(result.calculationFacts.retestingRequired, true);
});

test('age 21 removes GDL lookbacks while projected reinstatement and retest remain', () => {
  const result = buildEligibility({
    ...base,
    dob: '2005-12-08',
    credential: 'Full License',
    credentialIssue: '2024-12-20',
    credentialExpiry: '2028-12-08',
    status: 'revoked',
    chemicalRefusal: 'No',
    restoreDate: '2026-12-08',
    trafficHistory: '',
    alcoholHistory: ''
  });
  assert.equal(result.canCalculate, true);
  assert.equal(result.full.dateISO, '2026-12-08');
  assert.equal(result.full.state, 'conditional');
  assert.equal(result.intermediate.state, 'not-applicable');
  assert.equal(result.calculationFacts.retestingRequired, true);
  assert.equal(result.full.requirements.find(req => req.id === 'DRIVING-PRIVILEGE-REINSTATEMENT').status, 'pending');
});
