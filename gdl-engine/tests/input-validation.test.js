const test = require('node:test');
const assert = require('node:assert/strict');
const { validateApplicantInput, getApplicableFields } = require('../input-validation');

const validBase = overrides => ({
  dob: '2010-01-01',
  asof: '2026-12-07',
  credential: 'None',
  status: 'none',
  trafficHistory: 'No',
  alcoholHistory: 'No',
  ...overrides
});
const codes = result => [...result.errors, ...result.recordErrors].map(error => `${error.field}:${error.code}`);

test('valid no-credential active applicant passes with non-applicable credential dates omitted', () => {
  const result = validateApplicantInput(validBase());
  assert.equal(result.valid, true);
  assert.equal(result.applicableFields.includes('credentialIssue'), false);
  assert.equal(result.applicableFields.includes('restoreDate'), false);
});

test('selected credential requires both issue and expiration dates', () => {
  const result = validateApplicantInput(validBase({ credential: 'Intermediate License' }));
  assert.ok(codes(result).includes('credentialIssue:required'));
  assert.ok(codes(result).includes('credentialExpiry:required'));
});

test('suspension requires a reinstatement date', () => {
  const result = validateApplicantInput(validBase({ status: 'suspended' }));
  assert.ok(codes(result).includes('restoreDate:required'));
});

test('revocation requires reinstatement date and chemical-refusal classification', () => {
  const result = validateApplicantInput(validBase({ status: 'revoked' }));
  assert.ok(codes(result).includes('restoreDate:required'));
  assert.ok(codes(result).includes('chemicalRefusal:required'));
});

test('past reinstatement date conflicts with active suspended/revoked status', () => {
  const result = validateApplicantInput(validBase({ status: 'revoked', restoreDate: '2026-12-01', chemicalRefusal: 'No' }));
  assert.ok(codes(result).includes('restoreDate:past_reinstatement_date'));
});

test('traffic and alcohol dates are required only when the matching history answer is Yes', () => {
  const noHistory = validateApplicantInput(validBase());
  assert.equal(noHistory.valid, true);
  const yesHistory = validateApplicantInput(validBase({ trafficHistory: 'Yes', alcoholHistory: 'Yes' }));
  assert.ok(codes(yesHistory).includes('trafficDate:required'));
  assert.ok(codes(yesHistory).includes('alcoholDate:required'));
});

test('Nondriver ID requires prior-held answer, and prior credential details when Yes', () => {
  const missingBranch = validateApplicantInput(validBase({ credential: 'Nondriver ID', credentialIssue: '2026-01-01', credentialExpiry: '2030-01-01' }));
  assert.ok(codes(missingBranch).includes('priorHeld:required'));
  const priorYes = validateApplicantInput(validBase({
    credential: 'Nondriver ID', credentialIssue: '2026-01-01', credentialExpiry: '2030-01-01', priorHeld: 'Yes'
  }));
  assert.ok(codes(priorYes).includes('priorCredentialType:required'));
  assert.ok(codes(priorYes).includes('priorCredentialIssue:required'));
  assert.ok(codes(priorYes).includes('priorLicenseExpiry:required'));
});

test('Instruction Permit requires explicit answers for both supervised-hour thresholds', () => {
  const result = validateApplicantInput(validBase({
    credential: 'Instruction Permit', credentialIssue: '2026-01-01', credentialExpiry: '2027-01-01'
  }));
  assert.ok(codes(result).includes('hours40:required'));
  assert.ok(codes(result).includes('night10:required'));
});

test('only the three supported driving privilege statuses are accepted', () => {
  const result = validateApplicantInput(validBase({ status: 'unrecognized' }));
  assert.ok(codes(result).includes('status:invalid_choice'));
});

test('complete revoked applicant record passes strict validation', () => {
  const result = validateApplicantInput(validBase({
    dob: '2010-10-05', credential: 'Intermediate License',
    credentialIssue: '2026-10-05', credentialExpiry: '2029-10-05',
    status: 'revoked', restoreDate: '2027-10-01', chemicalRefusal: 'No',
    alcoholHistory: 'Yes', alcoholDate: '2026-11-02'
  }));
  assert.equal(result.valid, true, JSON.stringify(result.errors));
});

test('Nondriver ID with prior permit history also requires supervised-hour answers', () => {
  const result = validateApplicantInput(validBase({
    credential: 'Nondriver ID', credentialIssue: '2026-01-01', credentialExpiry: '2030-01-01',
    priorHeld: 'Yes', priorCredentialType: 'Instruction Permit',
    priorCredentialIssue: '2025-01-01', priorLicenseExpiry: '2026-01-01'
  }));
  assert.ok(codes(result).includes('hours40:required'));
  assert.ok(codes(result).includes('night10:required'));
});

test('point-assessed traffic conviction requires only its most recent conviction date', () => {
  const missingDate = validateApplicantInput(validBase({ trafficHistory: 'Yes' }));
  assert.ok(codes(missingDate).includes('trafficDate:required'));
  const complete = validateApplicantInput(validBase({ trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-06-01' }));
  assert.equal(complete.valid, true, JSON.stringify(complete.errors));
  assert.equal(complete.applicableFields.includes('trafficPointsAssessed'), false);
});
