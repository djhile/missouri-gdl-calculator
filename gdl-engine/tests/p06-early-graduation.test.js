const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');

const base = { dob: '2009-01-07', asof: '2026-12-08', activeLoss: 'No',
  credential: 'Intermediate License', credentialIssue: '2026-01-01', credentialExpiry: '2028-01-07',
  credentialValidity: 'valid', outstandingRetest: 'No', trafficHistory: 'No', alcoholHistory: 'No' };
const learner = { credential: 'Instruction Permit', credentialIssue: '2026-06-09',
  credentialExpiry: '2027-06-09', permitHistoryBasis: 'first', hours40: 'Yes', night10: 'Yes' };
function calculate(overrides) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P06 valid Intermediate and temporary issuance require neither additional holding days nor an open renewal window', () => {
  const before = calculate({ asof: '2026-12-07' });
  assert.equal(before.full.dateISO, '2026-12-08'); // Jan 7 minus 30 days.
  assert.equal(before.full.state, 'future');
  const opening = calculate({ credentialIssue: '2026-12-08' });
  assert.equal(opening.full.dateISO, '2026-12-08');
  assert.equal(opening.transactions.earlyGraduation.path, 'valid_intermediate');
  assert.equal(opening.presentation.next.nextLabel, 'Graduate to Full License (Under 21)');
  assert.equal(calculate({ dob: '2008-12-09' }).transactions.earlyGraduation.dateISO, '2026-12-08');
  assert.equal(calculate({ dob: '2008-12-08' }).transactions.earlyGraduation, null);
});

test('P06 first Missouri issuance and graduation can occur in sequence on opening or final day', () => {
  for (const dob of ['2009-01-07', '2008-12-09']) {
    // June 9 + 182 days is December 8.
    const result = calculate({ ...learner, dob });
    assert.equal(result.full.dateISO, '2026-12-08');
    assert.equal(result.full.state, 'conditional');
    assert.equal(result.presentation.next, result.presentation.intermediate);
    assert.equal(result.presentation.intermediate.optional, false);
    assert.deepEqual(result.full.sequence.map(step => step.id), ['intermediate_requirements', 'issue_intermediate', 'graduate_full']);
    assert.equal(result.applicantFacts.credential.type, 'Instruction Permit');
  }
});

test('P06 issuance before opening still requires an issued Intermediate on the graduation date', () => {
  const result = calculate({ ...learner, asof: '2026-12-07', credentialIssue: '2026-06-08' });
  assert.equal(result.intermediate.dateISO, '2026-12-07');
  assert.equal(result.full.dateISO, '2026-12-08');
  assert.equal(result.full.sequence.find(step => step.id === 'issue_intermediate').dateISO, '2026-12-07');
  assert.equal(calculate({ ...learner, night10: 'No' }).full.dateISO, '2027-01-07');
});

test('P06 direct graduation from expired ordinarily renewable Intermediate includes literal day 184', () => {
  const result = calculate({ credentialIssue: '2025-11-01', credentialExpiry: '2026-06-07',
    ordinaryRenewalConfirmed: 'Yes' });
  assert.equal(result.full.dateISO, '2026-12-08'); // day 184 from June 7
  assert.equal(result.transactions.earlyGraduation.path, 'renewable_expired_intermediate');
  assert.equal(result.applicantStatus.credentialStatus, 'expired');
  assert.equal(result.presentation.next, result.presentation.full);
  assert.equal(result.presentation.intermediate.optional, true);
  assert.equal(calculate({ credentialExpiry: '2026-12-04', ordinaryRenewalConfirmed: 'No' }).full.dateISO, '2027-01-07');
});

test('P06 direct graduation is available on the inclusive adjusted renewal day', () => {
  const result = calculate({ dob: '2008-12-30', asof: '2026-11-30', credentialIssue: '2025-11-01',
    credentialExpiry: '2026-05-29', ordinaryRenewalConfirmed: 'Yes' });
  // May 29 + 184 days is Sunday, November 29. P01 allows working-day renewal November 30.
  assert.equal(result.transactions.ordinaryRenewal.state, 'eligible');
  assert.equal(result.transactions.earlyGraduation.state, 'eligible');
  assert.equal(result.full.dateISO, '2026-11-30');
});

