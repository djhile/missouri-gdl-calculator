const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { buildEligibility } = require('../gdl-engine-v2');

const bundlePath = path.join(__dirname, '..', 'gdl-engine-v2.browser.js');
const bundle = fs.readFileSync(bundlePath, 'utf8');

function loadBrowserEngine() {
  const context = { window: {}, Date, Set, Map, Object, Array, String, Number, Boolean, Math };
  vm.runInNewContext(bundle, context, { filename: 'gdl-engine-v2.browser.js' });
  return context.window.MissouriGDLEngineV2;
}

test('browser bundle exposes the structured engine and calculates reapplication scenario', () => {
  const engine = loadBrowserEngine();
  assert.equal(typeof engine.buildEligibility, 'function');
  const date = value => new Date(`${value}T00:00:00`);
  const result = engine.buildEligibility({
    dob: date('2006-06-23'), asof: date('2026-11-05'),
    credential: 'Nondriver ID', status: 'none',
    credentialIssue: date('2026-07-17'), credentialExpiry: date('2029-07-17'),
    priorHeld: 'Yes', priorCredentialType: 'Intermediate License',
    priorCredentialIssue: date('2024-06-14'), priorLicenseExpiry: date('2029-10-05'),
    trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: date('2026-09-13'),
    alcoholHistory: 'No', hours40: 'Yes', night10: 'Yes'
  });
  assert.equal(result.canCalculate, true);
  assert.equal(result.intermediate.dateISO, '2027-03-14');
  assert.equal(result.full.dateISO, '2027-06-23');
  assert.ok(result.baseline);
});

test('browser bundle withholds affected issuance when an applicable traffic date is missing', () => {
  const engine = loadBrowserEngine();
  const date = value => new Date(`${value}T00:00:00`);
  const result = engine.buildEligibility({
    dob: date('2006-06-23'), asof: date('2026-11-05'),
    credential: 'None', status: 'none',
    trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: null, alcoholHistory: 'No'
  });
  assert.equal(result.canCalculate, true);
  assert.equal(result.intermediate.state, 'blocked');
  assert.ok(result.permit.dateISO);
  assert.equal(result.full.dateISO, '2027-06-23');
  assert.ok(result.validation.recordErrors.some(error => error.field === 'trafficDate'));
});

test('browser bundle exposes the same independent applicant facts as Node', () => {
  const input = {
    dob: '1998-01-10', asof: '2026-12-08', status: 'none',
    credential: 'Full License', credentialIssue: '2024-01-10', credentialExpiry: '2030-01-10',
    credentialValidity: 'invalid', actualReinstatementDate: '2026-12-01', outstandingRetest: 'Yes'
  };
  const browser = loadBrowserEngine().buildEligibility(input);
  const node = buildEligibility(input);
  assert.equal(browser.canCalculate, true);
  assert.deepEqual(JSON.parse(JSON.stringify(browser.applicantFacts)), node.applicantFacts);
  assert.equal(JSON.stringify(browser.transactions), JSON.stringify(node.transactions));
  assert.deepEqual(JSON.parse(JSON.stringify(browser.applicantStatus)), node.applicantStatus);
});

test('Node and browser agree on post-restoration issuance and examination timing', () => {
  const input = {
    dob: '2007-01-15', asof: '2026-12-08', activeLoss: 'No', credential: 'Full License',
    credentialIssue: '2025-02-01', credentialExpiry: '2028-01-15', credentialValidity: 'valid',
    actualReinstatementDate: '2026-12-01', reinstatementFrom: 'nonchemical_revocation',
    permitCompletion: 'Yes', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-09', alcoholHistory: 'No',
    writtenExamCompletedDate: '2026-08-01', skillsExamCompletedDate: '2026-10-01'
  };
  const browser = loadBrowserEngine().buildEligibility(input);
  const node = buildEligibility(input);
  assert.equal(browser.canCalculate, true);
  assert.equal(JSON.stringify(browser.transactions.reapplication), JSON.stringify(node.transactions.reapplication));
});

