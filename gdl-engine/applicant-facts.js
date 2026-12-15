const { parseApplicantDate, requiresGDLHistory, applyLossEvidence, hasIndependentExamOrder,
  hasSeparateReapplicationRetest, higherCredentialOrderOnly } = require('./input-validation');

const dateFields = [
  'dob', 'asof', 'credentialIssue', 'credentialExpiry', 'priorCredentialIssue',
  'priorLicenseExpiry', 'restoreDate', 'actualReinstatementDate', 'trafficDate',
  'alcoholDate', 'nonalcoholicTrafficDate', 'permitDate', 'originalPermitIssue', 'writtenExamCompletedDate', 'skillsExamCompletedDate',
  'writtenExamRetestOn', 'skillsExamRetestOn', 'intendedIssuanceDate', 'permitExpectedReissueDate'
];

function normalizeApplicantInput(answers) {
  const input = applyLossEvidence(answers);
  input.hasIndependentExamOrder = hasIndependentExamOrder(input);
  input.hasSeparateReapplicationRetest = hasSeparateReapplicationRetest(input);
  input.higherCredentialOrderOnly = higherCredentialOrderOnly(answers);
  if (input.credential === 'None') {
    input.credentialIssue = null;
    input.credentialExpiry = null;
    input.credentialValidity = '';
  }
  if ((input.credential !== 'Nondriver ID' && !(input.projectionMode === true && input.credential === 'Full License')) ||
      input.priorHeld !== 'Yes') {
    input.priorCredentialType = '';
    input.priorCredentialIssue = null;
    input.priorLicenseExpiry = null;
    input.nondriverIdDuringLoss = '';
    input.concurrentPermitValid = '';
  }
  if (input.status === 'none') input.restoreDate = null;
  if (input.status !== 'revoked') input.chemicalRefusal = '';
  if (input.trafficHistory === 'No') {
    input.trafficDate = null;
    input.nonalcoholicTrafficDate = null;
    input.trafficClassificationReview = '';
  }
  if (input.alcoholHistory === 'No') {
    input.alcoholDate = null;
    input.alcoholEvents = [];
  }
  if (input.credential !== 'Instruction Permit' && input.priorCredentialType !== 'Instruction Permit' &&
      !['accepted', 'training_only'].includes(input.permitHistoryBasis)) {
    input.permitDate = null;
    input.hours40 = '';
    input.night10 = '';
  }
  for (const field of dateFields) {
    if (!input[field]) continue;
    // Preserve malformed values as invalid dates so validation can distinguish
    // a bad answer from a missing one.
    const date = parseApplicantDate(input[field]) || new Date(NaN);
    date.setHours(0, 0, 0, 0);
    input[field] = date;
  }
  if (!requiresGDLHistory(input)) {
    input.trafficHistory = '';
    input.alcoholHistory = '';
    input.trafficDate = null;
    input.alcoholDate = null;
  }
  return input;
}

function isoDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : parseApplicantDate(value);
  if (!date || Number.isNaN(date.getTime())) return null;
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const yesNo = answer => answer === 'Yes' ? true : answer === 'No' ? false : null;

function examinationOrderAffects(examinations, transaction, credentialType) {
  return examinations.discretionaryOrderReported === true && (!examinations.orders.length ||
    examinations.orders.some(order => order.transaction === transaction && order.credentialType === credentialType));
}

