const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, getApplicableFields } = require('../gdl-engine-v2');

const base = { dob: '2009-03-01', asof: '2026-12-08', credential: 'Instruction Permit',
  credentialIssue: '2026-06-09', credentialExpiry: '2027-06-09', activeLoss: 'No',
  credentialValidity: 'valid', outstandingRetest: 'No', restorationReported: 'No',
  trafficHistory: 'No', alcoholHistory: 'No', hours40: 'Yes', night10: 'Yes',
  permitHistoryBasis: 'first' };
function calculate(extra) {
  const result = buildEligibility({ ...base, ...extra });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P04: June 9 plus 182 days is December 8; written exam and day 181 confer no extra day of credit', () => {
  const previous = calculate({ asof: '2026-12-07', writtenExamCompletedDate: '2026-05-30' });
  assert.equal(previous.intermediate.dateISO, '2026-12-08');
  assert.equal(previous.intermediate.state, 'future');
  assert.equal(calculate().intermediate.state, 'eligible');
});

test('P04: renewal, replacement or reissue preserves the original qualifying date across gaps', () => {
  for (const issue of ['2026-07-09', '2026-10-01', '2026-12-01']) {
    const result = calculate({ credentialIssue: issue, permitHistoryBasis: 'reissued', originalPermitIssue: '2026-06-09' });
    assert.equal(result.intermediate.dateISO, '2026-12-08');
    assert.equal(result.permit.dateISO, issue);
    assert.equal(result.applicantFacts.permitHistory.originalQualifyingIssueDate, '2026-06-09');
  }
});

test('P04: a completed holding period allows direct Intermediate issuance with a recently expired permit', () => {
  // June 1 + 182 days is November 30, before the December 1 printed expiry.
  const result = calculate({ credentialIssue: '2026-06-01', credentialExpiry: '2026-12-01' });
  assert.equal(result.applicantStatus.credentialStatus, 'expired');
  assert.equal(result.intermediate.dateISO, '2026-12-08');
  assert.equal(result.presentation.next.nextLabel, 'Graduate to Intermediate License');
  assert.equal(result.presentation.permit.optional, true);
  assert.equal(result.intermediate.examAssessment.mandatoryRetest, false);
});

test('P04: no presumed direct graduation when holding completes during expiration without reissuance', () => {
  const result = calculate({ credentialExpiry: '2026-12-01' });
  assert.equal(result.baseline.traditionalIntermediate.state, 'conditional');
  assert.equal(result.intermediate.dateISO, '2027-03-01');
  assert.equal(result.full.dateISO, '2027-03-01');
});

test('P04: the inclusive adjusted 184-day deadline affects tests, not historical holding credit', () => {
  // May 30 + 184 days is November 30. May 29 + 184 days is Sunday November 29,
  // which extends to Monday November 30. December 1 is beyond both deadlines.
  for (const expiry of ['2026-05-29', '2026-05-30']) {
    const permit = { credentialIssue: '2025-10-01', credentialExpiry: expiry };
    const deadline = calculate({ ...permit, asof: '2026-11-30' });
    assert.equal(deadline.intermediate.dateISO, '2026-11-30');
    assert.equal(deadline.intermediate.examAssessment.mandatoryRetest, false);
    const late = calculate({ ...permit, asof: '2026-12-01' });
    assert.equal(late.intermediate.dateISO, '2026-12-01');
    assert.equal(late.intermediate.examAssessment.mandatoryRetest, true);
    assert.equal(late.intermediate.examAssessment.state, 'outstanding');
    assert.equal(late.presentation.next.nextLabel, 'Graduate to Intermediate License');
  }
  // May 26 + 184 days lands on Thanksgiving, November 26. Friday is the extension.
  const holiday = { credentialIssue: '2025-10-01', credentialExpiry: '2026-05-26' };
  assert.equal(calculate({ ...holiday, asof: '2026-11-27' }).intermediate.examAssessment.mandatoryRetest, false);
  assert.equal(calculate({ ...holiday, asof: '2026-11-28' }).intermediate.examAssessment.mandatoryRetest, true);
});

test('P04: applicable exam results are checked at intended issuance separately from the permit deadline', () => {
  const result = calculate({ credentialIssue: '2025-10-01', credentialExpiry: '2026-12-01',
    writtenExamCompletedDate: '2025-12-10', skillsExamCompletedDate: '2026-01-10',
    intendedCredential: 'Intermediate License', intendedIssuanceDate: '2026-12-11' });
  assert.equal(result.intermediate.dateISO, '2026-12-08');
  assert.equal(result.intermediate.examAssessment.dateISO, '2026-12-11');
  assert.equal(result.intermediate.examAssessment.components.written.state, 'expired');
  assert.equal(result.intermediate.examAssessment.components.skills.state, 'valid');
});

