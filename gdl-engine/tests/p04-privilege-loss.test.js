const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, getApplicableFields } = require('../gdl-engine-v2');

const base = { dob: '2009-03-01', asof: '2026-12-08', credential: 'Instruction Permit',
  credentialIssue: '2026-06-01', credentialExpiry: '2027-06-01', activeLoss: 'No',
  credentialValidity: 'valid', outstandingRetest: 'No', restorationReported: 'No',
  trafficHistory: 'No', alcoholHistory: 'No', hours40: 'Yes', night10: 'Yes',
  permitHistoryBasis: 'first', permitCreditInterruption: 'Yes' };
const row = (type, startDate, restorationDate, extra = {}) => ({ type, startDate, restorationDate,
  ...(type === 'revocation' ? { reissueRequired: 'No' } : {}), ...extra });
const bounds = result => Object.fromEntries(['earliestDate', 'latestDate'].map(key =>
  [key, require('../gdl-engine-v2').isoDate(result.baseline.permitHolding[key])]));
function calculate(extra = {}) {
  const result = buildEligibility({ ...base, ...extra });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('P04: suspension or revocation after 90 days preserves those days while restoration-day counting stays in review', () => {
  // June 2–August 30 provides 90 days. August 31–September 14 excludes at
  // least 15 days. Uninterrupted day 182 is November 30.
  for (const type of ['suspension', 'revocation']) {
    const result = calculate({ permitLossPeriods: [row(type, '2026-08-31', '2026-09-15')] });
    assert.deepEqual(bounds(result), { earliestDate: '2026-12-15', latestDate: '2026-12-16' });
    assert.equal(result.baseline.traditionalIntermediate.state, 'review');
    assert.equal(result.intermediate.dateISO, '2027-03-01');
    assert.equal(result.applicantFacts.permitHistory.supervisedHoursComplete, true);
    assert.equal(result.applicantFacts.permitHistory.nightHoursComplete, true);
  }
});

test('P04: multiple disjoint suspension or revocation periods combine and duplicates count once', () => {
  // Seven July days and five August days are certainly excluded. Up to two
  // restoration days can also be excluded. November 30 + 12 to 14 days.
  for (const type of ['suspension', 'revocation']) {
    const july = row(type, '2026-07-01', '2026-07-08');
    const august = row(type, '2026-08-01', '2026-08-06');
    assert.deepEqual(bounds(calculate({ permitLossPeriods: [august, july, july] })),
      { earliestDate: '2026-12-12', latestDate: '2026-12-14' });
  }
});

test('P04: overlapping interruption types and expiration use a single excluded-day timeline', () => {
  // The two events cover August 31 through at least September 19, a single
  // 20-day span. The intervening ordinary expiration adds no excluded days.
  const history = { credentialIssue: '2026-09-30', permitHistoryBasis: 'reissued', originalPermitIssue: '2026-06-01' };
  const suspension = row('suspension', '2026-08-31', '2026-09-15');
  const revocation = row('revocation', '2026-09-10', '2026-09-20');
  assert.deepEqual(bounds(calculate({ ...history, permitLossPeriods: [suspension, revocation] })),
    { earliestDate: '2026-12-20', latestDate: '2026-12-21' });
  for (const period of [suspension, revocation]) {
    assert.deepEqual(bounds(calculate({ ...history, permitLossPeriods: [period] })), bounds(calculate({ permitLossPeriods: [period] })));
  }
});

test('P04: losses after day 182 preserve completion and do not reset training', () => {
  for (const type of ['suspension', 'revocation']) {
    const result = calculate({ permitLossPeriods: [row(type, '2026-12-01', '2026-12-05', { reissueRequired: 'Yes' })] });
    assert.deepEqual(bounds(result), { earliestDate: '2026-11-30', latestDate: '2026-11-30' });
    assert.equal(result.applicantFacts.permitHistory.holdingCompleted, true);
    assert.equal(result.intermediate.dateISO, '2026-12-08');
  }
});

test('P04: reported actual and projected reinstatement reuse the same dates while keeping transaction obligations', () => {
  const active = calculate({ activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2026-12-11',
    permitActiveLossStart: '2026-08-31' });
  assert.deepEqual(bounds(active), { earliestDate: '2027-03-12', latestDate: '2027-03-13' });
  assert.equal(active.intermediate.issuancePath, 'adult');
  const actual = calculate({ restorationReported: 'Yes', actualReinstatementDate: '2026-09-15',
    reinstatementFrom: 'nonchemical_revocation', permitActualLossStart: '2026-08-31',
    credentialIssue: '2026-10-01', permitHistoryBasis: 'reissued', originalPermitIssue: '2026-06-01' });
  assert.deepEqual(bounds(actual), { earliestDate: '2026-12-15', latestDate: '2027-01-01' });
  assert.equal(actual.baseline.traditionalIntermediate.state, 'review');
  const outstanding = calculate({ activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'No', restoreDate: '2026-12-11',
    permitActiveLossStart: '2026-08-31' });
  assert.equal(bounds(outstanding).latestDate, null);
  assert.equal(outstanding.calculationFacts.retestingRequired, true);
});

test('P04: later independent lookbacks can make either restoration-day alternative immaterial', () => {
  const evidence = { permitLossPeriods: [row('suspension', '2026-08-31', '2026-09-15')],
    trafficHistory: 'Yes', trafficDate: '2026-07-02' };
  const result = calculate(evidence);
  assert.equal(result.intermediate.dateISO, '2027-01-03'); // Six months after July 2, then one day.
  assert.equal(result.intermediate.issuancePath, 'traditional');
  assert.equal(calculate({ ...evidence, dob: '2008-12-14', trafficHistory: 'No' }).intermediate.dateISO, '2026-12-14');
  const gap = calculate({ ...evidence, credentialExpiry: '2026-11-27' });
  assert.equal(gap.baseline.permitHolding.reason, 'expiration_without_reissue');
  assert.equal(gap.baseline.traditionalIntermediate.state, 'review');
});

test('P04: incomplete provided loss dates affect the traditional pathway, with no questions about adult holding', () => {
  const input = { ...base, functionalIntake: true, restorationReported: 'Yes',
    actualReinstatementDate: '2026-09-15', reinstatementFrom: 'suspension' };
  assert.ok(getApplicableFields(input).includes('permitActualLossStart'));
  const result = calculate(input);
  assert.ok(result.validation.permitErrors.some(item => item.field === 'permitActualLossStart'));
  assert.equal(result.intermediate.issuancePath, 'adult');
  assert.ok(!getApplicableFields({ ...input, dob: '2008-12-08' }).includes('permitActualLossStart'));
});
