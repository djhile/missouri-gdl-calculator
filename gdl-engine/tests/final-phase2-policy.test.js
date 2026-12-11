const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility, getApplicableFields } = require('../gdl-engine-v2');

const baseline = { dob: '2007-02-15', asof: '2026-12-10', activeLoss: 'No',
  credential: 'None', trafficHistory: 'No', alcoholHistory: 'No' };
const permit = { dob: '2010-01-06', credential: 'Instruction Permit', credentialIssue: '2026-01-06',
  credentialExpiry: '2027-01-06', credentialValidity: 'valid', outstandingRetest: 'No',
  permitHistoryBasis: 'first', hours40: 'Yes', night10: 'Yes' };
const license = { credential: 'Intermediate License', credentialIssue: '2025-02-15',
  credentialExpiry: '2026-12-15', credentialValidity: 'valid', outstandingRetest: 'No' };
const loss = (type, restorationDate, extra = {}) => ({ type, startDate: '2026-04-07', restorationDate, ...extra });
const order = (transaction, components, disposition, acceptedDates) => ({
  transaction, credentialType: 'Intermediate License', reason: 'Synthetic DOR notice',
  transactionConfirmed: true, components, disposition, acceptedDates
});
function calculate(t, overrides) {
  // Use the fixture day as the browser's local day. The public validator
  // intentionally rejects calculation dates later than the current date.
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-02-01T12:00:00') });
  const result = buildEligibility({ ...baseline, ...overrides });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  return result;
}

test('Final A: elapsed day 182 during ordinary expiration requires reissue, with credit retained', t => {
  const evidence = { ...permit, credentialExpiry: '2026-04-06', asof: '2026-07-07' };
  const result = calculate(t, evidence);
  assert.equal(result.applicantFacts.permitHistory.latestPossibleHoldingCompletion, '2026-07-07');
  assert.equal(result.applicantFacts.permitHistory.holdingCompleted, false);
  assert.equal(result.baseline.traditionalIntermediate.state, 'conditional');
  assert.equal(result.intermediate.directPermitGraduation, undefined);
  const projected = buildEligibility({ ...baseline, ...evidence, permitExpectedReissueDate: '2026-07-09' });
  assert.equal(projected.intermediate.dateISO, '2026-07-09');
  assert.equal(projected.intermediate.state, 'conditional');
  const renewed = buildEligibility({ ...baseline, ...permit, asof: '2026-07-09',
    credentialIssue: '2026-07-09', permitHistoryBasis: 'reissued', originalPermitIssue: '2026-01-06' });
  assert.equal(renewed.intermediate.dateISO, '2026-07-09');
  const beforeExpiry = buildEligibility({ ...baseline, ...permit, asof: '2026-08-01', credentialExpiry: '2026-07-08' });
  assert.equal(beforeExpiry.intermediate.directPermitGraduation, true);
});

test('Final B: 90 earned days, 55 days excluded, restoration June 1 counts toward day 182', t => {
  const result = calculate(t, { ...permit, permitCreditInterruption: 'Yes',
    permitLossPeriods: [loss('suspension', '2026-06-01')], asof: '2026-08-30' });
  assert.equal(result.intermediate.dateISO, '2026-08-31');
  assert.equal(result.applicantFacts.permitHistory.latestPossibleHoldingCompletion, '2026-08-31');
  const expected = buildEligibility({ ...baseline, ...permit, credentialIssue: '2026-06-01',
    activeLoss: 'Yes', lossStatus: 'suspended', permitCreditInterruption: 'Yes',
    asof: '2026-12-08', restoreDate: '2026-12-08', permitActiveLossStart: '2026-11-30' });
  assert.equal(expected.applicantFacts.permitHistory.latestPossibleHoldingCompletion, '2026-12-08');
  assert.equal(expected.applicantFacts.permitHistory.holdingCompleted, false);
  const withheld = buildEligibility({ ...baseline, ...permit, credentialValidity: 'withheld',
    permitCreditInterruption: 'Yes', actualReinstatementDate: '2026-06-01',
    reinstatementFrom: 'suspension', permitActualLossStart: '2026-04-07', asof: '2026-08-31' });
  assert.equal(withheld.applicantFacts.permitHistory.latestPossibleHoldingCompletion, null);
  assert.equal(withheld.applicantFacts.permitHistory.holdingCompleted, false);
});

