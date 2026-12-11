const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, getApplicableFields } = require('../gdl-engine-v2');

const base = {
  dob: '2007-02-01', asof: '2026-12-08', credential: 'None',
  activeLoss: 'No', restorationReported: 'No', alcoholHistory: 'No',
  trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-07-10'
};
const priorFull = {
  credential: 'Full License', credentialIssue: '2025-05-10', credentialExpiry: '2028-02-01',
  restorationReported: 'Yes', actualReinstatementDate: '2026-11-30',
  reinstatementFrom: 'nonchemical_revocation'
};
const permit = {
  credential: 'Instruction Permit', credentialIssue: '2026-08-20', credentialExpiry: '2027-08-20',
  hours40: 'No', night10: 'No', credentialValidity: 'valid', outstandingRetest: 'No'
};
function calculate(overrides = {}) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P03 first-time adult can skip permit issuance and training while traffic lookbacks run independently', () => {
  // July 10 + 6 or 12 calendar months, then one day.
  const result = calculate();
  assert.equal(result.intermediate.dateISO, '2027-01-11');
  assert.equal(result.full.dateISO, '2027-07-11');
  assert.equal(result.presentation.next, result.presentation.intermediate);
  assert.equal(result.presentation.permit.optional, true);
  assert.equal(result.applicantFacts.permitHistory.reportedCompletion, null);
  for (const id of ['INTERMEDIATE-PERMIT-ISSUANCE', 'INTERMEDIATE-182-DAY-HOLD',
    'INTERMEDIATE-40-HOURS', 'INTERMEDIATE-10-NIGHT-HOURS']) {
    assert.equal(result.intermediate.requirements.find(item => item.id === id)?.status, 'exempt');
  }
});

test('P03 adult with clear history can pursue Full immediately, and a shared alcohol gate favors Full', () => {
  assert.equal(calculate({ trafficHistory: 'No' }).presentation.next.baselineName, 'Full License');
  const result = calculate({ alcoholHistory: 'Yes', alcoholDate: '2026-08-15' });
  assert.equal(result.intermediate.dateISO, '2027-08-16');
  assert.equal(result.full.dateISO, '2027-08-16');
  assert.equal(result.presentation.intermediate.optional, true);
  assert.equal(result.presentation.next, result.presentation.full);
});

test('P03 age 21 beats both Intermediate record gates without clearing examinations', () => {
  const result = calculate({ ...priorFull, dob: '2006-01-05', alcoholHistory: 'Yes', alcoholDate: '2026-08-15' });
  assert.equal(result.intermediate.state, 'not-applicable');
  assert.equal(result.full.dateISO, '2027-01-05');
  assert.equal(result.full.examAssessment.state, 'outstanding');
});

test('P03 historical permit completion and training evidence stay separate from exemption', () => {
  for (const answer of [undefined, 'No', 'Yes']) {
    const result = calculate({ ...priorFull, permitCompletion: answer });
    assert.equal(result.intermediate.dateISO, '2027-01-11');
    assert.equal(result.intermediate.examAssessment.state, 'outstanding');
    assert.equal(result.intermediate.requirements.some(item => item.id === 'INTERMEDIATE-PRIOR-PERMIT'), answer === 'Yes');
    assert.equal(result.intermediate.requirements.find(item => item.id === 'INTERMEDIATE-40-HOURS')?.status, 'exempt');
  }
  const previousAdultIntermediate = calculate({ ...priorFull, credential: 'Intermediate License' });
  assert.equal(previousAdultIntermediate.intermediate.dateISO, '2027-01-11');
  assert.ok(!previousAdultIntermediate.intermediate.requirements.some(item => item.id === 'INTERMEDIATE-PRIOR-PERMIT'));
});

test('P03 projected reinstatement and confirmed reapplication triggers preserve their separate obligations', () => {
  const projected = calculate({ ...priorFull, activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'No',
    restoreDate: '2027-02-01', restorationReported: 'No', actualReinstatementDate: '', reinstatementFrom: '' });
  assert.equal(projected.intermediate.dateISO, '2027-02-01');
  assert.equal(projected.transactions.reapplication.state, 'conditional');
  const expired = calculate({ ...priorFull, restorationReported: 'No', actualReinstatementDate: '', reinstatementFrom: '',
    credentialExpiry: '2026-05-01', writtenExamCompletedDate: '2026-01-10', skillsExamCompletedDate: '2026-02-01' });
  assert.equal(expired.baseline.expiredBeyond184, true);
  assert.equal(expired.intermediate.dateISO, '2027-01-11');
  assert.equal(expired.intermediate.examAssessment.components.written.state, 'expired');
  assert.equal(expired.intermediate.examAssessment.components.skills.state, 'valid');
  const chemical = calculate({ ...priorFull, activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'Yes',
    independentNonchemicalRevocation: 'Yes', restoreDate: '2027-02-01', restorationReported: 'No',
    actualReinstatementDate: '', reinstatementFrom: '' });
  assert.equal(chemical.intermediate.dateISO, '2027-02-01');
  assert.equal(chemical.intermediate.examAssessment.state, 'outstanding');
});

