const test = require('node:test');
const assert = require('node:assert/strict');
const { buildEligibility } = require('../gdl-engine-v2');
const d = s => new Date(`${s}T00:00:00`);
const valid = overrides => ({
  dob: d('2010-01-01'), asof: d('2026-11-05'), credential: 'Instruction Permit', status: 'none',
  credentialIssue: d('2026-05-01'), credentialExpiry: d('2027-01-01'), hours40: 'Yes', night10: 'Yes',
  trafficHistory: 'No', alcoholHistory: 'No',
  ...overrides
});

test('v2 refuses to calculate when applicable required answers are missing', () => {
  const result = buildEligibility({ dob: d('2000-01-01'), asof: d('2026-12-07') });
  assert.equal(result.canCalculate, false);
  assert.equal(result.permit.state, 'blocked');
  assert.ok(result.validation.errors.length > 0);
});

test('point-assessed traffic conviction applies the six-month and twelve-month lookbacks', () => {
  const result = buildEligibility(valid({
    credentialExpiry: d('2027-05-01'), trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: d('2026-09-13')
  }));
  assert.equal(result.canCalculate, true);
  assert.equal(result.calculationFacts.trafficPointLookbackApplied, true);
  assert.equal(result.intermediate.date.toISOString().slice(0,10), '2027-03-14');
  assert.equal(result.full.dateISO, '2027-12-02'); // Jan 1 minus 30 days, after the traffic anniversary.
  assert.equal(result.full.graduation.prerequisite, 'intermediate_issuance');
});

test('point-assessed traffic conviction requires a date but no separate point confirmation', () => {
  const result = buildEligibility(valid({ trafficHistory: 'Yes' }));
  assert.equal(result.canCalculate, true);
  assert.equal(result.permit.state, 'current');
  assert.equal(result.intermediate.state, 'blocked');
  assert.ok(result.validation.recordErrors.some(e => e.field === 'trafficDate'));
  const complete = buildEligibility(valid({ trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: d('2026-09-13') }));
  assert.equal(complete.canCalculate, true);
});

test('valid v2 result includes structured stages, provenance, and notices', () => {
  const result = buildEligibility(valid());
  assert.equal(result.canCalculate, true);
  assert.equal(result.permit.name, 'Instruction Permit');
  assert.ok(Array.isArray(result.permit.requirements));
  assert.ok(result.provenance.ruleCatalogVersion);
  assert.ok(result.notices.length >= 2);
});

test('v2 preserves reapplication scenario with DOR-confirmed points and age-21 full-license path', () => {
  const result = buildEligibility({
    dob: d('2006-06-23'), asof: d('2026-12-08'),
    credential: 'Nondriver ID', credentialIssue: d('2026-07-17'), credentialExpiry: d('2031-07-17'),
    priorHeld: 'Yes', priorCredentialType: 'Full License',
    priorCredentialIssue: d('2025-07-11'), priorLicenseExpiry: d('2027-06-23'),
    status: 'none', trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: d('2026-09-13'),
    alcoholHistory: 'No'
  });
  assert.equal(result.canCalculate, true);
  assert.equal(result.intermediate.date.toISOString().slice(0,10), '2027-03-14');
  assert.equal(result.full.date.toISOString().slice(0,10), '2027-06-23');
});


test('v2 carries prior Instruction Permit history forward from a Nondriver ID record', () => {
  const result = buildEligibility({
    dob: d('2010-10-05'), asof: d('2026-11-05'),
    credential: 'Nondriver ID', credentialIssue: d('2026-10-01'), credentialExpiry: d('2031-10-01'),
    priorHeld: 'Yes', priorCredentialType: 'Instruction Permit',
    priorCredentialIssue: d('2026-03-01'), priorLicenseExpiry: d('2027-03-01'),
    status: 'none', hours40: 'Yes', night10: 'Yes',
    trafficHistory: 'No', alcoholHistory: 'No'
  });
  assert.equal(result.canCalculate, true, JSON.stringify(result.validation.errors));
  assert.equal(result.calculationFacts.reinstatementBase, '2026-11-05');
  assert.ok(result.intermediate.date >= d('2026-11-05'));
});

test('v2 preserves nonchemical revocation reinstatement and alcohol lookback sequence', () => {
  const result = buildEligibility({
    dob: d('2010-10-05'), asof: d('2026-11-05'),
    credential: 'Intermediate License', credentialIssue: d('2026-10-05'), credentialExpiry: d('2029-10-05'),
    status: 'revoked', restoreDate: d('2027-10-01'), chemicalRefusal: 'No',
    trafficHistory: 'No', alcoholHistory: 'Yes', alcoholDate: d('2026-11-02')
  });
  assert.equal(result.canCalculate, true);
  assert.equal(result.permit.date.toISOString().slice(0,10), '2027-10-01');
  assert.equal(result.intermediate.date.toISOString().slice(0,10), '2027-11-03');
});

test('structured Intermediate checklist identifies the controlling point-lookback date', () => {
  const result = buildEligibility(valid({
    credentialExpiry: d('2027-05-01'), trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: d('2026-09-13')
  }));
  const traffic = result.intermediate.requirements.find(r => r.id === 'INTERMEDIATE-TRAFFIC-LOOKBACK');
  assert.equal(traffic.status, 'met');
  assert.equal(traffic.dueDate.toISOString().slice(0,10), '2027-03-14');
  assert.equal(traffic.isControlling, true);
  assert.ok(traffic.sourceRuleIds.includes('GDL-INTERMEDIATE-TRAFFIC-6'));
});

test('completed permit holding period and supervised hours are individually marked complete', () => {
  const result = buildEligibility(valid());
  const byId = Object.fromEntries(result.intermediate.requirements.map(r => [r.id, r]));
  assert.equal(byId['INTERMEDIATE-182-DAY-HOLD'].status, 'met');
  assert.equal(byId['INTERMEDIATE-40-HOURS'].status, 'met');
  assert.equal(byId['INTERMEDIATE-10-NIGHT-HOURS'].status, 'met');
});

test('a future stage date can satisfy a lookback before that stage is reached', () => {
  const result = buildEligibility(valid({
    dob: d('2011-06-01'), credentialIssue: d('2026-06-01'),
    trafficHistory: 'Yes', trafficClassification: 'nonalcoholic', trafficDate: d('2026-06-01')
  }));
  const traffic = result.intermediate.requirements.find(r => r.id === 'INTERMEDIATE-TRAFFIC-LOOKBACK');
  assert.equal(traffic.status, 'met');
});

test('revocation keeps reinstatement and examination steps visible as pending', () => {
  const result = buildEligibility({
    dob:d('2010-10-05'), asof:d('2026-11-05'), credential:'Intermediate License',
    credentialIssue:d('2026-10-05'), credentialExpiry:d('2029-10-05'), status:'revoked',
    restoreDate:d('2027-10-01'), chemicalRefusal:'No', trafficHistory:'No',
    alcoholHistory:'Yes', alcoholDate:d('2026-11-02')
  });
  const ids = Object.fromEntries(result.intermediate.requirements.map(r => [r.id,r]));
  assert.equal(ids['DRIVING-PRIVILEGE-REINSTATEMENT'].status,'pending');
  assert.equal(ids['REQUIRED-EXAMINATIONS'].status,'review');
  assert.equal(ids['INTERMEDIATE-ALCOHOL-LOOKBACK'].dueDate.toISOString().slice(0,10),'2027-11-03');
});
