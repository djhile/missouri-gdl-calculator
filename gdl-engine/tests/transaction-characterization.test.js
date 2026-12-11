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

test('reported document, permit and examination facts remain independent after actual reinstatement', () => {
  const result = buildEligibility({
    ...base, credential: 'Full License', credentialIssue: '2025-09-01',
    credentialExpiry: '2027-08-10', credentialValidity: 'invalid',
    actualReinstatementDate: '2026-12-01', permitCompletion: 'No', outstandingRetest: 'Yes',
    restoreDate: '2027-01-05'
  });
  assert.equal(result.canCalculate, true);
  const facts = result.applicantFacts;
  assert.deepEqual(facts.privilege, {
    status: 'none', chemicalRefusal: null, expectedReinstatementDate: null,
    actualReinstatementDate: '2026-12-01', reinstatementFrom: null, independentNonchemicalRevocation: null
  });
  assert.equal(facts.credential.reportedValidity, 'invalid');
  assert.equal(facts.credential.effectiveExpirationDate, '2027-08-10');
  assert.equal(facts.permitHistory.reportedCompletion, false);
  assert.equal(facts.examinations.reportedOutstandingRetest, true);
  assert.equal(result.calculationFacts.retestingRequired, true);
});

test('missing evidence remains unknown even with a formerly issued Full License', () => {
  const { applicantFacts } = buildEligibility({
    ...base, credential: 'Nondriver ID', credentialIssue: '2026-07-01',
    credentialExpiry: '2029-07-01', priorHeld: 'Yes', priorCredentialType: 'Full License',
    priorCredentialIssue: '2025-09-01', priorLicenseExpiry: '2027-08-10'
  });
  assert.equal(applicantFacts.previousCredential.type, 'Full License');
  assert.equal(applicantFacts.permitHistory.reportedCompletion, null);
  assert.equal(applicantFacts.examinations.reportedOutstandingRetest, null);
});

test('invalid optional claims are reported through the existing validation boundary', () => {
  const result = buildEligibility({
    ...base, credential: 'None', permitCompletion: 'Maybe',
    outstandingRetest: 'Maybe', actualReinstatementDate: '2026-12-09'
  });
  assert.equal(result.canCalculate, false);
  assert.deepEqual(result.validation.errors.map(error => error.field).sort(), [
    'actualReinstatementDate', 'outstandingRetest', 'permitCompletion'
  ]);
});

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
    trafficClassification: 'nonalcoholic',
    trafficDate: '2026-11-12'
  });
  assert.equal(result.canCalculate, true);
  // The permit can be pursued at projected restoration. The six-month
  // anniversary falls on May 12; the Full traffic gate extends past age 21.
  assert.equal(result.permit.dateISO, '2027-01-05');
  assert.equal(result.presentation.permit.optional, true);
  assert.equal(result.next.baselineName, 'Intermediate License');
  assert.equal(result.next.dateISO, '2027-05-13');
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