test('P03 voluntary ID transition reapplication without permit history preserves ID surrender', () => {
  const result = calculate({ credential: 'Nondriver ID', credentialIssue: '2026-08-01', credentialExpiry: '2029-08-01',
    priorHeld: 'Yes', priorCredentialType: 'Full License', priorCredentialIssue: '2025-02-01', priorLicenseExpiry: '2028-02-01' });
  assert.equal(result.intermediate.dateISO, '2027-01-11');
  assert.equal(result.transactions.reapplication.surrenderNondriverId, true);
  assert.equal(result.presentation.permit.optional, true);
});

test('P03 prospective adult issuance uses the exact birthday despite a later permit hold and unfinished training', () => {
  // August 20 + 182 days is February 18. The applicant turns 18 January 20.
  const upcoming = { ...permit, dob: '2009-01-20' };
  const result = calculate(upcoming);
  assert.equal(result.intermediate.dateISO, '2027-01-20');
  const boundary = { ...permit, dob: '2008-12-08', trafficDate: '2026-06-01' };
  assert.equal(calculate({ ...boundary, asof: '2026-12-07' }).intermediate.dateISO, '2026-12-08');
  assert.equal(calculate(boundary).intermediate.state, 'eligible');
  const earlyFull = calculate({ ...priorFull, dob: boundary.dob, trafficDate: boundary.trafficDate,
    asof: '2026-12-07', credentialIssue: '2026-11-20', actualReinstatementDate: '2026-11-30' });
  assert.equal(earlyFull.intermediate.dateISO, '2026-12-08');
  assert.equal(earlyFull.baseline.traditionalIntermediate.state, 'review');
});

test('P03 preserves supported traditional issuance and separates a conditional traditional opportunity', () => {
  // June 1 + 182 days is November 30. Traffic gates Intermediate until January 11.
  const minor = { ...permit, credentialIssue: '2026-06-01', dob: '2009-02-01' };
  const trained = calculate({ ...minor, hours40: 'Yes', night10: 'Yes' });
  assert.equal(trained.intermediate.dateISO, '2027-01-11');
  assert.equal(trained.intermediate.requirements.find(item => item.id === 'INTERMEDIATE-40-HOURS').status, 'met');
  const unfinished = calculate(minor);
  assert.equal(unfinished.intermediate.dateISO, '2027-02-01');
  assert.equal(unfinished.baseline.traditionalIntermediate.state, 'conditional');
  assert.equal(unfinished.baseline.traditionalIntermediate.date, null);
});

test('P04 permit continuity review holds the traditional date while the P03 date remains available', () => {
  const minor = { ...permit, credentialIssue: '2026-06-01', dob: '2009-02-01', hours40: 'Yes', night10: 'Yes' };
  for (const evidence of [{ credentialExpiry: '2026-11-01' },
    { activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2027-01-05' }]) {
    const result = calculate({ ...minor, ...evidence });
    assert.equal(result.intermediate.dateISO, '2027-02-01');
    assert.equal(result.baseline.traditionalIntermediate.state, evidence.credentialExpiry ? 'conditional' : 'review');
    assert.ok(result.intermediate.requirements.some(item => item.id === (evidence.credentialExpiry ? 'INTERMEDIATE-QUALIFYING-PERMIT-REISSUE' : 'INTERMEDIATE-TRADITIONAL-HISTORY')));
  }
});

test('P03 shared validation recalculates applicable training evidence when the calculation date or DOB changes', () => {
  const completed = { ...base, ...permit, credentialIssue: '2026-05-01', functionalIntake: true, permitHistoryBasis: 'first',
    dob: '2008-12-08', asof: '2026-12-07', trafficDate: '2026-06-01', hours40: '', night10: '' };
  assert.ok(getApplicableFields(completed).includes('hours40'));
  assert.ok(buildEligibility(completed).validation.errors.some(error => error.field === 'hours40'));
  for (const adult of [{ ...completed, asof: '2026-12-08' }, { ...completed, dob: '2008-12-07' }]) {
    assert.ok(!getApplicableFields(adult).includes('hours40'));
    const result = buildEligibility(adult);
    assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  }
  assert.ok(!getApplicableFields({ ...base, ...priorFull, functionalIntake: true }).includes('permitCompletion'));
});