test('Final C: mandatory issuance July 1 resumes July 2; overlapping and same-day variants', t => {
  const history = { ...permit, permitCreditInterruption: 'Yes', asof: '2026-09-30' };
  const event = loss('revocation', '2026-06-01', { reissueRequired: 'Yes', permitReissueDate: '2026-07-01' });
  const result = calculate(t, { ...history, permitLossPeriods: [event, loss('suspension', '2026-06-15')] });
  assert.equal(result.intermediate.dateISO, '2026-10-01');
  assert.equal(result.applicantFacts.permitHistory.holdingCompleted, false);
  assert.equal(result.applicantFacts.permitHistory.nightHoursComplete, true);
  const sameDay = buildEligibility({ ...baseline, ...history, asof: '2026-08-31',
    permitLossPeriods: [{ ...event, permitReissueDate: '2026-06-01' }] });
  assert.equal(sameDay.intermediate.dateISO, '2026-09-01');
});

test('Final D: accepted written and skills orders preserve ordinary Intermediate renewal', t => {
  const result = calculate(t, { ...license, trafficHistory: 'Yes', trafficDate: '2026-09-04',
    trafficClassification: 'nonalcoholic', examinationOrders: [order('ordinary_renewal', ['written', 'skills'],
      'accepted', { written: '2026-12-09', skills: '2026-12-10' })] });
  assert.equal(result.transactions.ordinaryRenewal.dateISO, '2026-12-10');
  assert.equal(result.transactions.ordinaryRenewal.gdlLookbacks, 'not_applicable');
  assert.equal(result.full.dateISO, '2027-09-05');
  assert.equal(result.transactions.reapplication, null);
});

test('Final E: DOR accepts skills after actual reinstatement and before credential return', t => {
  const result = calculate(t, { ...license, credentialExpiry: '2027-02-15', credentialValidity: 'withheld',
    asof: '2027-01-15', actualReinstatementDate: '2027-01-10', reinstatementFrom: 'suspension',
    trafficHistory: 'Yes', trafficDate: '2026-09-04', examinationOrders: [
      order('credential_return', ['skills'], 'accepted', { skills: '2027-01-15' })] });
  assert.equal(result.transactions.credentialReturn.dateISO, '2027-01-15');
  assert.equal(result.transactions.credentialReturn.gdlLookbacks, 'not_applicable');
  assert.notEqual(result.applicantStatus.primary, 'Valid');
  assert.equal(result.transactions.reapplication, null);
});

test('Final F: pending order preserves established validity; actual withdrawal takes effect', t => {
  const pending = { ...order('existing_credential', ['vision'], 'pending'), deadline: '2026-12-09' };
  const result = calculate(t, { ...license, examinationOrders: [pending] });
  assert.equal(result.applicantStatus.primary, 'Valid');
  assert.equal(result.transactions.independentExaminationReview.state, 'review');
  const unverified = buildEligibility({ ...baseline, ...license, credentialValidity: '', examinationOrders: [pending] });
  assert.equal(unverified.applicantStatus.primary, 'Not determined');
  const withdrawn = buildEligibility({ ...baseline, ...license,
    examinationOrders: [{ ...pending, disposition: 'withdrawn' }] });
  assert.equal(withdrawn.applicantStatus.credentialStatus, 'invalidated');
});

test('Final F intake: normalize visible order evidence before evaluating renewal and validity', t => {
  const input = { ...license, functionalIntake: true, restrictedPrivilegeCurrent: 'No',
    examOrderScope: 'ordinary_renewal', examOrderDisposition: 'pending', examOrderSkills: 'Yes' };
  const pending = calculate(t, input);
  assert.equal(pending.transactions.ordinaryRenewal.reason, 'independent_examinations_outstanding');
  assert.equal(pending.applicantStatus.primary, 'Valid');
  const accepted = buildEligibility({ ...baseline, ...input,
    examOrderDisposition: 'accepted', examOrderAcceptedDate: '2026-12-10' });
  assert.equal(accepted.transactions.ordinaryRenewal.dateISO, '2026-12-10');
  assert.equal(accepted.transactions.ordinaryRenewal.independentExaminationsAcceptedOn, '2026-12-10');
});

