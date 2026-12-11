const { addDays, retestDeadline } = require('./gdl-engine');
const { isoDate } = require('./applicant-facts');
const { transactionExamGate } = require('./examination-results');
const { parseApplicantDate } = require('./input-validation');

const renewableLicenses = new Set(['Intermediate License', 'Full License']);
const timingRuleIds = ['GDL-ORDINARY-RENEWAL-WINDOW', 'GDL-184-DAY-RETEST'];

function evaluateOrdinaryRenewal(facts, nonChemicalRevocation) {
  const { credential, privilege, examinations } = facts;
  const license = credential?.type === 'Nondriver ID' ? facts.previousCredential : credential;
  if (!renewableLicenses.has(license?.type)) return null;

  const expires = parseApplicantDate(license.printedExpirationDate);
  const opens = isoDate(addDays(expires, -184));
  const deadline = isoDate(retestDeadline(expires));
  const candidate = {
    type: 'ordinary_renewal', credentialType: license.type,
    windowOpens: opens, deadline,
    effectiveExpirationDate: license === credential ? credential.effectiveExpirationDate : null,
    sourceRuleIds: timingRuleIds
  };

  // A record-specific retest remains controlling even inside the date window.
  if (nonChemicalRevocation || examinations.separateReapplicationRetest) {
    return { ...candidate, state: 'reapplication_required', dateISO: null,
      reason: nonChemicalRevocation ? 'nonchemical_revocation_retest' : 'outstanding_retest',
      sourceRuleIds: nonChemicalRevocation
        ? [...timingRuleIds, 'GDL-NONCHEMICAL-RETEST-ALL-RELEVANT'] : timingRuleIds };
  }
  if (facts.reapplication.independentlyRequired || facts.reapplication.outstandingCredentials.includes(license.type)) {
    return { ...candidate, state: 'reapplication_required', dateISO: null,
      reason: 'credential_issuance_outstanding',
      sourceRuleIds: [...timingRuleIds, 'GDL-REAPPLICATION-AFTER-ACTUAL-REINSTATEMENT'] };
  }
  if (privilege.status !== 'none') {
    return { ...candidate, state: 'blocked', dateISO: null, reason: 'active_loss',
      sourceRuleIds: [...timingRuleIds, 'GDL-NO-RENEWAL-DURING-ACTIVE-LOSS'] };
  }
  if (license !== credential || credential.invalidatedByRevocation || ['invalid', 'withheld'].includes(credential.reportedValidity)) {
    return { ...candidate, state: 'review', dateISO: null, reason: 'credential_or_privilege_requires_review' };
  }
  if (facts.asOfDate > deadline) {
    return { ...candidate, state: 'reapplication_required', dateISO: null, reason: 'renewal_deadline_passed' };
  }
  const exam = transactionExamGate(examinations, 'ordinary_renewal', license.type);
  if (exam?.reason) return { ...candidate, state: 'review', dateISO: null, reason: exam.reason };
  // The confirmation is specific to this license and ordinary renewal. A
  // printed expiration, elapsed suspension, or report of no retest cannot
  // independently establish whether DOR will renew, return, or reissue it.
  if ((!exam?.dateISO && credential.ordinaryRenewalConfirmed !== true) ||
      examinations.reportedOutstandingRetest !== false) {
    return { ...candidate, state: 'review', dateISO: null, reason: 'renewal_or_retest_status_unconfirmed' };
  }
  return {
    ...candidate, state: facts.asOfDate < opens ? 'future' : 'eligible',
    dateISO: [opens, facts.asOfDate, exam?.dateISO].filter(Boolean).sort().at(-1),
    independentExaminationsAcceptedOn: exam?.dateISO,
    gdlLookbacks: 'not_applicable',
    sourceRuleIds: [...timingRuleIds, 'GDL-ORDINARY-RENEWAL-LOOKBACK-EXEMPTION']
  };
}

module.exports = { evaluateOrdinaryRenewal };