test('P04: accepted out-of-state start and documented training use one timeline and distinct thresholds', () => {
  const accepted = { permitHistoryBasis: 'accepted', originalPermitIssue: '2026-06-09', credentialIssue: '2026-08-01' };
  const result = calculate(accepted);
  assert.equal(result.intermediate.dateISO, '2026-12-08');
  assert.equal(result.applicantFacts.permitHistory.outOfStateCreditAccepted, true);
  const noNight = calculate({ ...accepted, night10: 'No' });
  assert.equal(noNight.baseline.traditionalIntermediate.state, 'conditional');
  assert.equal(noNight.baseline.permitHolding.date.getDate(), 8);
  const noHolding = calculate({ ...accepted, originalPermitIssue: '2026-08-01' });
  assert.equal(noHolding.intermediate.dateISO, '2027-01-30');
  const trainingOnly = calculate({ credential: 'None', dob: '2010-03-01', permitHistoryBasis: 'training_only' });
  assert.equal(trainingOnly.intermediate.dateISO, '2027-06-08'); // December 8 plus 182 days, with both thresholds reported complete.
  assert.equal(trainingOnly.applicantFacts.permitHistory.holdingCompleted, false);
});

test('P04: concurrent permit remains valid while holding uses the accepted original history', () => {
  const input = { credential: 'Nondriver ID', credentialIssue: '2026-09-01', credentialExpiry: '2029-09-01',
    priorHeld: 'Yes', priorCredentialType: 'Instruction Permit', priorCredentialIssue: '2026-10-01',
    priorLicenseExpiry: '2027-10-01', permitHistoryBasis: 'reissued', originalPermitIssue: '2026-06-09' };
  const result = calculate({ ...input, concurrentPermitValid: 'Yes' });
  assert.equal(result.presentation.permit.state, 'current');
  assert.equal(result.presentation.permit.dateISO, '2026-10-01');
  assert.equal(result.intermediate.dateISO, '2026-12-08');
  assert.equal(result.applicantFacts.permitHistory.originalQualifyingIssueDate, '2026-06-09');
  const unconfirmed = calculate({ ...input, concurrentPermitValid: 'No' });
  assert.equal(unconfirmed.baseline.traditionalIntermediate.state, 'review');
  assert.equal(unconfirmed.intermediate.dateISO, '2027-03-01');
});

test('P04: completed credit survives loss; incomplete interrupted credit stays in review', () => {
  for (const status of ['suspended', 'revoked']) {
    const loss = { activeLoss: 'Yes', lossStatus: status, chemicalRefusal: 'No', restoreDate: '2026-12-11',
      credentialExpiry: '2026-12-01' };
    const review = calculate({ ...loss, permitCreditInterruption: 'Yes' });
    assert.equal(review.baseline.traditionalIntermediate.state, 'review');
    assert.equal(review.intermediate.dateISO, '2027-03-01');
    const completed = calculate({ ...loss, credentialIssue: '2026-06-01', permitCreditInterruption: 'completed' });
    assert.equal(completed.intermediate.dateISO, '2026-12-11');
    assert.equal(completed.baseline.permitHolding.completed, true);
    assert.equal(completed.applicantFacts.permitHistory.nightHoursComplete, true);
  }
  const restored = calculate({ credentialIssue: '2026-06-01', restorationReported: 'Yes',
    actualReinstatementDate: '2026-12-01', reinstatementFrom: 'nonchemical_revocation', permitCreditInterruption: 'completed' });
  assert.equal(restored.intermediate.dateISO, '2026-12-08');
  assert.equal(restored.intermediate.examAssessment.mandatoryRetest, true);
  assert.equal(restored.applicantFacts.permitHistory.holdingCompleted, true);
});

test('P04: missing or inconsistent original issuance affects the traditional path only', () => {
  for (const originalPermitIssue of ['', '2026-06-10']) {
    const result = calculate({ functionalIntake: true, permitHistoryBasis: 'reissued', originalPermitIssue });
    assert.equal(result.baseline.traditionalIntermediate.state, 'review');
    assert.equal(result.intermediate.dateISO, '2027-03-01');
    assert.equal(result.full.dateISO, '2027-03-01');
  }
  const adult = { ...base, dob: '2008-12-08', functionalIntake: true };
  assert.ok(!getApplicableFields(adult).includes('permitHistoryBasis'));
  assert.ok(!getApplicableFields(adult).includes('hours40'));
  const upcoming = calculate({ dob: '2009-01-05', permitHistoryBasis: 'first', credentialIssue: '2026-08-01' });
  assert.equal(upcoming.intermediate.dateISO, '2027-01-05'); // August 1 plus 182 days is January 30.
  assert.equal(upcoming.intermediate.issuancePath, 'adult');
});
