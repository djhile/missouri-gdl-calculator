const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, validateApplicantInput } = require('../gdl-engine-v2');

const base = {
  dob: '2008-08-12', asof: '2026-12-08', activeLoss: 'No',
  credential: 'Intermediate License', credentialIssue: '2024-08-12',
  credentialExpiry: '2027-01-08', credentialValidity: 'withheld',
  outstandingRetest: 'No', ordinaryRenewalConfirmed: 'Yes',
  trafficHistory: 'No', alcoholHistory: 'No'
};
const traffic = { trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-10-10' };
const alcohol = { alcoholHistory: 'Yes', alcoholDate: '2026-09-20' };
const suspension = { actualReinstatementDate: '2026-12-05', reinstatementFrom: 'suspension' };
const chemical = { activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'Yes', restoreDate: '2026-12-09' };
const id = {
  credential: 'Nondriver ID', credentialIssue: '2026-07-20', credentialExpiry: '2030-07-20',
  priorHeld: 'Yes', priorCredentialType: 'Intermediate License', priorCredentialIssue: '2024-08-12',
  priorLicenseExpiry: '2027-01-08', nondriverIdDuringLoss: 'Yes'
};

function calculate(overrides) {
  const result = buildEligibility({ ...base, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

for (const [label, history] of [['traffic', traffic], ['alcohol', alcohol], ['overlapping', { ...traffic, ...alcohol }]]) {
  test(`P02: suspension return bypasses ${label} lookbacks`, () => {
    const result = calculate({ ...suspension, ...history });
    assert.equal(result.transactions.credentialReturn.state, 'eligible');
    assert.equal(result.transactions.credentialReturn.dateISO, '2026-12-08');
    assert.equal(result.transactions.credentialReturn.gdlLookbacks, 'not_applicable');
    assert.equal(result.full.state, 'future');
    assert.equal(result.applicantStatus.primary, 'Eligible');
  });
}

test('P02: Under-21 Full License return bypasses both lookbacks', () => {
  const result = calculate({ ...suspension, ...traffic, ...alcohol,
    credential: 'Full License', credentialIssue: '2026-08-12' });
  assert.equal(result.transactions.credentialReturn.credentialType, 'Full License');
  assert.equal(result.transactions.credentialReturn.state, 'eligible');
});

test('P02: chemical refusal return is conditional until actual restoration', () => {
  const projected = calculate(chemical);
  assert.equal(projected.transactions.credentialReturn.dateISO, '2026-12-09');
  assert.equal(projected.transactions.credentialReturn.state, 'conditional');
  assert.equal(projected.transactions.ordinaryRenewal.state, 'blocked');
  const actual = calculate({ ...suspension, reinstatementFrom: 'chemical_refusal' });
  assert.equal(actual.transactions.credentialReturn.state, 'eligible');
  assert.equal(actual.calculationFacts.retestingRequired, false);
});

for (const loss of ['suspension', 'chemical_refusal']) {
  test(`P02: loss-related ID during ${loss} requires surrender, without an automatic retest`, () => {
    const result = calculate({ ...id, ...suspension, reinstatementFrom: loss });
    assert.equal(result.calculationFacts.retestingRequired, false);
    assert.equal(result.transactions.credentialReturn.surrenderNondriverId, true);
    assert.equal(result.transactions.credentialReturn.state, 'conditional');
  });

  test(`P02: ${loss} uses the extended deadline and retests after it`, () => {
    // June 5 + 184 days lands on Sunday December 6, 2026.
    // The ordinary deadline rolls to Monday. A December 8 restoration is late.
    const input = { reinstatementFrom: loss, credentialExpiry: '2026-06-05',
      asof: '2026-12-07', actualReinstatementDate: '2026-12-07', ...traffic };
    const onDeadline = calculate(input).transactions.credentialReturn;
    assert.equal(onDeadline.deadline, '2026-12-07');
    assert.equal(onDeadline.renewalAfterReinstatement.state, 'eligible');
    assert.equal(onDeadline.renewalAfterReinstatement.dateISO, '2026-12-07');
    const nextDay = calculate({ ...input, asof: '2026-12-08', actualReinstatementDate: '2026-12-08' });
    assert.equal(nextDay.transactions.credentialReturn.state, 'reapplication_required');
    assert.equal(nextDay.calculationFacts.retestingRequired, true);
    assert.equal(nextDay.intermediate.dateISO, '2027-04-11');
  });
}

test('P02: projected restoration after expiration may allow renewal only after actual restoration', () => {
  const result = calculate({ ...chemical, credentialExpiry: '2026-10-08' });
  assert.equal(result.transactions.ordinaryRenewal.state, 'blocked');
  assert.equal(result.transactions.credentialReturn.renewalAfterReinstatement.state, 'conditional');
  assert.equal(result.transactions.credentialReturn.renewalAfterReinstatement.dateISO, '2026-12-09');
});

test('P02: nonchemical revocation keeps complete retesting even at age 21', () => {
  const result = calculate({ ...chemical, dob: '2005-12-08', chemicalRefusal: 'No' });
  assert.equal(result.transactions.credentialReturn.state, 'reapplication_required');
  assert.equal(result.full.dateISO, '2026-12-09');
  assert.equal(result.full.name, 'Full License (21+)');
});

test('P05: missing post-reinstatement examination or document facts stay in review', () => {
  for (const unresolved of [{ outstandingRetest: '' }, { credentialValidity: 'unknown' }]) {
    const result = calculate({ ...suspension, ...unresolved });
    assert.equal(result.transactions.credentialReturn.state, 'review');
    assert.notEqual(result.applicantStatus.primary, 'Valid');
  }
  const nonchemical = calculate({ ...suspension, reinstatementFrom: 'nonchemical_revocation', outstandingRetest: '' });
  assert.equal(nonchemical.transactions.credentialReturn.state, 'reapplication_required');
  assert.equal(nonchemical.applicantFacts.examinations.reportedOutstandingRetest, null);
});

test('P02: confirmed voluntary ID reapplication preserves the established permit history', () => {
  const input = { ...id, dob: '2006-06-23', priorCredentialType: 'Full License',
    priorCredentialIssue: '2025-07-11', priorLicenseExpiry: '2027-06-23',
    nondriverIdDuringLoss: 'No', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-13' };
  const noHistory = calculate(input);
  assert.equal(noHistory.intermediate.dateISO, '2027-03-14');
  assert.equal(noHistory.intermediate.requirements.some(item => item.id === 'INTERMEDIATE-PRIOR-PERMIT'), false);
  const result = calculate({ ...input, permitCompletion: 'Yes' });
  assert.equal(result.transactions.reapplication.surrenderNondriverId, true);
  assert.equal(result.permit.dateISO, '2026-12-08');
  assert.equal(result.intermediate.dateISO, '2027-03-14');
  assert.equal(result.intermediate.requirements.find(item => item.id === 'INTERMEDIATE-PRIOR-PERMIT').status, 'met');
  assert.equal(result.full.dateISO, '2027-06-23');
});

test('privilege answers require applicable follow-ups and ignore obsolete loss details', () => {
  for (const [answers, fields] of [
    [{ activeLoss: '' }, ['activeLoss']],
    [{ activeLoss: 'Yes' }, ['lossStatus']],
    [{ activeLoss: 'Yes', lossStatus: 'suspended' }, ['restoreDate']],
    [{ activeLoss: 'Yes', lossStatus: 'revoked' }, ['chemicalRefusal', 'restoreDate']]
  ]) {
    const input = { ...base, ...answers };
    assert.deepEqual(validateApplicantInput(input).errors.map(item => item.field).sort(), fields);
    assert.equal(buildEligibility(input).applicantStatus.primary, 'Not determined');
  }
  const inactive = calculate({ ...chemical, activeLoss: 'No' }).applicantFacts.privilege;
  assert.equal(inactive.status, 'none');
  assert.equal(inactive.chemicalRefusal, null);
  assert.equal(inactive.expectedReinstatementDate, null);
  const suspended = calculate({ ...chemical, lossStatus: 'suspended' }).applicantFacts.privilege;
  assert.equal(suspended.chemicalRefusal, null);
});

for (const [label, answers, primary, status] of [
  ['first-time', { credential: 'None' }, 'Eligible', 'none'],
  ['valid permit', { credential: 'Instruction Permit', hours40: 'Yes', night10: 'Yes', credentialValidity: 'valid' }, 'Valid', 'valid'],
  ['valid Intermediate', { credentialValidity: 'valid' }, 'Valid', 'valid'],
  ['valid Full', { credential: 'Full License', credentialIssue: '2026-08-12', credentialValidity: 'valid' }, 'Valid', 'valid'],
  ['expired and renewable', { credentialExpiry: '2026-10-08', credentialValidity: 'unknown' }, 'Eligible', 'expired'],
  ['expired and retest', { credentialExpiry: '2026-05-01' }, 'Eligible', 'expired'],
  ['validity extension', { credentialExpiry: '2026-12-05', credentialValidity: 'valid' }, 'Valid', 'valid'],
  ['after validity extension', { credentialExpiry: '2026-11-28', credentialValidity: 'valid' }, 'Eligible', 'expired'],
  ['invalidated', { credentialValidity: 'invalid' }, 'Eligible', 'invalidated'],
  ['ID only', { ...id, priorHeld: 'No' }, 'Eligible', 'none'],
  ['concurrent permit', { ...id, priorCredentialType: 'Instruction Permit', concurrentPermitValid: 'Yes' }, 'Valid', 'valid'],
  ['actual restoration with retest', { ...suspension, credentialValidity: 'withheld', outstandingRetest: 'Yes' }, 'Eligible', 'withheld'],
  ['unknown validity', { credentialValidity: 'unknown' }, 'Not determined', 'not_determined'],
  ['suspended', { ...chemical, lossStatus: 'suspended' }, 'Suspended', 'withheld_or_restricted'],
  ['revoked', chemical, 'Revoked', 'withheld_or_restricted']
]) {
  test(`applicant status: ${label}`, () => {
    const result = calculate(answers);
    assert.equal(result.applicantStatus.primary, primary);
    assert.equal(result.applicantStatus.credentialStatus, status);
  });
}