test('Final G: adjusted Monday deadline supports direct graduation and leaves driving validity expired', t => {
  const evidence = { ...license, dob: '2009-02-10', credentialExpiry: '2026-07-10',
    ordinaryRenewalConfirmed: 'Yes' };
  const result = calculate(t, { ...evidence, asof: '2027-01-11' });
  assert.equal(result.full.dateISO, '2027-01-11');
  assert.equal(result.full.graduation.path, 'renewable_expired_intermediate');
  assert.equal(result.applicantStatus.credentialStatus, 'expired');
  const nextDay = buildEligibility({ ...baseline, ...evidence, asof: '2027-01-12' });
  assert.equal(nextDay.transactions.ordinaryRenewal.state, 'reapplication_required');
  assert.equal(nextDay.full.graduation.prerequisite, 'expiration_reapplication');
});

test('Final H: latest independently qualifying action controls regardless of incident or order', t => {
  const admin = { type: 'administrative_suspension', effectiveDate: '2026-09-16', disposition: 'applicable', incidentId: 'one' };
  const conviction = { type: 'alcohol_conviction', convictionDate: '2026-11-10', disposition: 'applicable', incidentId: 'one' };
  const evidence = { ...baseline, alcoholHistory: 'Yes' };
  assert.equal(calculate(t, { ...evidence, alcoholEvents: [admin, conviction] }).full.dateISO, '2027-11-11');
  for (const [actions, clearance] of [
    [[conviction, { ...admin, effectiveDate: '2026-11-15' }], '2027-11-16'],
    [[conviction, { ...admin, effectiveDate: '2026-11-10' }], '2027-11-11'],
    [[conviction, { ...admin, incidentId: 'two' }], '2027-11-11'],
    [[admin, { ...conviction, disposition: 'removed' }], '2027-09-17']
  ]) assert.equal(buildEligibility({ ...evidence, alcoholEvents: actions }).full.dateISO, clearance);
});

test('Final I: alcohol-related traffic conviction alone controls Full and leaves Intermediate available', t => {
  const evidence = { trafficHistory: 'Yes', trafficDate: '2026-09-04',
    trafficClassification: 'alcohol_related', nonalcoholicTrafficHistory: 'No' };
  const result = calculate(t, evidence);
  assert.equal(result.intermediate.dateISO, '2026-12-10');
  assert.equal(result.full.dateISO, '2027-09-05');
  assert.equal(result.transactions.recordReview.intermediate, false);
});

test('Final J: separate latest dates independently control Intermediate and Full', t => {
  const evidence = { trafficHistory: 'Yes', trafficDate: '2026-11-15', trafficClassification: 'alcohol_related',
    nonalcoholicTrafficHistory: 'Yes', nonalcoholicTrafficDate: '2026-07-01' };
  const result = calculate(t, evidence);
  assert.equal(result.intermediate.dateISO, '2027-01-02');
  assert.equal(result.full.dateISO, '2027-11-16');
  const fields = getApplicableFields({ ...baseline, ...evidence, functionalIntake: true });
  assert.ok(fields.includes('nonalcoholicTrafficDate'));
  assert.ok(!getApplicableFields({ ...baseline, ...evidence, functionalIntake: true,
    alcoholHistory: 'Yes', alcoholDate: '2026-10-01' }).includes('trafficClassification'));
});

test('Final K: use the DOR-recognized administrative date, separate from restricted privilege', t => {
  const evidence = { alcoholHistory: 'Yes', alcoholEvents: [{ type: 'restricted_privilege',
    disposition: 'applicable', recognizedEffectiveDate: '2026-07-16', documentEffectiveDate: '2026-07-20' }] };
  const result = calculate(t, evidence);
  assert.equal(result.calculationFacts.alcoholEventDate, '2026-07-16');
  assert.equal(result.full.dateISO, '2027-07-17');
  const restricted = buildEligibility({ ...baseline, ...evidence, restrictedPrivilegeCurrent: 'Yes' });
  assert.equal(restricted.applicantStatus.primary, 'Not determined');
});
