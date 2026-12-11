const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

const base = { dob: '2007-01-15', asof: '2026-12-08', activeLoss: 'No',
  credential: 'None', trafficHistory: 'No', alcoholHistory: 'Yes' };
const event = (type, dates, disposition = 'applicable') => ({ type, disposition, ...dates });
function calculate(extra) {
  const result = buildEligibility({ ...base, ...extra });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P07 administrative effective dates control after a hearing or delayed notice', () => {
  for (const type of ['administrative_suspension', 'administrative_revocation']) {
    const result = calculate({ alcoholEvents: [event(type, { arrestDate: '2026-05-20', noticeDate: '2026-06-02',
      hearingDate: '2026-07-21', effectiveDate: '2026-08-15' })] });
    assert.equal(result.calculationFacts.alcoholEventDate, '2026-08-15');
    assert.equal(result.full.dateISO, '2027-08-16');
    assert.equal(result.intermediate.dateISO, '2027-08-16');
  }
});

test('P07 chemical refusal uses the effective revocation date and keeps reinstatement independent', () => {
  const record = { activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'Yes', restoreDate: '2027-08-16',
    alcoholEvents: [event('chemical_refusal', { effectiveDate: '2026-08-16', arrestDate: '2026-07-01' })] };
  const result = calculate(record);
  assert.equal(result.full.dateISO, '2027-08-17');
  assert.equal(result.calculationFacts.reinstatementBase, '2027-08-16');
  assert.equal(result.calculationFacts.retestingRequired, false);
  const later = calculate({ ...record, restoreDate: '2027-09-01' });
  assert.equal(later.full.dateISO, '2027-09-01');
  assert.equal(later.calculationFacts.alcoholClearanceDate, '2027-08-17');
});

test('P07 alcohol and drug-impaired convictions use conviction dates', () => {
  for (const type of ['alcohol_conviction', 'drug_impaired_conviction']) {
    const result = calculate({ alcoholEvents: [event(type, { convictionDate: '2026-06-10', offenseDate: '2026-04-01' })] });
    assert.equal(result.full.dateISO, '2027-06-11');
  }
});

test('P07 separate contacts use the most recent applicable date once', () => {
  const latest = event('alcohol_conviction', { convictionDate: '2026-10-15' });
  const result = calculate({ alcoholEvents: [latest, event('administrative_suspension', { effectiveDate: '2026-02-10' }), latest] });
  assert.equal(result.full.dateISO, '2027-10-16');
});

