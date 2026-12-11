/* Local acceptance catalog. This file stays outside the browser build. */
const { mock } = require('node:test');
const { buildEligibility } = require('../gdl-engine-v2');

const base = { dob: '2007-02-15', asof: '2026-12-10', activeLoss: 'No',
  credential: 'None', trafficHistory: 'No', alcoholHistory: 'No' };
const permit = { dob: '2010-01-06', credential: 'Instruction Permit', credentialIssue: '2026-01-06',
  credentialExpiry: '2027-01-06', credentialValidity: 'valid', outstandingRetest: 'No',
  permitHistoryBasis: 'first', hours40: 'Yes', night10: 'Yes' };
const intermediate = { credential: 'Intermediate License', credentialIssue: '2025-02-15',
  credentialExpiry: '2026-12-15', credentialValidity: 'valid', outstandingRetest: 'No' };
const traffic = { trafficHistory: 'Yes', trafficDate: '2026-09-04', trafficClassification: 'nonalcoholic' };
const pending = { transaction: 'existing_credential', credentialType: 'Intermediate License',
  reason: 'Synthetic order for acceptance testing', transactionConfirmed: true,
  components: ['vision'], disposition: 'pending', deadline: '2026-12-09' };
const accepted = { ...pending, transaction: 'ordinary_renewal', disposition: 'accepted',
  components: ['written', 'skills'], acceptedDates: { written: '2026-12-09', skills: '2026-12-10' } };
const historic = { ...permit, asof: '2026-08-30', permitCreditInterruption: 'Yes' };
const suspension = { type: 'suspension', startDate: '2026-04-07', restorationDate: '2026-06-01' };
const early = { ...intermediate, dob: '2009-02-10', asof: '2027-01-11',
  credentialExpiry: '2026-07-10', ordinaryRenewalConfirmed: 'Yes' };