// Reported facts stay separate from the RC1 projection. An unexpired
// document supplies timing evidence, while its actual validity is a separate
// report. Likewise, a Full License alone supplies no permit completion fact.
function buildApplicantFacts(input, effectiveExpiration, revocation, holding) {
  return {
    birthDate: isoDate(input.dob),
    asOfDate: isoDate(input.asof),
    intendedIssuance: input.intendedCredential ? {
      credentialType: input.intendedCredential,
      dateISO: isoDate(input.intendedIssuanceDate)
    } : null,
    credential: input.credential === 'None' ? null : {
      type: input.credential,
      issueDate: isoDate(input.credentialIssue),
      printedExpirationDate: isoDate(input.credentialExpiry),
      effectiveExpirationDate: isoDate(effectiveExpiration),
      reportedValidity: ['valid', 'invalid', 'withheld'].includes(input.credentialValidity)
        ? input.credentialValidity : 'unknown',
      ordinaryRenewalConfirmed: yesNo(input.ordinaryRenewalConfirmed),
      nondriverIdDuringLoss: yesNo(input.nondriverIdDuringLoss),
      invalidatedByRevocation: revocation.restored && input.credentialIssue < input.actualReinstatementDate &&
        ['Instruction Permit', 'Intermediate License', 'Full License'].includes(input.credential),
      issuedAfterReinstatement: revocation.issuedCredential === input.credential
    },
    previousCredential: input.priorCredentialType ? {
      type: input.priorCredentialType,
      issueDate: isoDate(input.priorCredentialIssue),
      printedExpirationDate: isoDate(input.priorLicenseExpiry),
      concurrentPermitValid: yesNo(input.concurrentPermitValid)
    } : null,
    privilege: {
      status: input.status,
      chemicalRefusal: yesNo(input.chemicalRefusal),
      expectedReinstatementDate: isoDate(input.restoreDate),
      actualReinstatementDate: isoDate(input.actualReinstatementDate),
      reinstatementFrom: input.reinstatementFrom || null,
      independentNonchemicalRevocation: yesNo(input.independentNonchemicalRevocation)
    },
    permitHistory: {
      reportedIssueDate: isoDate(input.permitDate),
      latestIssueDate: isoDate(holding.issue),
      originalQualifyingIssueDate: holding.review && holding.reason === 'missing_original' ? null : isoDate(holding.original),
      printedExpirationDate: isoDate(holding.expiry),
      expectedQualifyingReissueDate: isoDate(input.permitExpectedReissueDate),
      outOfStateCreditAccepted: holding.accepted ? true : null,
      holdingCompleted: holding.completed,
      earliestPossibleHoldingCompletion: holding.review ? null : isoDate(holding.earliestDate),
      latestPossibleHoldingCompletion: holding.review ? null : isoDate(holding.latestDate),
      interruptionReported: input.permitCreditInterruption || null,
      activeLossStartDate: isoDate(input.permitActiveLossStart),
      actualLossStartDate: isoDate(input.permitActualLossStart),
      historicalLossPeriods: (input.permitLossPeriods || []).map(period => ({ type: period.type,
        startDate: isoDate(period.startDate), restorationDate: isoDate(period.restorationDate),
        permitReissueDate: isoDate(period.permitReissueDate), reissueRequired: yesNo(period.reissueRequired) })),
      reportedCompletion: yesNo(input.permitCompletion),
      supervisedHoursComplete: yesNo(input.hours40),
      nightHoursComplete: yesNo(input.night10)
    },
    examinations: {
      reportedOutstandingRetest: yesNo(input.outstandingRetest),
      separateReapplicationRetest: input.hasSeparateReapplicationRetest,
      discretionaryOrderReported: input.hasIndependentExamOrder ? true : yesNo(input.independentExaminationOrder),
      orders: (input.examinationOrders || []).map(order => ({
        transaction: order.transaction, credentialType: order.credentialType, reason: order.reason.trim(),
        components: [...new Set(order.components)], transactionConfirmed: order.transactionConfirmed === true,
        deadline: isoDate(order.deadline), disposition: order.disposition || null,
        acceptedOn: isoDate(order.acceptedOn),
        acceptedDates: Object.fromEntries(order.components.map(name => [name, isoDate(order.acceptedDates?.[name])]))
      })),
      higherCredentialOrderOnly: input.higherCredentialOrderOnly,
      written: { completedDate: isoDate(input.writtenExamCompletedDate), retestOn: isoDate(input.writtenExamRetestOn) },
      skills: { completedDate: isoDate(input.skillsExamCompletedDate), retestOn: isoDate(input.skillsExamRetestOn) }
    },
    reapplication: {
      outstandingCredentials: revocation.outstanding,
      reportedSatisfied: yesNo(input.reapplicationSatisfied),
      independentlyRequired: yesNo(input.reapplicationRequired)
    }
  };
}

module.exports = { normalizeApplicantInput, buildApplicantFacts, isoDate, examinationOrderAffects };