test('P07 same-incident qualifying actions use the latest applicable controlling date', () => {
  const actions = [
    event('administrative_suspension', { incidentId: 'synthetic-1', effectiveDate: '2026-09-16' }),
    event('alcohol_conviction', { incidentId: 'synthetic-1', convictionDate: '2026-11-10' })
  ];
  const unresolved = calculate({ alcoholEvents: actions });
  assert.equal(unresolved.calculationFacts.alcoholEventDate, '2026-11-10');
  assert.equal(unresolved.transactions.recordReview.full, false);
  assert.equal(unresolved.full.dateISO, '2027-11-11');
  assert.ok(unresolved.permit.dateISO);
  assert.equal(calculate({ alcoholEvents: actions, alcoholDate: '2026-09-16' }).full.dateISO, '2027-11-11');
  assert.equal(calculate({ alcoholEvents: actions, alcoholDate: '2026-11-10' }).full.dateISO, '2027-11-11');
  const later = calculate({ alcoholEvents: actions, activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2027-12-15' });
  assert.equal(later.full.dateISO, '2027-12-15');
  assert.equal(later.transactions.recordReview.full, false);
});

test('P07 excluded actions leave other qualifying actions intact even from one incident', () => {
  const administrative = event('administrative_revocation', { incidentId: 'same', effectiveDate: '2026-09-16' });
  const conviction = event('alcohol_conviction', { incidentId: 'same', convictionDate: '2026-11-10' });
  const withoutConviction = calculate({ alcoholEvents: [administrative, { ...conviction, disposition: 'inapplicable' }] });
  assert.equal(withoutConviction.full.dateISO, '2027-09-17');
  const withoutAdministrative = calculate({ alcoholEvents: [{ ...administrative, disposition: 'removed' }, conviction] });
  assert.equal(withoutAdministrative.full.dateISO, '2027-11-11');
  assert.equal(calculate({ alcoholEvents: [{ ...administrative, disposition: 'removed' }] }).full.dateISO, '2026-12-08');
});

test('P07 other offenses and restricted-privilege actions require applicable confirmation', () => {
  const other = event('other', { controllingDate: '2026-10-01', description: 'Minor in Possession' });
  assert.equal(calculate({ alcoholEvents: [other] }).full.dateISO, '2027-10-02');
  assert.equal(calculate({ alcoholEvents: [{ ...other, disposition: 'inapplicable' }] }).full.dateISO, '2026-12-08');
  const restricted = event('restricted_privilege', { effectiveDate: '2026-07-01' });
  const review = calculate({ alcoholEvents: [restricted] });
  assert.equal(review.transactions.recordReview.full, true);
  const confirmed = calculate({ alcoholEvents: [{ ...restricted, controllingDate: '2026-08-12' }] });
  assert.equal(confirmed.full.dateISO, '2027-08-13');
  assert.equal(confirmed.applicantFacts.privilege.actualReinstatementDate, null);
  const current = calculate({ alcoholEvents: [{ ...restricted, controllingDate: '2026-08-12' }],
    restrictedPrivilegeCurrent: 'Yes' });
  assert.equal(current.applicantStatus.primary, 'Not determined');
  assert.ok(current.applicantFacts.privilege.restrictedPrivilegeReported);
  assert.equal(current.full.dateISO, null);
});

test('P07 preserves the next-day convention, independent age 21, renewal and return', () => {
  const anniversary = calculate({ alcoholDate: '2025-12-08' });
  assert.equal(anniversary.full.dateISO, '2026-12-09');
  assert.equal(calculate({ alcoholDate: '2025-12-08', asof: '2026-12-09' }).full.state, 'eligible');
  assert.equal(calculate({ alcoholDate: '2026-11-02', dob: '2006-06-01' }).full.dateISO, '2027-06-01');
  const license = { dob: '2009-01-07', credential: 'Intermediate License', credentialIssue: '2025-11-08',
    credentialExpiry: '2027-01-07', outstandingRetest: 'No', alcoholDate: '2026-08-15' };
  const renewal = calculate({ ...license, credentialValidity: 'valid', ordinaryRenewalConfirmed: 'Yes' });
  assert.equal(renewal.transactions.ordinaryRenewal.state, 'eligible');
  const returned = calculate({ ...license, credentialValidity: 'withheld',
    actualReinstatementDate: '2026-12-08', reinstatementFrom: 'suspension' });
  assert.equal(returned.transactions.credentialReturn.state, 'eligible');
  assert.equal(returned.transactions.earlyGraduation, null);
  assert.equal(returned.full.dateISO, '2027-08-16');
  const unconfirmed = calculate({ ...license, credentialValidity: 'withheld', alcoholDate: null,
    actualReinstatementDate: '2026-12-08', reinstatementFrom: 'suspension' });
  assert.equal(unconfirmed.presentation.intermediate.transactionType, 'credential_return');
  assert.equal(unconfirmed.transactions.recordReview.full, true);
});

test('P07 unresolved traffic classification is scoped to Intermediate and can be immaterial', () => {
  const traffic = { trafficHistory: 'Yes', trafficDate: '2026-10-15', trafficClassificationReview: 'Yes',
    alcoholHistory: 'No' };
  const unresolved = calculate(traffic);
  assert.equal(unresolved.intermediate.state, 'blocked');
  assert.equal(unresolved.full.dateISO, '2027-10-16');
  const confirmed = calculate({ ...traffic, nonalcoholicTrafficDate: '2026-07-01' });
  assert.equal(confirmed.intermediate.dateISO, '2027-01-02');
  assert.equal(confirmed.full.dateISO, '2027-10-16');
  const immaterial = calculate({ ...traffic, activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2027-05-01' });
  assert.equal(immaterial.intermediate.dateISO, '2027-05-01');
  assert.equal(immaterial.transactions.recordReview.intermediate, false);
});

test('P07 missing required controlling evidence leaves independent permit and age-21 paths available', () => {
  const result = calculate({ dob: '2006-03-15' });
  assert.equal(result.intermediate.state, 'blocked');
  assert.equal(result.full.dateISO, '2027-03-15');
  assert.ok(result.permit.dateISO);
  assert.ok(result.validation.recordErrors.some(error => error.field === 'alcoholDate'));
  assert.equal(calculate({ ...base, alcoholHistory: 'No', alcoholDate: '2026-11-02' }).full.dateISO, '2026-12-08');
});

test('P07 alcohol clearance can prevent otherwise supported P06 early graduation', () => {
  const learner = { dob: '2009-01-07', credential: 'Instruction Permit', credentialIssue: '2026-06-09',
    credentialExpiry: '2027-06-09', credentialValidity: 'valid', outstandingRetest: 'No',
    permitHistoryBasis: 'first', hours40: 'Yes', night10: 'Yes' };
  assert.equal(calculate({ ...learner, alcoholHistory: 'No' }).transactions.earlyGraduation.dateISO, '2026-12-08');
  const outstanding = calculate({ ...learner, alcoholDate: '2026-02-10' });
  assert.equal(outstanding.transactions.earlyGraduation, null);
  assert.equal(outstanding.full.dateISO, '2027-02-11');
});

test('P07 hides GDL history only after the record-independent transaction is supported', () => {
  const held = { functionalIntake: true, credential: 'Full License', credentialIssue: '2025-03-01',
    credentialExpiry: '2028-01-15', credentialValidity: 'valid', outstandingRetest: 'No', trafficHistory: '', alcoholHistory: '' };
  const current = calculate(held);
  assert.equal(current.full.state, 'current');
  assert.ok(!current.validation.applicableFields.includes('alcoholHistory'));
  const renewable = calculate({ ...held, credentialExpiry: '2026-10-01', ordinaryRenewalConfirmed: 'Yes' });
  assert.equal(renewable.transactions.ordinaryRenewal.state, 'eligible');
  assert.ok(!renewable.validation.applicableFields.includes('trafficHistory'));
  const unconfirmed = buildEligibility({ ...base, ...held, credentialExpiry: '2026-10-01', ordinaryRenewalConfirmed: '' });
  assert.ok(unconfirmed.validation.applicableFields.includes('alcoholHistory'));
  const age21 = calculate({ dob: '2005-12-21', activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2026-12-21',
    trafficHistory: '', alcoholHistory: '' });
  assert.equal(age21.full.dateISO, '2026-12-21');
  assert.ok(!age21.validation.applicableFields.includes('alcoholHistory'));
  assert.equal(age21.calculationFacts.projectedRestore, true);
});
