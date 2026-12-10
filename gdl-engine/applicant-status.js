const { effectiveCredentialExpiry } = require('./gdl-engine');
const { isoDate } = require('./applicant-facts');
const { parseApplicantDate } = require('./input-validation');

function deriveApplicantStatus(facts, transactions, retestingRequired, controllingErrors) {
  const { credential, previousCredential, asOfDate, privilege } = facts;
  const indicators = [];
  const result = (primary, credentialStatus) => ({ primary, credentialStatus, indicators });
  const nondriverId = credential?.type === 'Nondriver ID';
  const concurrentPermit = nondriverId && previousCredential?.type === 'Instruction Permit';
  const document = nondriverId ? concurrentPermit ? previousCredential : null : credential;
  const validThrough = concurrentPermit
    ? isoDate(effectiveCredentialExpiry(document.type, parseApplicantDate(document.printedExpirationDate)))
    : document?.effectiveExpirationDate;
  const validity = document?.invalidatedByRevocation ? 'invalid' : concurrentPermit
    ? previousCredential.concurrentPermitValid === true ? 'valid' : previousCredential.concurrentPermitValid === false ? 'invalid' : 'unknown'
    : document?.reportedValidity;

  if (nondriverId) indicators.push('Nondriver ID');
  if (document && validThrough < asOfDate) indicators.push('Expired');
  if (validity === 'invalid') indicators.push('Invalidated');
  if (retestingRequired) indicators.push(transactions.reapplication?.state === 'requires_issuance'
    ? 'Credential issuance required' : 'Retesting required');
  const renewal = transactions.credentialReturn?.renewalAfterReinstatement || transactions.ordinaryRenewal;
  if (renewal?.state === 'eligible') indicators.push('Renewal eligible');
  if (transactions.credentialReturn?.state === 'eligible') indicators.push('Credential return eligible');
  if (renewal?.state === 'conditional' || transactions.credentialReturn?.state === 'conditional') {
    indicators.push('Conditional eligibility');
  }
  if (privilege.status === 'suspended' || privilege.status === 'revoked') {
    indicators.push('Reinstatement required');
    return result(privilege.status === 'suspended' ? 'Suspended' : 'Revoked', document ? 'withheld_or_restricted' : 'none');
  }
  if (controllingErrors.some(error => error.code === 'conflicting_evidence')) {
    indicators.push('Confirm with DOR');
    return result('Not determined', 'not_determined');
  }
  if (!document) return result('Eligible', 'none');
  if (indicators.includes('Expired')) return result('Eligible', 'expired');
  if (validity === 'invalid' || validity === 'withheld') return result('Eligible', validity === 'invalid' ? 'invalidated' : 'withheld');
  const permitUnaffected = document.type === 'Instruction Permit' &&
    (document.issuedAfterReinstatement || facts.examinations.higherCredentialOrderOnly);
  if (retestingRequired && !permitUnaffected) return result('Eligible', 'retesting_required');
  if (validity === 'valid' && !controllingErrors.length &&
      (permitUnaffected || facts.examinations.reportedOutstandingRetest === false)) {
    indicators.push(document.type);
    return result('Valid', 'valid');
  }
  indicators.push('Confirm with DOR');
  return result('Not determined', 'not_determined');
}

module.exports = { deriveApplicantStatus };