// Outcomes follow the RC1 owner checklist and independent Phase 2 fixtures.
const scenarios = {
  'first-permit': ['First Instruction Permit at age 15', { dob: '2011-12-10' },
    { 'permit.dateISO': '2026-12-10', 'permit.state': 'eligible' }],
  'traditional-intermediate': ['Traditional Intermediate with completed training', permit,
    { 'intermediate.dateISO': '2026-12-10', 'intermediate.issuancePath': 'traditional' }],
  'adult-intermediate': ['Adult Intermediate during the Full traffic lookback', traffic,
    { 'intermediate.dateISO': '2027-03-05', 'intermediate.issuancePath': 'adult', 'full.dateISO': '2027-09-05' }],
  'adult-full': ['Direct Full at age 19 with a clear record', {},
    { 'full.dateISO': '2026-12-10', 'intermediate.state': 'not-applicable' }],
  'nonchemical-reapplication': ['Nonchemical revocation and anticipated reinstatement', {
    dob: '2005-12-10', activeLoss: 'Yes', lossStatus: 'revoked', chemicalRefusal: 'No', restoreDate: '2026-12-15'
  }, { 'transactions.reapplication.state': 'conditional', 'full.dateISO': '2026-12-15' }],
  'chemical-return': ['Confirmed chemical refusal return after actual restoration', {
    ...intermediate, credentialValidity: 'withheld', actualReinstatementDate: '2026-12-09',
    reinstatementFrom: 'chemical_refusal'
  }, { 'transactions.credentialReturn.dateISO': '2026-12-10', 'transactions.credentialReturn.gdlLookbacks': 'not_applicable' }],
  'restored-permit': ['Historical suspension with permit restored June 1', {
    ...historic, permitLossPeriods: [suspension]
  }, { 'intermediate.dateISO': '2026-08-31' }],
  'mandatory-reissue': ['Mandatory new permit issued July 1 after revocation', {
    ...historic, asof: '2026-09-30', permitLossPeriods: [{
      ...suspension, type: 'revocation', reissueRequired: 'Yes', permitReissueDate: '2026-07-01'
    }]
  }, { 'intermediate.dateISO': '2026-10-01' }],
  'ordinary-permit-reissue': ['Day 182 fell during expiration, with reissuance planned', {
    ...permit, asof: '2026-07-07', credentialExpiry: '2026-04-06', permitExpectedReissueDate: '2026-07-09'
  }, { 'intermediate.dateISO': '2026-07-09', 'intermediate.state': 'conditional' }],
  'ordinary-renewal': ['Confirmed Intermediate renewal during a traffic lookback', {
    ...intermediate, ...traffic, ordinaryRenewalConfirmed: 'Yes'
  }, { 'transactions.ordinaryRenewal.dateISO': '2026-12-10', 'full.dateISO': '2027-09-05' }],
  'pending-examination': ['Overdue independent order with confirmed current validity', {
    ...intermediate, examinationOrders: [pending]
  }, { 'applicantStatus.primary': 'Valid', 'transactions.independentExaminationReview.state': 'review' }],
  'multiple-examination-orders': ['Renewal acceptance and a separate pending vision order', {
    ...intermediate, ...traffic, examinationOrders: [accepted, pending]
  }, { 'transactions.ordinaryRenewal.independentExaminationsAcceptedOn': '2026-12-10',
    'applicantFacts.examinations.orders.0.acceptedDates.written': '2026-12-09', 'applicantFacts.examinations.orders.length': 2 }],
  'early-full': ['Valid Intermediate and start of early graduation window', {
    ...early, credentialExpiry: '2027-02-10'
  }, { 'full.graduation.path': 'valid_intermediate', 'full.dateISO': '2027-01-11' }],
  'adjusted-deadline': ['Early graduation on the adjusted 184-day deadline', early,
    { 'full.dateISO': '2027-01-11', 'applicantStatus.credentialStatus': 'expired' }],
  'separate-lookbacks': ['Separate point-assessed and alcohol controlling dates', {
    trafficHistory: 'Yes', trafficDate: '2026-11-15', trafficClassification: 'alcohol_related',
    nonalcoholicTrafficHistory: 'Yes', nonalcoholicTrafficDate: '2026-07-01',
    alcoholHistory: 'Yes', alcoholDate: '2025-12-15'
  }, { 'intermediate.dateISO': '2027-01-02', 'full.dateISO': '2027-11-16' }],
  'restricted-privilege': ['Restricted privilege is separate from unrestricted reinstatement', {
    restrictedPrivilegeCurrent: 'Yes', alcoholHistory: 'Yes', alcoholEvents: [{
      type: 'restricted_privilege', disposition: 'applicable', recognizedEffectiveDate: '2026-07-16'
    }]
  }, { 'calculationFacts.alcoholEventDate': '2026-07-16', 'applicantStatus.primary': 'Not determined' }],
  'leap-day': ['February 29 birth just before the March 1 age-21 threshold', {
    dob: '2008-02-29', asof: '2029-02-28', alcoholHistory: 'Yes', alcoholDate: '2028-11-02'
  }, { 'full.dateISO': '2029-03-01' }],
  'ordered-same-day': ['Reapplication the day after the adjusted renewal deadline', {
    ...early, asof: '2027-01-12'
  }, { 'full.graduation.prerequisite': 'expiration_reapplication',
    'full.graduation.sequence.1.id': 'issue_intermediate', 'full.graduation.sequence.2.id': 'graduate_full' }],
  'nondriver-id': ['Nondriver ID and an independently confirmed concurrent permit', {
    ...permit, credential: 'Nondriver ID', credentialIssue: '2026-09-01', credentialExpiry: '2030-09-01',
    priorHeld: 'Yes', priorCredentialType: 'Instruction Permit', priorCredentialIssue: '2026-01-06',
    priorLicenseExpiry: '2027-01-06', concurrentPermitValid: 'Yes'
  }, { 'presentation.permit.state': 'current' }],
  'age-21': ['Age 21 during an otherwise applicable driving record lookback', { ...traffic, dob: '2005-12-10' },
    { 'full.dateISO': '2026-12-10', 'intermediate.state': 'not-applicable' }],
  'missing-record': ['Missing alcohol date with an independent permit result', {
    dob: '2010-01-06', functionalIntake: true, alcoholHistory: 'Yes'
  }, { canCalculate: true, 'permit.dateISO': '2026-12-10', 'validation.recordErrors.0.field': 'alcoholDate' }],
  'conflicting-dates': ['Credential issuance follows its reported expiration', {
    ...intermediate, credentialExpiry: '2025-02-14'
  }, { canCalculate: false }]
};

const selection = process.argv[2] || '--list';
if (selection === '--list') {
  for (const [id, [label]] of Object.entries(scenarios)) console.log(id.padEnd(30), label);
} else if (selection === '--all' || Object.hasOwn(scenarios, selection)) {
  const chosen = selection === '--all' ? Object.keys(scenarios) : [selection];
  for (const id of chosen) {
    const [description, facts, expected] = scenarios[id];
    const input = { ...base, ...facts };
    // Run the ordinary date validator against the synthetic scenario day.
    mock.timers.enable({ apis: ['Date'], now: new Date(input.asof + 'T12:00:00') });
    let result;
    try { result = buildEligibility(input); }
    finally { mock.timers.reset(); }
    const actual = Object.fromEntries(Object.keys(expected).map(key => [
      key, key.split('.').reduce((item, part) => item?.[part], result) ?? null
    ]));
    const pass = Object.keys(expected).every(key => expected[key] === actual[key]);
    if (!pass) process.exitCode = 1;
    if (selection === '--all') console.log(pass ? 'PASS' : 'FAIL', id, pass ? '' : JSON.stringify({ expected, actual }));
    else console.log(JSON.stringify({
      id, description, pass, input, expected, actual, normalized: result.applicantFacts, validation: result.validation,
      next: result.next, earliestFull: result.earliestFull, transactions: result.transactions, requirements: {
        permit: result.permit?.requirements, intermediate: result.intermediate?.requirements, full: result.full?.requirements
      }
    }, null, 2));
  }
} else {
  console.error('Choose a listed scenario, --list or --all.');
  process.exitCode = 2;
}
