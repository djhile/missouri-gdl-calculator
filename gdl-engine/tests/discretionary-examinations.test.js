const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

const base = {
  dob: '2007-01-15', asof: '2026-12-08', activeLoss: 'No',
  credential: 'Full License', credentialIssue: '2025-02-01', credentialExpiry: '2027-01-15',
  credentialValidity: 'valid', outstandingRetest: 'No', ordinaryRenewalConfirmed: 'Yes',
  trafficHistory: 'No', alcoholHistory: 'No'
};
const order = (transaction, credentialType = 'Full License', components = ['written']) => ({
  transaction, credentialType, components, reason: 'Independent DOR examination order'
});
function calculate(overrides) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P05-06: a renewal order requires review while explicitly valid credential stays current', () => {
  const result = calculate({ examinationOrders: [order('ordinary_renewal')], outstandingRetest: 'No' });
  assert.equal(result.transactions.ordinaryRenewal.state, 'review');
  assert.equal(result.transactions.ordinaryRenewal.dateISO, null);
  assert.equal(result.transactions.reapplication, null);
  assert.equal(result.applicantStatus.primary, 'Valid');
  assert.equal(result.full.state, 'current');
});

test('P05-06: reexamination of an existing holder stays separate even with a passing result', () => {
  const result = calculate({ examinationOrders: [order('existing_credential')], writtenExamCompletedDate: '2026-12-01' });
  const [assessment] = result.transactions.independentExaminationReview.orders;
  assert.equal(assessment.results.written.state, 'valid');
  assert.equal(assessment.dateISO, '2026-12-08');
  assert.equal(result.transactions.reapplication, null);
  assert.equal(result.transactions.ordinaryRenewal.state, 'eligible');
  assert.equal(result.applicantStatus.primary, 'Valid');
});

for (const reinstatementFrom of ['suspension', 'chemical_refusal']) {
  test(`P05-06: ${reinstatementFrom} return order requires scope confirmation`, () => {
    const result = calculate({ actualReinstatementDate: '2026-12-01', reinstatementFrom,
      credentialValidity: 'withheld', examinationOrders: [order('credential_return')] });
    assert.equal(result.transactions.credentialReturn.state, 'review');
    assert.equal(result.transactions.credentialReturn.dateISO, null);
    assert.equal(result.transactions.reapplication, null);
  });
}

test('P05-06: multiple orders and an independent confirmed reapplication coexist', () => {
  const result = calculate({ dob: '2003-01-15', actualReinstatementDate: '2026-12-01',
    reinstatementFrom: 'nonchemical_revocation', examinationOrders: [
      order('existing_credential'), order('reapplication', 'Full License', ['skills', 'vision'])
    ] });
  assert.equal(result.transactions.independentExaminationReview.orders.length, 2);
  assert.equal(result.transactions.reapplication.type, 'reapplication');
  assert.equal(result.calculationFacts.retestingRequired, true);
  assert.equal(result.full.dateISO, null);
  assert.equal(result.full.state, 'blocked');
  assert.equal(result.applicantStatus.credentialStatus, 'invalidated');
});

test('P05-06: at age 21 only the independent higher exam blocks Full issuance, not the valid permit', () => {
  const result = calculate({ dob: '2003-01-15', credential: 'Instruction Permit',
    outstandingRetest: '', examinationOrders: [order('issuance', 'Full License', ['skills'])] });
  assert.equal(result.permit.state, 'current');
  assert.equal(result.applicantStatus.primary, 'Valid');
  assert.equal(result.full.state, 'blocked');
  assert.equal(result.full.dateISO, null);
  assert.equal(result.transactions.reapplication, null);
  assert.ok(result.transactions.independentExaminationReview.orders[0]);
});

test('P05-08: missing current validity withholds that result without assuming a loss of privilege', () => {
  const result = calculate({ credentialValidity: '' });
  assert.equal(result.validation.controllingErrors[0].field, 'credentialValidity');
  assert.equal(result.applicantFacts.privilege.status, 'none');
  assert.equal(result.applicantStatus.primary, 'Not determined');
  assert.equal(result.full.dateISO, null);
  assert.equal(result.transactions.ordinaryRenewal.state, 'review');
});

test('P05-08: missing Intermediate validity preserves an otherwise established adult Full projection', () => {
  const result = calculate({ credential: 'Intermediate License', credentialValidity: '' });
  assert.equal(result.intermediate.dateISO, null);
  assert.equal(result.full.dateISO, '2026-12-08');
  assert.equal(result.applicantStatus.primary, 'Not determined');
});

test('P05-08: unanswered reapplication question withholds issuance without inventing a retest', () => {
  const result = calculate({ credentialValidity: 'invalid', reapplicationRequired: '' });
  assert.ok(result.validation.controllingErrors.some(error => error.field === 'reapplicationRequired'));
  assert.equal(result.applicantStatus.credentialStatus, 'invalidated');
  assert.equal(result.full.dateISO, null);
  assert.equal(result.transactions.reapplication, null);
});

test('P05-08: affirmative new application alone does not create a complete examination obligation', () => {
  const result = calculate({ credentialValidity: 'invalid', reapplicationRequired: 'Yes' });
  assert.equal(result.transactions.reapplication.state, 'requires_issuance');
  assert.equal(result.calculationFacts.retestingRequired, false);
});

test('P05-08: conflicting validity and reapplication evidence withholds the affected dates', () => {
  const result = calculate({ outstandingRetest: 'Yes' });
  assert.equal(result.validation.controllingErrors[0].code, 'conflicting_evidence');
  assert.equal(result.applicantStatus.primary, 'Not determined');
  assert.equal(result.full.dateISO, null);
  assert.equal(result.applicantFacts.privilege.status, 'none');
});
