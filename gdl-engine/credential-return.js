const { effectiveCredentialExpiry, retestDeadline } = require('./gdl-engine');
const { isoDate } = require('./applicant-facts');
const { transactionExamGate } = require('./examination-results');
const { parseApplicantDate } = require('./input-validation');

const driverLicenses = new Set(['Intermediate License', 'Full License']);
const returnRule = 'GDL-RETURN-AFTER-REINSTATEMENT';

function evaluateCredentialReturn(facts, raw) {
  const { credential, privilege, examinations, asOfDate } = facts;
  const surrenderNondriverId = credential?.type === 'Nondriver ID';
  const license = surrenderNondriverId ? facts.previousCredential : credential;
  if (!driverLicenses.has(license?.type)) return null;
  if (credential.issuedAfterReinstatement) return null;

  const activeLoss = privilege.status !== 'none';
  const actual = privilege.actualReinstatementDate;
  if (!activeLoss && !actual && credential.nondriverIdDuringLoss !== true) return null;

  const transactionDate = activeLoss ? privilege.expectedReinstatementDate : actual ? asOfDate : null;
  const printedExpiry = parseApplicantDate(license.printedExpirationDate);
  const deadline = isoDate(retestDeadline(printedExpiry));
  const validThrough = isoDate(effectiveCredentialExpiry(license.type, printedExpiry));
  const result = {
    type: 'credential_return', credentialType: license.type, deadline, validThrough,
    surrenderNondriverId, dateISO: null, sourceRuleIds: [returnRule, 'GDL-184-DAY-RETEST']
  };
  const supportedLoss = activeLoss
    ? privilege.status === 'suspended' || privilege.chemicalRefusal === true
    : ['suspension', 'chemical_refusal'].includes(privilege.reinstatementFrom);
  if (raw.reapplicationRequired || transactionDate > deadline) {
    return { ...result, state: 'reapplication_required', reapplyOnOrAfter: transactionDate };
  }
  if (!supportedLoss || !transactionDate ||
      examinations.reportedOutstandingRetest !== false ||
      (surrenderNondriverId && credential.nondriverIdDuringLoss !== true) ||
      credential.reportedValidity === 'invalid') {
    return { ...result, state: 'review', reason: 'confirm_credential_and_retest_status' };
  }
  if (transactionDate > validThrough) {
    const renewalExam = transactionExamGate(examinations, 'ordinary_renewal', license.type);
    if ((!renewalExam?.dateISO && credential.ordinaryRenewalConfirmed !== true) || renewalExam?.reason) {
      return { ...result, state: 'review', reason: 'confirm_post_reinstatement_renewal' };
    }
    return { ...result, state: 'not_applicable', reason: 'credential_expired',
      renewalAfterReinstatement: {
        type: 'ordinary_renewal', credentialType: license.type, deadline,
        state: activeLoss ? 'conditional' : surrenderNondriverId ? 'conditional' : 'eligible',
        dateISO: [transactionDate, renewalExam?.dateISO].filter(Boolean).sort().at(-1),
        independentExaminationsAcceptedOn: renewalExam?.dateISO,
        surrenderNondriverId, gdlLookbacks: 'not_applicable',
        sourceRuleIds: [...result.sourceRuleIds, 'GDL-ORDINARY-RENEWAL-LOOKBACK-EXEMPTION']
      } };
  }
  const exam = transactionExamGate(examinations, 'credential_return', license.type);
  if (exam?.reason) return { ...result, state: 'review', reason: exam.reason };
  if (!['valid', 'withheld'].includes(credential.reportedValidity)) {
    return { ...result, state: 'review', reason: 'confirm_document_returnability' };
  }
  return { ...result, state: activeLoss || surrenderNondriverId ? 'conditional' : 'eligible',
    dateISO: [transactionDate, exam?.dateISO].filter(Boolean).sort().at(-1),
    independentExaminationsAcceptedOn: exam?.dateISO, gdlLookbacks: 'not_applicable' };
}

module.exports = { evaluateCredentialReturn };