test('live HTML renders structured checklists and does not add a separate points-confirmation field', () => {
  const fs = require('node:fs');
  const html = fs.readFileSync(path.join(__dirname,'..','..','Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html'), 'utf8');
  assert.match(html, /Have you received a Point Assessed Traffic Conviction in the past 12 months\?/);
  assert.match(html, /Have you had an Alcohol Related Contact or Enforcement within the last 12 months\?/);
  assert.match(html, /confirm your driving record and controlling dates with Missouri DOR/);
  assert.match(html, /trafficAnswer\.appendChild\(\$\(\"trafficDateWrap\"\)\)/);
  assert.match(html, /alcoholAnswer\.appendChild\(\$\(\"alcoholDateWrap\"\)\)/);
  assert.doesNotMatch(html, /data-step=\"recordDates\"/);
  assert.doesNotMatch(html, /When did those events occur\?/);
  assert.match(html, /function renderStructuredRequirements\(structured\)/);
  assert.match(html, /Affects projected eligibility date/);
  assert.doesNotMatch(html, /trafficPointsAssessed|confirmPointsAssessed|pointsConfirmation/);
});

test('browser and Node share scoped credential validation and independent order review', () => {
  const input = {
    dob: '2007-01-15', asof: '2026-12-08', activeLoss: 'No', credential: 'Full License',
    credentialIssue: '2025-02-01', credentialExpiry: '2027-01-15',
    trafficHistory: 'No', alcoholHistory: 'No',
    examinationOrders: [{ transaction: 'ordinary_renewal', credentialType: 'Full License',
      reason: 'Independent DOR order', components: ['vision'] }]
  };
  const browser = loadBrowserEngine().buildEligibility(input);
  const node = buildEligibility(input);
  assert.equal(browser.canCalculate, true);
  assert.equal(JSON.stringify(browser.validation), JSON.stringify(node.validation));
  assert.equal(JSON.stringify(browser.transactions), JSON.stringify(node.transactions));
  assert.equal(browser.full.dateISO, null);
  assert.equal(browser.applicantStatus.primary, 'Not determined');
});

test('P03 prospective ages, exemptions and recommendation match in source and bundle', () => {
  const input = { dob: '2009-04-01', asof: '2026-12-08', credential: 'None', activeLoss: 'No',
    trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-09-04', alcoholHistory: 'No' };
  const node = buildEligibility(input);
  const browser = loadBrowserEngine().buildEligibility(input);
  assert.equal(node.intermediate.dateISO, '2027-04-01');
  assert.equal(node.full.dateISO, '2027-09-05');
  assert.equal(JSON.stringify(browser.presentation), JSON.stringify(node.presentation));
  assert.equal(JSON.stringify(browser.validation), JSON.stringify(node.validation));
});

test('P04 holding credit, examination timing and direct graduation match in source and bundle', () => {
  const browser = loadBrowserEngine();
  const input = { dob: '2009-03-01', asof: '2026-12-08', credential: 'Instruction Permit', activeLoss: 'No',
    credentialIssue: '2026-06-01', credentialExpiry: '2026-12-01', permitHistoryBasis: 'first',
    functionalIntake: true, trafficHistory: 'No', alcoholHistory: 'No', hours40: 'Yes', night10: 'Yes' };
  const confirmed = buildEligibility(input);
  assert.equal(confirmed.presentation.next.nextLabel, 'Graduate to Intermediate License');
  for (const candidate of [input, { ...input, permitHistoryBasis: 'reissued' }]) {
    const node = buildEligibility(candidate);
    const bundled = browser.buildEligibility(candidate);
    assert.equal(JSON.stringify(bundled.presentation), JSON.stringify(node.presentation));
    assert.equal(JSON.stringify(bundled.validation), JSON.stringify(node.validation));
    assert.equal(JSON.stringify(bundled.applicantFacts.permitHistory), JSON.stringify(node.applicantFacts.permitHistory));
  }
});

test('P04 privilege-loss interval union and material restoration boundary match in source and bundle', () => {
  const browser = loadBrowserEngine();
  const input = { dob: '2009-03-01', asof: '2026-12-08', credential: 'Instruction Permit', activeLoss: 'No',
    credentialIssue: '2026-06-01', credentialExpiry: '2027-06-01', permitHistoryBasis: 'first',
    trafficHistory: 'No', alcoholHistory: 'No', hours40: 'Yes', night10: 'Yes', permitCreditInterruption: 'Yes',
    permitLossPeriods: [{ type: 'suspension', startDate: '2026-08-31', restorationDate: '2026-09-15' },
      { type: 'revocation', startDate: '2026-09-10', restorationDate: '2026-09-20', reissueRequired: 'No' }] };
  for (const candidate of [input, { ...input, trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-07-02' }]) {
    const node = buildEligibility(candidate);
    const bundled = browser.buildEligibility(candidate);
    assert.equal(node.applicantFacts.permitHistory.earliestPossibleHoldingCompletion, '2026-12-20');
    assert.equal(JSON.stringify(bundled.applicantFacts.permitHistory), JSON.stringify(node.applicantFacts.permitHistory));
    assert.equal(JSON.stringify(bundled.presentation), JSON.stringify(node.presentation));
    assert.equal(JSON.stringify(bundled.validation), JSON.stringify(node.validation));
  }
});

test('P06 same-day prerequisites and direct transfer agree in source and browser presentation', () => {
  const base = { dob: '2009-01-07', asof: '2026-12-08', status: 'none',
    trafficHistory: 'No', alcoholHistory: 'No' };
  const browser = loadBrowserEngine();
  for (const input of [
    { ...base, credential: 'Instruction Permit', credentialIssue: '2026-06-09',
      credentialExpiry: '2027-06-09', hours40: 'Yes', night10: 'Yes' },
    { ...base, credential: 'None', outOfStateFullConfirmed: 'Yes' }
  ]) {
    const source = buildEligibility(input);
    const bundle = browser.buildEligibility(input);
    assert.equal(source.full.dateISO, '2026-12-08');
    assert.equal(JSON.stringify(bundle.transactions.earlyGraduation), JSON.stringify(source.transactions.earlyGraduation));
    assert.equal(JSON.stringify(bundle.presentation), JSON.stringify(source.presentation));
  }
});

test('P07 confirmed and unresolved record evidence match in source and browser', () => {
  const base = { dob: '2007-01-15', asof: '2026-12-08', status: 'none', credential: 'None',
    alcoholHistory: 'Yes', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: '2026-07-01' };
  const browser = loadBrowserEngine();
  for (const input of [
    { ...base, alcoholEvents: [{ type: 'administrative_suspension', disposition: 'applicable', effectiveDate: '2026-08-15' }] },
    { ...base, trafficClassificationReview: 'Yes',
      alcoholEvents: [{ type: 'same_incident', disposition: 'applicable', effectiveDate: '2026-09-16', convictionDate: '2026-11-10' }] }
  ]) {
    const node = buildEligibility(input);
    const bundled = browser.buildEligibility(input);
    assert.equal(JSON.stringify(bundled.applicantFacts.record), JSON.stringify(node.applicantFacts.record));
    assert.equal(JSON.stringify(bundled.presentation), JSON.stringify(node.presentation));
    assert.equal(JSON.stringify(bundled.validation.recordErrors), JSON.stringify(node.validation.recordErrors));
  }
});

test('P08 source and bundle agree across the February 28 and March 1 licensing age boundary', () => {
  const input = { dob: '2008-02-29', credential: 'Instruction Permit', credentialIssue: '2025-04-01',
    credentialExpiry: '2026-07-01', status: 'none', hours40: 'Yes', night10: 'Yes',
    trafficHistory: 'No', alcoholHistory: 'No' };
  const browser = loadBrowserEngine();
  assert.equal(browser.parseApplicantDate('2026-02-29'), null);
  for (const [asof, age] of [['2026-02-28', 17], ['2026-03-01', 18]]) {
    const source = buildEligibility({ ...input, asof });
    const bundled = browser.buildEligibility({ ...input, asof });
    assert.equal(bundled.calculationFacts.ageAtCalculationBase, age);
    assert.equal(JSON.stringify(bundled.validation), JSON.stringify(source.validation));
    assert.equal(JSON.stringify(bundled.presentation), JSON.stringify(source.presentation));
  }
});
