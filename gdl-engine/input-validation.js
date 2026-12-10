/*
 * Strict applicant-input validation for the Missouri GDL calculator.
 *
 * Product rule: an answer that can affect the applicant's eligibility path or
 * date is required whenever it applies. A field may be omitted only when its
 * condition genuinely does not apply. This module does not determine legal
 * eligibility; it validates completeness and basic date consistency before
 * buildRoadmap() is called.
 */

const { addDays, addYears, lookbackEligibilityDate } = require('./gdl-engine');

const CREDENTIALS = new Set([
  'None', 'Instruction Permit', 'Intermediate License', 'Full License', 'Nondriver ID'
]);
const PRIVILEGE_STATUSES = new Set(['none', 'suspended', 'revoked']);
const YES_NO = new Set(['Yes', 'No']);
const PRIOR_CREDENTIALS = new Set(['Instruction Permit', 'Intermediate License', 'Full License']);

function privilegeStatus(input) {
  if (!Object.hasOwn(input, 'activeLoss')) return input.status;
  if (input.activeLoss === 'No') return 'none';
  if (input.activeLoss === 'Yes') return input.lossStatus;
  return '';
}

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

function toDate(value) {
  if (!hasValue(value)) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  // Reject invalid calendar dates instead of allowing JavaScript to roll them into another month.
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  const canonical = `${String(date.getFullYear()).padStart(4,'0')}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  return canonical === value ? date : null;
}

function dateOnly(value) {
  const date = toDate(value);
  if (!date) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

// History is a GDL input only for applicants who have not yet reached age 21
// on the calculation date. Preserve the earlier intake for projected transitions.
function requiresGDLHistory(input = {}) {
  const dob=dateOnly(input.dob), asof=dateOnly(input.asof);
  return !dob || !asof || asof < addYears(dob,21);
}

// Permit progress is required only when a permit holder may need the
// Intermediate pathway. A clear adult Full License pathway bypasses it.
function requiresPermitProgress(input = {}) {
  const permitHistory = input.credential === 'Instruction Permit' ||
    (input.credential === 'Nondriver ID' && input.priorHeld === 'Yes' && input.priorCredentialType === 'Instruction Permit');
  if (!permitHistory) return false;
  const dob=dateOnly(input.dob), asof=dateOnly(input.asof);
  if (!dob || !asof) return true;
  const status = privilegeStatus(input);
  const base=(status==='suspended'||status==='revoked') ? dateOnly(input.restoreDate) : asof;
  if (!base) return true;
  if (base>=addYears(dob,21)) return false;
  if (base<addYears(dob,18)) return true;
  for (const [answer,event] of [['trafficHistory','trafficDate'],['alcoholHistory','alcoholDate']]) {
    if (input[answer]==='No') continue;
    if (input[answer]!=='Yes') return true;
    const date=dateOnly(input[event]);
    if (!date || lookbackEligibilityDate(date,12)>base) return true;
  }
  return false;
}

function validateApplicantInput(input = {}) {
  const suppliedPrivilegeQuestion = Object.hasOwn(input, 'activeLoss');
  input = { ...input, status: privilegeStatus(input) };
  const errors = [];
  const add = (field, code, message) => errors.push({ field, code, message });
  const requireValue = (field, message) => {
    if (!hasValue(input[field])) add(field, 'required', message);
  };
  const requireDate = (field, message) => {
    if (!hasValue(input[field])) add(field, 'required', message);
    else if (!toDate(input[field])) add(field, 'invalid_date', `${message} Enter a valid date.`);
  };

  requireDate('dob', 'Enter the applicant date of birth.');
  requireDate('asof', 'Enter the calculation date.');
  requireValue('credential', 'Select the most recent credential, including No credential when applicable.');
  if (suppliedPrivilegeQuestion) {
    if (!YES_NO.has(input.activeLoss)) add('activeLoss', 'required', 'Answer whether you are currently suspended or revoked.');
    if (input.activeLoss === 'Yes' && !['suspended', 'revoked'].includes(input.lossStatus)) {
      add('lossStatus', 'required', 'Select Suspended or Revoked.');
    }
  } else {
    requireValue('status', 'Select No active suspension or revocation, Suspended, or Revoked.');
  }

  if (hasValue(input.credential) && !CREDENTIALS.has(input.credential)) {
    add('credential', 'invalid_choice', 'Select a supported credential option.');
  }
  if (hasValue(input.status) && !PRIVILEGE_STATUSES.has(input.status)) {
    add('status', 'invalid_choice', 'Select Eligible / Active, Suspended, or Revoked.');
  }

  const dob = dateOnly(input.dob);
  const asof = dateOnly(input.asof);
  if (dob && asof && dob > asof) add('dob', 'date_order', 'Date of birth cannot be after the calculation date.');
  if (asof && asof > dateOnly(new Date())) add('asof', 'future_calculation_date', 'The calculation date cannot be in the future.');

  // Phase 2 evidence is optional while RC1 remains the active policy evaluator.
  // Validate supplied evidence without treating an omitted answer as No.
  if (input.credential !== 'None' && hasValue(input.credentialValidity) &&
      !['valid', 'invalid', 'withheld', 'unknown'].includes(input.credentialValidity)) {
    add('credentialValidity', 'invalid_choice', 'Enter valid, invalid, withheld, or unknown for document validity.');
  }
  for (const field of ['permitCompletion', 'outstandingRetest', 'ordinaryRenewalConfirmed',
    'nondriverIdDuringLoss', 'concurrentPermitValid', 'independentNonchemicalRevocation',
    'independentExaminationOrder', 'credentialIssuedAfterReinstatement', 'reapplicationSatisfied']) {
    if (hasValue(input[field]) && !YES_NO.has(input[field])) add(field, 'invalid_choice', 'Choose Yes or No.');
  }
  if (hasValue(input.reinstatementFrom) && !['suspension', 'chemical_refusal', 'nonchemical_revocation'].includes(input.reinstatementFrom)) {
    add('reinstatementFrom', 'invalid_choice', 'Select the prior suspension or revocation type.');
  }
  if (hasValue(input.reinstatementFrom) || hasValue(input.actualReinstatementDate)) {
    requireDate('actualReinstatementDate', 'Enter the date of actual reinstatement.');
    const actual = dateOnly(input.actualReinstatementDate);
    if (actual && dob && actual < dob) add('actualReinstatementDate', 'before_birth', 'Actual reinstatement cannot be before the applicant’s date of birth.');
    if (actual && asof && actual > asof) add('actualReinstatementDate', 'future_reinstatement', 'Actual reinstatement cannot be after the calculation date.');
  }
  for (const field of ['writtenExamCompletedDate', 'skillsExamCompletedDate', 'writtenExamRetestOn', 'skillsExamRetestOn']) {
    if (!hasValue(input[field])) continue;
    requireDate(field, 'Enter a valid examination date.');
    const date = dateOnly(input[field]);
    if (date && dob && date < dob) add(field, 'before_birth', 'The examination date cannot precede birth.');
    if (field.endsWith('CompletedDate') && date && asof && date > asof) {
      add(field, 'future_exam_completion', 'A completed examination cannot be after the calculation date.');
    }
  }
  if (hasValue(input.intendedCredential) || hasValue(input.intendedIssuanceDate)) {
    if (!PRIOR_CREDENTIALS.has(input.intendedCredential)) {
      add('intendedCredential', 'invalid_choice', 'Select the intended driving credential.');
    }
    requireDate('intendedIssuanceDate', 'Enter the intended credential issuance date.');
    const intended = dateOnly(input.intendedIssuanceDate);
    if (intended && asof && intended < asof) add('intendedIssuanceDate', 'past_issuance', 'The intended issuance date cannot precede the calculation date.');
  }

  function checkIssueAge(field, issue, type) {
    if (!dob || !issue) return;
    if (issue < dob) {
      add(field, 'before_birth', 'Credential issue cannot be before the applicant’s date of birth.');
      return;
    }
    const minimumAge = { 'Instruction Permit': 15, 'Intermediate License': 16, 'Full License': 18 }[type];
    if (!minimumAge) return;
    const birthday = addYears(dob, minimumAge);
    // This lower bound permits the documented early graduation window.
    // The printed issue date alone cannot establish how the holder qualified.
    const earliest = type === 'Full License' ? addDays(birthday, -30) : birthday;
    if (issue < earliest) add(field, 'before_minimum_age', 'The issue date is earlier than the standard Missouri eligibility window for this credential. Verify the record with DOR if an exception applies.');
  }

  const issue = dateOnly(input.credentialIssue);
  if (CREDENTIALS.has(input.credential) && input.credential !== 'None') {
    requireDate('credentialIssue', 'Enter the issue date printed on the most recent credential.');
    requireDate('credentialExpiry', 'Enter the expiration date printed on the most recent credential.');
    const expiry = dateOnly(input.credentialExpiry);
    checkIssueAge('credentialIssue', issue, input.credential);
    if (issue && asof && issue > asof) add('credentialIssue', 'future_issue_date', 'The most recent credential issue date cannot be after the calculation date.');
    if (issue && expiry && expiry < issue) add('credentialExpiry', 'date_order', 'Credential expiration cannot be earlier than its issue date.');
  }

  // Nondriver ID is not a privilege status. Ask about prior driver credentials
  // only on this path, and require all dates if a prior credential is reported.
  if (input.credential === 'Nondriver ID') {
    requireValue('priorHeld', 'Indicate whether the applicant previously held an instruction permit or driver license.');
    if (hasValue(input.priorHeld) && !YES_NO.has(input.priorHeld)) {
      add('priorHeld', 'invalid_choice', 'Choose Yes or No.');
    }
    if (input.priorHeld === 'Yes') {
      requireValue('priorCredentialType', 'Select the previous credential type.');
      if (hasValue(input.priorCredentialType) && !PRIOR_CREDENTIALS.has(input.priorCredentialType)) {
        add('priorCredentialType', 'invalid_choice', 'Select a supported previous credential type.');
      }
      requireDate('priorCredentialIssue', 'Enter the previous credential issue date.');
      requireDate('priorLicenseExpiry', 'Enter the previous credential expiration date.');
      const priorIssue = dateOnly(input.priorCredentialIssue);
      const priorExpiry = dateOnly(input.priorLicenseExpiry);
      checkIssueAge('priorCredentialIssue', priorIssue, input.priorCredentialType);
      if (priorIssue && asof && priorIssue > asof) add('priorCredentialIssue', 'future_issue_date', 'The previous credential issue date cannot be after the calculation date.');
      if (priorIssue && priorExpiry && priorExpiry < priorIssue) add('priorLicenseExpiry', 'date_order', 'Previous credential expiration cannot be earlier than its issue date.');
      if (issue && priorIssue && priorIssue > issue &&
          ['Intermediate License', 'Full License'].includes(input.priorCredentialType)) {
        add('priorCredentialIssue', 'after_nondriver_id', 'The former driver license cannot have been issued after the most recent Nondriver ID. A noncommercial instruction permit may coexist with an ID.');
      }
    }
  }

  // A suspension or revocation cannot produce a conditional projection without
  // a stated expected full-reinstatement date. Never silently substitute today.
  if (input.status === 'suspended' || input.status === 'revoked') {
    requireDate('restoreDate', 'Enter the expected full-reinstatement date to calculate eligibility after a suspension or revocation.');
    const restore = dateOnly(input.restoreDate);
    if (restore && asof && restore < asof) {
      add('restoreDate', 'past_reinstatement_date', 'The reinstatement date is before the calculation date. If reinstatement has already occurred, change the privilege status to Eligible / Active.');
    }
  }

  if (input.status === 'revoked') {
    requireValue('chemicalRefusal', 'Indicate whether the revocation is a Chemical Refusal Revocation.');
    if (hasValue(input.chemicalRefusal) && !YES_NO.has(input.chemicalRefusal)) {
      add('chemicalRefusal', 'invalid_choice', 'Choose Yes or No for Chemical Refusal Revocation.');
    }
  }

  // History questions themselves must be answered. Event dates are required
  // only when the corresponding event history is Yes.
  if (requiresGDLHistory(input)) {
    requireValue('trafficHistory', 'Answer whether the applicant has a traffic conviction history.');
    requireValue('alcoholHistory', 'Answer whether the applicant has an alcohol-related contact or offense history.');
    for (const field of ['trafficHistory', 'alcoholHistory']) {
      if (hasValue(input[field]) && !YES_NO.has(input[field])) add(field, 'invalid_choice', 'Choose Yes or No.');
    }
    if (input.trafficHistory === 'Yes') {
      requireDate('trafficDate', 'Enter the date of the most recent point-assessed traffic conviction.');
    }
    if (input.alcoholHistory === 'Yes') requireDate('alcoholDate', 'Enter the most recent applicable alcohol-related event date.');

    for (const [answer, field, label] of [['trafficHistory', 'trafficDate', 'Traffic conviction date'], ['alcoholHistory', 'alcoholDate', 'Alcohol-related event date']]) {
      if (input[answer] !== 'Yes') continue;
      const event = dateOnly(input[field]);
      if (event && dob && event < dob) add(field, 'before_birth', `${label} cannot be before the applicant's date of birth.`);
      if (event && asof && event > asof) {
        add(field, 'future_event_date', `${label} cannot be after the calculation date.`);
      }
    }
  }

  // A current Instruction Permit needs its printed issue date (already captured
  // as credentialIssue) and explicit Yes/No answers for both supervised-hour
  // thresholds. These questions do not apply after the permit stage is complete.
  const permitProgressApplies = requiresPermitProgress(input);
  if (permitProgressApplies) {
    if (hasValue(input.hours40) && !YES_NO.has(input.hours40)) add('hours40', 'invalid_choice', 'Choose Yes or No for completion of 40 supervised hours.');
    if (hasValue(input.night10) && !YES_NO.has(input.night10)) add('night10', 'invalid_choice', 'Choose Yes or No for completion of 10 nighttime hours.');
    requireValue('hours40', 'Answer whether the required 40 supervised driving hours are complete.');
    requireValue('night10', 'Answer whether the required 10 nighttime driving hours are complete.');
  }

  return {
    valid: errors.length === 0,
    errors,
    applicableFields: getApplicableFields(input)
  };
}