test('P06 a later record gate can make prospective reapplication necessary if the license stays expired', () => {
  const result = calculate({ credentialIssue: '2025-11-01', credentialExpiry: '2026-06-07',
    ordinaryRenewalConfirmed: 'Yes', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2025-12-09' });
  // Renewal is available Dec 8. Without renewal, retesting starts Dec 9.
  // Full traffic clears Dec 10, so the new Intermediate can precede Full.
  assert.equal(result.presentation.next.nextLabel, 'Renew Intermediate License');
  assert.equal(result.full.sequence.find(step => step.id === 'issue_intermediate').dateISO, '2026-12-09');
  assert.equal(result.full.dateISO, '2026-12-10');
  assert.equal(result.full.examAssessment.mandatoryRetest, true);
});

test('P06 a DOR-confirmed out-of-state Full transfer is distinct from a first Missouri applicant', () => {
  const first = calculate({ credential: 'None' });
  assert.equal(first.full.dateISO, '2027-01-07');
  const transfer = calculate({ credential: 'None', outOfStateFullConfirmed: 'Yes' });
  assert.equal(transfer.full.dateISO, '2026-12-08');
  assert.equal(transfer.transactions.earlyGraduation.path, 'out_of_state_full');
  assert.equal(transfer.applicantFacts.credential, null);
});

test('P06 statutory validity includes the fifth business day; after it use the expired credential rule', () => {
  // Saturday Nov 28 expires on the document. Nov 30–Dec 4 are five business days.
  const license = { dob: '2008-12-20', credentialExpiry: '2026-11-28', ordinaryRenewalConfirmed: 'Yes' };
  assert.equal(calculate({ ...license, asof: '2026-12-04' }).transactions.earlyGraduation.path, 'extended_intermediate');
  const later = calculate({ ...license, asof: '2026-12-05' });
  assert.equal(later.transactions.earlyGraduation.path, 'renewable_expired_intermediate');
  assert.equal(later.applicantStatus.credentialStatus, 'expired');
});

test('P06 actual and projected Intermediate return remain distinct from issuance and Full lookbacks', () => {
  for (const reinstatementFrom of ['suspension', 'chemical_refusal']) {
    const result = calculate({ actualReinstatementDate: '2026-12-08', reinstatementFrom, credentialValidity: 'withheld' });
    assert.equal(result.full.dateISO, '2026-12-08');
    assert.deepEqual(result.full.sequence.map(step => step.id), ['reinstatement', 'return_intermediate', 'graduate_full']);
    assert.equal(result.full.sequence[0].status, 'met');
  }
  const projected = calculate({ activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2026-12-09', credentialValidity: 'withheld' });
  assert.equal(projected.full.dateISO, '2026-12-09');
  assert.equal(projected.full.state, 'conditional');
  assert.equal(projected.full.sequence[0].status, 'pending');
  assert.equal(projected.applicantStatus.primary, 'Suspended');
  const blocked = calculate({ actualReinstatementDate: '2026-12-08', reinstatementFrom: 'suspension',
    credentialValidity: 'withheld', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-10-01' });
  assert.equal(blocked.transactions.credentialReturn.dateISO, '2026-12-08');
  assert.equal(blocked.full.dateISO, '2027-10-02');
});

test('P06 revocation and expired-beyond-deadline reapplication require actual issuance after exams', () => {
  for (const circumstance of [
    { actualReinstatementDate: '2026-12-01', reinstatementFrom: 'nonchemical_revocation', credentialValidity: 'invalid' },
    { credentialExpiry: '2026-06-06', credentialIssue: '2025-10-01' }
  ]) {
    const result = calculate({ ...circumstance, writtenExamCompletedDate: '2026-12-03', skillsExamCompletedDate: '2026-12-04' });
    assert.equal(result.full.dateISO, '2026-12-08');
    assert.equal(result.full.state, 'conditional');
    assert.equal(result.full.sequence.find(step => step.id === 'issue_intermediate').status, 'pending');
    assert.equal(result.full.sequence.find(step => step.id === 'complete_examinations').status, 'met');
    assert.notEqual(result.applicantStatus.primary, 'Valid');
  }
});

test('P06 later traffic and alcohol clearance can control graduation independently of issuance', () => {
  const result = calculate({ ...learner, trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2025-12-12',
    alcoholHistory: 'Yes', alcoholDate: '2025-12-15' });
  assert.equal(result.intermediate.dateISO, '2026-12-16'); // alcohol anniversary plus one
  assert.equal(result.full.dateISO, '2026-12-16');
  const traffic = calculate({ ...learner, trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2025-12-19' });
  assert.equal(traffic.intermediate.dateISO, '2026-12-08');
  assert.equal(traffic.full.dateISO, '2026-12-20');
});

test('P06 independent impediments and examination orders leave only supported alternatives', () => {
  assert.equal(calculate({ credentialValidity: 'invalid', outstandingRetest: 'No' }).transactions.earlyGraduation?.dateISO ?? null, null);
  const result = calculate({ ...learner, examinationOrders: [{ credentialType: 'Intermediate License',
    transaction: 'issuance', reason: 'Confirm applicability', components: ['vision'] }] });
  assert.equal(result.transactions.earlyGraduation.dateISO, null);
  assert.equal(result.full.dateISO, '2027-01-07');
  assert.equal(result.transactions.independentExaminationReview.state, 'review');
});
