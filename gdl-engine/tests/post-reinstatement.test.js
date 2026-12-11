const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

const base = {
  dob: '2007-01-15', asof: '2026-12-08', activeLoss: 'No',
  credential: 'Full License', credentialIssue: '2025-02-01', credentialExpiry: '2028-01-15',
  credentialValidity: 'valid', actualReinstatementDate: '2026-12-01',
  reinstatementFrom: 'nonchemical_revocation', permitCompletion: 'Yes',
  trafficHistory: 'No', alcoholHistory: 'No'
};
const record = { trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-09' };

function calculate(overrides = {}) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P05: actual reinstatement preserves mandatory issuance and invalidates the old unexpired document', () => {
  const result = calculate({ outstandingRetest: 'No' });
  assert.equal(result.applicantStatus.credentialStatus, 'invalidated');
  assert.equal(result.applicantStatus.primary, 'Eligible');
  assert.equal(result.transactions.ordinaryRenewal.state, 'reapplication_required');
  assert.equal(result.transactions.reapplication.state, 'requires_examination');
  assert.equal(result.full.examAssessment.components.written.state, 'not_reported');
});

test('P05: actual restoration preserves both applicable issuance lookbacks', () => {
  const result = calculate(record);
  assert.equal(result.intermediate.dateISO, '2027-03-10');
  assert.equal(result.full.dateISO, '2027-09-10');
});

test('P05: passing both examinations leaves the credential issuance obligation outstanding', () => {
  const result = calculate({ writtenExamCompletedDate: '2026-12-02', skillsExamCompletedDate: '2026-12-04' });
  assert.equal(result.transactions.reapplication.state, 'requires_issuance');
  assert.equal(result.full.examAssessment.credentialIssuanceOutstanding, true);
  assert.equal(result.applicantStatus.primary, 'Eligible');
  assert.ok(result.applicantStatus.indicators.includes('Credential issuance required'));
  assert.equal(result.full.state, 'conditional');
});

test('P05: a newly issued valid permit leaves higher requirements intact', () => {
  const result = calculate({
    ...record, credential: 'Instruction Permit', credentialIssue: '2026-12-04',
    credentialExpiry: '2027-12-04', hours40: 'Yes', night10: 'Yes', outstandingRetest: 'Yes',
    writtenExamCompletedDate: '2026-12-03'
  });
  assert.equal(result.permit.state, 'current');
  assert.equal(result.applicantStatus.primary, 'Valid');
  assert.deepEqual(result.transactions.reapplication.outstandingCredentials, ['Intermediate License', 'Full License']);
  assert.equal(result.full.examAssessment.components.skills.state, 'not_reported');
});

test('P05: expiration is evaluated on the projected issuance date for each component', () => {
  // Written is valid as of December 2026 but expires August 1, 2027.
  // Skills remains valid for the September 10 Full issuance projection.
  const result = calculate({ ...record, writtenExamCompletedDate: '2026-08-01', skillsExamCompletedDate: '2026-10-01' });
  const { dateISO, components } = result.full.examAssessment;
  assert.equal(dateISO, '2027-09-10');
  assert.equal(components.written.state, 'expired');
  assert.equal(components.skills.state, 'valid');
  assert.equal(result.intermediate.examAssessment.components.written.state, 'valid');
});

test('P05: the one-year anniversary is inclusive, but a confirmed earlier retest date controls', () => {
  const input = { writtenExamCompletedDate: '2025-12-08', skillsExamCompletedDate: '2025-12-08' };
  assert.equal(calculate(input).full.examAssessment.state, 'results_valid');
  const later = calculate({ ...input, intendedCredential: 'Full License', intendedIssuanceDate: '2026-12-09' });
  assert.equal(later.full.examAssessment.components.written.state, 'expired');
  const override = calculate({ ...input, writtenExamRetestOn: '2026-12-08' });
  assert.equal(override.full.examAssessment.components.written.state, 'retest_due');
  assert.equal(override.full.examAssessment.components.skills.state, 'valid');
});

test('P05: independent nonchemical action survives the active chemical-refusal exception', () => {
  const result = calculate({ activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'Yes',
    restoreDate: '2026-12-09', actualReinstatementDate: '', reinstatementFrom: '',
    independentNonchemicalRevocation: 'Yes' });
  assert.equal(result.baseline.chemicalRevocation, true);
  assert.equal(result.transactions.credentialReturn.state, 'reapplication_required');
  assert.equal(result.transactions.reapplication.state, 'conditional');
  const differentActiveLoss = calculate({ activeLoss: 'Yes', lossStatus: 'revoked',
    chemicalRefusal: 'Yes', restoreDate: '2026-12-09' });
  assert.equal(differentActiveLoss.transactions.credentialReturn.state, 'reapplication_required');
  assert.equal(differentActiveLoss.transactions.reapplication.state, 'conditional');
});

test('P05: age 21 exempts GDL requirements while higher credential exams remain', () => {
  const result = calculate({ ...record, dob: '2005-12-08' });
  assert.equal(result.full.name, 'Full License (21+)');
  assert.equal(result.full.dateISO, '2026-12-08');
  assert.equal(result.full.examAssessment.state, 'outstanding');
});

test('P05: new Full issuance resolves the historical revocation obligation', () => {
  const result = calculate({ credentialIssue: '2026-12-05', outstandingRetest: 'No' });
  assert.equal(result.applicantStatus.primary, 'Valid');
  assert.equal(result.transactions.reapplication, null);
  assert.deepEqual(result.applicantFacts.reapplication.outstandingCredentials, []);
});

test('P05: same-day issuance needs confirmation of the sequence', () => {
  const input = { credentialIssue: '2026-12-01', outstandingRetest: 'No' };
  assert.notEqual(calculate(input).applicantStatus.primary, 'Valid');
  assert.equal(calculate({ ...input, credentialIssuedAfterReinstatement: 'Yes' }).applicantStatus.primary, 'Valid');
});

test('P05: a past projection never establishes actual restoration', () => {
  const result = buildEligibility({ ...base, activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'No',
    restoreDate: '2026-12-01', actualReinstatementDate: '', reinstatementFrom: '' });
  assert.equal(result.canCalculate, false);
  assert.equal(result.applicantStatus.primary, 'Not determined');
});

test('P05-06 and P05-08: discretionary exams and unknown validity remain review cases', () => {
  const result = calculate({ reinstatementFrom: 'suspension', credentialValidity: 'unknown',
    independentExaminationOrder: 'Yes', outstandingRetest: 'Yes' });
  assert.equal(result.transactions.reapplication, null);
  assert.equal(result.transactions.credentialReturn.state, 'review');
  assert.equal(result.transactions.independentExaminationReview.state, 'review');
  assert.equal(result.applicantStatus.primary, 'Not determined');
});