function getApplicableFields(input = {}) {
  input = { ...input, status: privilegeStatus(input) };
  const fields = new Set(['dob', 'asof', 'credential', Object.hasOwn(input, 'activeLoss') ? 'activeLoss' : 'status']);
  if (input.activeLoss === 'Yes') fields.add('lossStatus');
  if (requiresGDLHistory(input)) { fields.add('trafficHistory'); fields.add('alcoholHistory'); }
  if (input.credential && input.credential !== 'None') {
    fields.add('credentialIssue');
    fields.add('credentialExpiry');
  }
  if (input.credential === 'Nondriver ID') {
    fields.add('priorHeld');
    if (input.priorHeld === 'Yes') {
      fields.add('priorCredentialType');
      fields.add('priorCredentialIssue');
      fields.add('priorLicenseExpiry');
    }
  }
  if (input.status === 'suspended' || input.status === 'revoked') fields.add('restoreDate');
  if (input.status === 'revoked') fields.add('chemicalRefusal');
  if (requiresGDLHistory(input) && input.trafficHistory === 'Yes') {
    fields.add('trafficDate');
  }
  if (requiresGDLHistory(input) && input.alcoholHistory === 'Yes') fields.add('alcoholDate');
  const permitProgressApplies = requiresPermitProgress(input);
  if (permitProgressApplies) {
    fields.add('hours40');
    fields.add('night10');
  }
  return [...fields];
}

module.exports = { validateApplicantInput, getApplicableFields, requiresGDLHistory, requiresPermitProgress, parseApplicantDate: toDate, privilegeStatus };
