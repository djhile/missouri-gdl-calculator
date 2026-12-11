const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ageAt, licensingAnniversary, earlyGraduationWindowOpens, addDays, addYears,
  lookbackEligibilityDate, retestDeadline } = require('../gdl-engine');
const { buildEligibility, isoDate, validateApplicantInput } = require('../gdl-engine-v2');
const { evaluateExaminations } = require('../examination-results');

const d = iso => new Date(iso + 'T00:00:00');
const leap = '2012-02-29';
const base = { dob: leap, credential: 'None', activeLoss: 'No', trafficHistory: 'No', alcoholHistory: 'No' };
const permit = { credential: 'Instruction Permit', credentialIssue: '2027-03-01',
  credentialExpiry: '2028-03-01', credentialValidity: 'valid', outstandingRetest: 'No',
  hours40: 'Yes', night10: 'Yes', permitHistoryBasis: 'first' };
const intermediate = { credential: 'Intermediate License', credentialIssue: '2028-02-29',
  credentialExpiry: '2030-05-21', credentialValidity: 'valid', outstandingRetest: 'No' };

// Use an injected test clock for future fixtures. Production still rejects a
// future calculation date or future credential issue relative to the answers.
function use2030Clock(t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2030-12-10T12:00:00Z') });
}
function calculate(asof, overrides = {}) {
  const result = buildEligibility({ ...base, asof, ...overrides });
  assert.ok(result.canCalculate, JSON.stringify(result.validation.errors));
  return result;
}

test('P08 permit age begins March 1 and the holding clock uses the actual permit issuance', t => {
  use2030Clock(t);
  for (const [date, age] of [['2027-02-27', 14], ['2027-02-28', 14], ['2027-03-01', 15]]) {
    const result = calculate(date);
    assert.equal(result.calculationFacts.ageAtCalculationBase, age);
    assert.equal(result.permit.dateISO, '2027-03-01');
  }
  const issued = calculate('2027-03-01', permit);
  assert.equal(issued.permit.dateISO, '2027-03-01');
  assert.equal(isoDate(issued.baseline.permitHolding.date), '2027-08-30');
  assert.equal(issued.applicantFacts.birthDate, leap);
});

test('P08 actual February 29 age-16 anniversary preserves traditional requirements', t => {
  use2030Clock(t);
  for (const [date, age, projected] of [['2028-02-28', 15, '2028-02-29'],
    ['2028-02-29', 16, '2028-02-29'], ['2028-03-01', 16, '2028-03-01']]) {
    const result = calculate(date, { ...permit, credentialExpiry: '2028-05-01' });
    assert.equal(result.calculationFacts.ageAtCalculationBase, age);
    assert.equal(result.intermediate.dateISO, projected);
    assert.equal(result.intermediate.issuancePath, 'traditional');
    assert.equal(result.intermediate.requirements.find(item => item.id === 'INTERMEDIATE-40-HOURS').status, 'met');
  }
  const untrained = calculate('2028-02-29', { ...permit, night10: 'No' });
  assert.equal(untrained.baseline.traditionalIntermediate.state, 'conditional');
  assert.equal(untrained.intermediate.dateISO, '2030-03-01');
});

test('P08 early-graduation window opens January 30 and ends February 28', t => {
  use2030Clock(t);
  for (const [date, expected, status] of [['2030-01-29', '2030-01-30', 'future'],
    ['2030-01-30', '2030-01-30', 'eligible'], ['2030-02-28', '2030-02-28', 'eligible']]) {
    const result = calculate(date, intermediate);
    assert.equal(result.full.dateISO, expected);
    assert.equal(result.transactions.earlyGraduation.state, status);
    assert.equal(result.calculationFacts.ageAtCalculationBase, 17);
    assert.equal(result.applicantFacts.credential.printedExpirationDate, '2030-05-21');
  }
  const adult = calculate('2030-03-01');
  assert.equal(adult.transactions.earlyGraduation, null);
  assert.equal(adult.full.dateISO, '2030-03-01');
  assert.equal(adult.calculationFacts.ageAtCalculationBase, 18);
});

test('P08 preserves ordered P06 issuance, return and reapplication in the corrected window', t => {
  use2030Clock(t);
  const first = calculate('2030-01-30', { ...permit, credentialExpiry: '2030-06-18',
    credentialIssue: '2029-07-01' });
  assert.equal(first.full.dateISO, '2030-01-30');
  assert.equal(first.presentation.next, first.presentation.intermediate);
  assert.deepEqual(first.full.sequence.map(step => step.id), ['intermediate_requirements', 'issue_intermediate', 'graduate_full']);
  const returned = calculate('2030-02-28', { ...intermediate, credentialValidity: 'withheld',
    actualReinstatementDate: '2030-02-28', reinstatementFrom: 'suspension' });
  assert.equal(returned.full.dateISO, '2030-02-28');
  assert.deepEqual(returned.full.sequence.map(step => step.id), ['reinstatement', 'return_intermediate', 'graduate_full']);
  const reissued = calculate('2030-02-28', { ...intermediate, credentialValidity: 'invalid',
    actualReinstatementDate: '2030-02-28', reinstatementFrom: 'nonchemical_revocation',
    writtenExamCompletedDate: '2030-02-28', skillsExamCompletedDate: '2030-02-28' });
  assert.equal(reissued.full.dateISO, '2030-02-28');
  assert.deepEqual(reissued.full.sequence.map(step => step.id),
    ['reinstatement', 'complete_examinations', 'issue_intermediate', 'graduate_full']);
  assert.notEqual(reissued.applicantStatus.primary, 'Valid');
});

