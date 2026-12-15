const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, credentialChoices } = require('../gdl-engine-v2');

const permit = { functionalIntake: true, dob: '2010-01-06', asof: '2026-08-30',
  credential: 'Instruction Permit', credentialIssue: '2026-01-06', credentialExpiry: '2027-01-06',
  credentialValidity: 'valid', outstandingRetest: 'No', activeLoss: 'No', trafficHistory: 'No',
  alcoholHistory: 'No', permitHistoryBasis: 'first' };

test('UX01 projects Intermediate with a date and unverified training', () => {
  // The applicant turned 16 on January 6 and day 182 was July 7.
  const result = buildEligibility({ ...permit, projectionMode: true });
  assert.equal(result.intermediate.dateISO, '2026-08-30');
  assert.equal(result.intermediate.state, 'conditional');
  assert.equal(result.applicantFacts.permitHistory.supervisedHoursComplete, null);
  assert.equal(result.intermediate.requirements.find(r => r.id === 'INTERMEDIATE-40-HOURS').status, 'pending');
});

test('UX01 preserves full-evidence validation and completed training', () => {
  assert.equal(buildEligibility(permit).canCalculate, false);
  assert.equal(buildEligibility({ ...permit, hours40: 'Yes', night10: 'Yes' }).intermediate.state, 'eligible');
});

test('UX01 keeps both Full credential types available after the 21st licensing anniversary', () => {
  // A February 29 birth reaches 21 on March 1, 2029.
  assert.equal(credentialChoices('2008-02-29', '2029-02-28').includes('Full License — 21 & Over'), false);
  assert.equal(credentialChoices('2008-02-29', '2029-03-01').includes('Full License — 21 & Over'), true);
  assert.equal(credentialChoices('2008-02-29', '2029-03-01').includes('Full License'), true);
});

test('UX01 uses the exact 30-day window for an Under-21 Full credential', () => {
  assert.equal(credentialChoices('2009-02-10', '2027-01-10').includes('Full License'), false);
  assert.equal(credentialChoices('2009-02-10', '2027-01-11').includes('Full License'), true);
});

test('UX01 keeps an RDP reported in lieu of suspension separate from credential return', () => {
  const result = buildEligibility({ ...permit, projectionMode: true, dob: '2007-02-15',
    credential: 'Intermediate License', activeLoss: 'Yes', lossStatus: 'suspended',
    suspensionRecordType: 'restricted_in_lieu', restoreDate: '2026-09-01' });
  assert.equal(result.applicantStatus.primary, 'Not fully reinstated');
  assert.equal(result.transactions.credentialReturn.state, 'review');
  assert.equal(result.transactions.credentialReturn.dateISO, null);
});

test('R2 overlapping completed suspensions subtract the interrupted days once', () => {
  const drivingLossPeriods = [
    { type: 'suspension', startDate: '2026-02-10', restorationDate: '2026-02-20' },
    { type: 'suspension', startDate: '2026-02-01', restorationDate: '2026-02-15' }
  ];
  // The day-182 threshold of July 7 shifts by February 1 through 19.
  const inputs = { ...permit, projectionMode: true, asof: '2026-07-20' };
  for (const rows of [drivingLossPeriods, drivingLossPeriods.toReversed()]) {
    const result = buildEligibility({ ...inputs, drivingLossPeriods: rows });
    assert.equal(result.intermediate.dateISO, '2026-07-26');
    assert.equal(result.applicantFacts.privilege.actualReinstatementDate, '2026-02-20');
  }
  assert.equal(buildEligibility({ ...inputs, drivingLossPeriods: [...drivingLossPeriods, drivingLossPeriods[0]] }).canCalculate, false);
});

test('R2 a later chemical refusal cannot clear an earlier standard revocation', () => {
  const inputs = { ...permit, credential: 'Nondriver ID', priorHeld: 'No', activeLoss: 'Yes',
    lossStatus: 'revoked', projectionMode: true, drivingLossPeriods: [
      { type: 'revocation', chemicalRefusal: 'No', startDate: '2026-03-01', restorationDate: '2026-04-01' },
      { type: 'revocation', chemicalRefusal: 'Yes', startDate: '2026-08-01', restorationDate: '2026-09-10', projected: true }
    ] };
  const result = buildEligibility(inputs);
  assert.equal(result.canCalculate, true);
  assert.equal(result.applicantFacts.privilege.expectedReinstatementDate, '2026-09-10');
  assert.equal(result.applicantFacts.privilege.actualReinstatementDate, '2026-04-01');
  assert.equal(result.baseline.retestingRequired, true);
  assert.equal(buildEligibility({ ...inputs, drivingLossPeriods: inputs.drivingLossPeriods.slice(1) }).baseline.retestingRequired, false);
});

test('R2 verified Full issuance after reinstatement can satisfy an earlier standard revocation', () => {
  const inputs = { ...permit, dob: '2005-08-01', credential: 'Full License',
    credentialIssue: '2026-08-10', credentialExpiry: '2029-08-10', projectionMode: true,
    drivingLossPeriods: [{ type: 'revocation', chemicalRefusal: 'No',
      startDate: '2026-03-01', restorationDate: '2026-04-01' }] };
  const result = buildEligibility(inputs);
  assert.equal(result.canCalculate, true);
  assert.equal(result.baseline.retestingRequired, false);
  assert.equal(result.applicantStatus.credentialStatus, 'valid');
});
