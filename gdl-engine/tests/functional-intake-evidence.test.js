const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, getApplicableFields } = require('../gdl-engine-v2');

const base = {
  functionalIntake: true, dob: '2007-01-15', asof: '2026-12-08',
  activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2026-12-09',
  credential: 'Intermediate License', credentialIssue: '2025-02-01', credentialExpiry: '2027-01-15',
  trafficHistory: 'No', alcoholHistory: 'No'
};

test('return and renewal ask for the evidence that applies on the transaction date', () => {
  const unexpired = getApplicableFields(base);
  assert.ok(unexpired.includes('credentialValidity'));
  assert.ok(!unexpired.includes('ordinaryRenewalConfirmed'));
  const expired = getApplicableFields({ ...base, restoreDate: '2027-02-02' });
  assert.ok(!expired.includes('credentialValidity'));
  assert.ok(expired.includes('ordinaryRenewalConfirmed'));
  // January 15 plus 184 days is Sunday July 18, 2027. July 20 is past
  // the working-day-adjusted deadline and requires reapplication evidence.
  const late = getApplicableFields({ ...base, restoreDate: '2027-07-20' });
  assert.ok(!late.includes('ordinaryRenewalConfirmed'));
  assert.ok(!late.includes('outstandingRetest'));
  assert.ok(late.includes('writtenExamCompletedDate'));
});

test('hidden restoration answers cannot establish reapplication after the history answer is No', () => {
  const result = buildEligibility({ ...base, activeLoss: 'No', restorationReported: 'No',
    actualReinstatementDate: '2026-12-01', reinstatementFrom: 'nonchemical_revocation',
    outstandingRetest: 'No', credentialValidity: 'valid' });
  assert.equal(result.applicantFacts.privilege.actualReinstatementDate, null);
  assert.equal(result.transactions.reapplication, null);
  assert.equal(result.applicantStatus.primary, 'Valid');
});

test('confirmed historical nonchemical restoration remains controlling after a current-loss edit', () => {
  const historical = { ...base, restorationReported: 'Yes',
    actualReinstatementDate: '2026-12-01', reinstatementFrom: 'nonchemical_revocation' };
  const afterEdit = buildEligibility({ ...historical, activeLoss: 'No' });
  assert.equal(afterEdit.applicantFacts.privilege.actualReinstatementDate, '2026-12-01');
  assert.equal(afterEdit.applicantStatus.credentialStatus, 'invalidated');
  assert.equal(afterEdit.transactions.reapplication.state, 'requires_examination');
  assert.ok(!getApplicableFields({ ...historical, activeLoss: 'No' }).includes('outstandingRetest'));
});

test('confirmed exam evidence enables the applicable result dates without requesting unrelated dates', () => {
  const input = { ...base, activeLoss: 'No', restorationReported: 'Yes',
    actualReinstatementDate: '2026-12-01', reinstatementFrom: 'nonchemical_revocation',
    writtenExamCompletedDate: '2026-12-02', intendedCredential: 'Full License' };
  const fields = getApplicableFields(input);
  assert.ok(fields.includes('writtenExamRetestOn'));
  assert.ok(!fields.includes('skillsExamRetestOn'));
  assert.ok(fields.includes('intendedIssuanceDate'));
  assert.ok(fields.includes('reapplicationSatisfied'));
  assert.ok(getApplicableFields({ ...input, reapplicationSatisfied: 'Yes' }).includes('reapplicationSatisfied'));
});