test('P08 prospective adult Intermediate begins March 1 without changing traffic clearance', t => {
  use2030Clock(t);
  const history = { trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2029-08-01', nonalcoholicTrafficDate: '2029-08-01' };
  const before = calculate('2030-02-28', history);
  assert.equal(before.calculationFacts.ageAtCalculationBase, 17);
  assert.equal(isoDate(before.baseline.intTraffic), '2030-02-02');
  assert.equal(before.intermediate.dateISO, '2030-03-01');
  assert.equal(before.intermediate.issuancePath, 'adult');
  assert.equal(before.full.dateISO, '2030-08-02');
  assert.equal(calculate('2030-03-01', history).intermediate.state, 'eligible');
});

test('P08 age-21 exemption begins March 1 while later reinstatement still controls', t => {
  use2030Clock(t);
  const history = { dob: '2008-02-29', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2028-10-30',
    alcoholHistory: 'Yes', alcoholDate: '2028-11-02' };
  const before = calculate('2029-02-28', history);
  assert.equal(before.calculationFacts.ageAtCalculationBase, 20);
  assert.equal(before.calculationFacts.alcoholClearanceDate, '2029-11-03');
  assert.equal(before.full.dateISO, '2029-03-01');
  assert.ok(before.validation.applicableFields.includes('alcoholHistory'));
  const birthday = calculate('2029-03-01', history);
  assert.equal(birthday.calculationFacts.ageAtCalculationBase, 21);
  assert.equal(birthday.full.dateISO, '2029-03-01');
  assert.ok(!birthday.validation.applicableFields.includes('alcoholHistory'));
  const restored = calculate('2029-02-28', { ...history, activeLoss: 'Yes', lossStatus: 'suspended', restoreDate: '2029-03-04' });
  assert.equal(restored.full.dateISO, '2029-03-04');
  assert.equal(restored.calculationFacts.projectedRestore, true);
});

test('P08 shared chronology and training applicability agree at age 15 and age 18', t => {
  use2030Clock(t);
  const early = validateApplicantInput({ ...base, ...permit, asof: '2027-03-01', credentialIssue: '2027-02-28' });
  assert.ok(early.errors.some(error => error.field === 'credentialIssue' && error.code === 'before_minimum_age'));
  const renewal = { ...permit, credentialIssue: '2029-03-01', credentialExpiry: '2030-05-01' };
  assert.ok(calculate('2030-02-28', renewal).validation.applicableFields.includes('hours40'));
  assert.ok(!calculate('2030-03-01', renewal).validation.applicableFields.includes('hours40'));
  const invalid = validateApplicantInput({ ...base, dob: '2011-02-29', asof: '2027-03-01' });
  assert.ok(invalid.errors.some(error => error.field === 'dob' && error.code === 'invalid_date'));
});

test('P08 Gregorian century handling and ordinary birthday boundaries', () => {
  const century = d('2084-02-29');
  assert.deepEqual([15, 16, 18, 21].map(age => isoDate(licensingAnniversary(century, age))),
    ['2099-03-01', '2100-03-01', '2102-03-01', '2105-03-01']);
  assert.equal(isoDate(earlyGraduationWindowOpens(century)), '2102-01-30');
  assert.equal(isoDate(licensingAnniversary(d('1996-02-29'), 4)), '2000-02-29');
  for (const [dob, before, anniversary] of [['2012-02-28', '2027-02-27', '2027-02-28'],
    ['2012-03-01', '2027-02-28', '2027-03-01'], ['2012-07-08', '2027-07-07', '2027-07-08']]) {
    assert.equal(isoDate(licensingAnniversary(d(dob), 15)), anniversary);
    assert.equal(ageAt(d(dob), d(before)), 14);
    assert.equal(ageAt(d(dob), d(anniversary)), 15);
  }
});

test('P08 leaves calendar months, exam anniversaries and expiration arithmetic independent', () => {
  assert.equal(isoDate(addYears(d('2024-02-29'), 1)), '2025-02-28');
  assert.equal(isoDate(lookbackEligibilityDate(d('2024-02-29'), 12)), '2025-03-01');
  assert.equal(isoDate(lookbackEligibilityDate(d('2024-08-31'), 6)), '2025-03-01');
  assert.equal(isoDate(addDays(d('2027-03-01'), 182)), '2027-08-30');
  assert.equal(isoDate(retestDeadline(d('2026-05-29'))), '2026-11-30');
  const evidence = { examinations: { written: { completedDate: '2028-02-29' } } };
  const stage = { baselineName: 'Instruction Permit', state: 'future' };
  for (const [dateISO, state] of [['2029-02-28', 'valid'], ['2029-03-01', 'expired']]) {
    assert.equal(evaluateExaminations(evidence, { ...stage, dateISO }, true).components.written.state, state);
  }
});
