const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

const base = {
  dob: '2007-01-15', asof: '2026-12-08', activeLoss: 'No',
  credential: 'Intermediate License', credentialIssue: '2025-02-01',
  credentialExpiry: '2026-10-08', outstandingRetest: 'No',
  ordinaryRenewalConfirmed: 'Yes', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-13',
  alcoholHistory: 'No'
};

test('ordinary renewal is the next action while Full graduation keeps its lookback', () => {
  const result = buildEligibility(base);
  const { next, intermediate, earliestFull } = result.presentation;
  assert.equal(next.nextLabel, 'Renew Intermediate License');
  assert.equal(intermediate.dateISO, '2026-12-08');
  assert.equal(intermediate.controllingDate.getTime(), intermediate.date.getTime());
  assert.equal(intermediate.examAssessment, null);
  assert.equal(intermediate.requirements[0].status, 'not_applicable');
  assert.equal(earliestFull.dateISO, '2027-09-14');
  assert.equal(earliestFull.requirements.some(item => item.id === 'FULL-TRAFFIC-LOOKBACK'), true);
});

test('projected return shares its reinstatement condition across milestone and next action', () => {
  const result = buildEligibility({
    ...base, activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2026-12-09',
    credentialExpiry: '2027-01-15', credentialValidity: 'withheld'
  });
  const { next, intermediate } = result.presentation;
  assert.equal(next, intermediate);
  assert.equal(intermediate.state, 'conditional');
  assert.equal(intermediate.actionLabel, 'Conditional return');
  assert.equal(intermediate.dateISO, '2026-12-09');
  assert.ok(intermediate.requirements.some(item => item.id === 'TRANSACTION-REINSTATEMENT'));
});

test('an unresolved return does not reuse a contradictory legacy issuance milestone', () => {
  const result = buildEligibility({
    ...base, activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2026-12-09',
    credentialExpiry: '2027-01-15', outstandingRetest: ''
  });
  assert.equal(result.transactions.credentialReturn.state, 'review');
  assert.equal(result.presentation.intermediate.state, 'blocked');
  assert.equal(result.presentation.intermediate.dateISO, null);
  assert.equal(result.presentation.intermediate.controllingDate, null);
  assert.equal(result.presentation.earliestFull.dateISO, '2027-09-14');
});

test('an expired Intermediate renewal does not label a separate adult Full application as graduation', () => {
  const { presentation } = buildEligibility(base);
  assert.equal(presentation.earliestFull.nextLabel, 'Apply for Full License (Under 21)');
});

test('a currently valid Full license renewal is a separate action with no new Full eligibility date', () => {
  const { presentation } = buildEligibility({ ...base, credential: 'Full License',
    credentialIssue: '2025-02-01', credentialExpiry: '2027-01-15', credentialValidity: 'valid' });
  assert.equal(presentation.full.state, 'current');
  assert.equal(presentation.next.nextLabel, 'Renew Full License');
  assert.equal(presentation.earliestFull, null);
});

test('a future renewal action explains that its window has yet to open', () => {
  const { presentation } = buildEligibility({ ...base, credential: 'Full License',
    credentialIssue: '2025-02-01', credentialExpiry: '2027-09-01', credentialValidity: 'valid' });
  assert.equal(presentation.next.actionLabel, 'Renewal window opens');
  assert.match(presentation.next.reason, /^When the renewal window opens/);
});

test('a held valid credential and its renewal action retain distinct dates', () => {
  const result = buildEligibility({ ...base, credentialExpiry: '2027-01-15', credentialValidity: 'valid' });
  assert.equal(result.presentation.intermediate.state, 'current');
  assert.equal(result.presentation.intermediate.dateISO, '2025-02-01');
  assert.equal(result.presentation.next.dateISO, '2026-12-08');
  assert.equal(result.presentation.next.transactionType, 'ordinary_renewal');
});

test('a confirmed concurrent permit is presented as held alongside a Nondriver ID', () => {
  const result = buildEligibility({ ...base, credential: 'Nondriver ID', credentialIssue: '2026-07-17',
    credentialExpiry: '2029-07-17', priorHeld: 'Yes', priorCredentialType: 'Instruction Permit',
    priorCredentialIssue: '2025-02-01', priorLicenseExpiry: '2027-01-15', concurrentPermitValid: 'Yes',
    hours40: 'Yes', night10: 'Yes' });
  assert.equal(result.applicantStatus.primary, 'Valid');
  assert.equal(result.presentation.permit.state, 'current');
  assert.equal(result.presentation.permit.dateISO, '2025-02-01');
});
