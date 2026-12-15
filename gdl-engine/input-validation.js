/*
 * Strict applicant-input validation for the Missouri GDL calculator.
 *
 * Product rule: an answer that can affect the applicant's eligibility path or
 * date is required whenever it applies. A field may be omitted only when its
 * condition genuinely does not apply. This module does not determine legal
 * eligibility; it validates completeness and basic date consistency before
 * buildRoadmap() is called.
 */

const { addDays, licensingAnniversary, earlyGraduationWindowOpens, effectiveCredentialExpiry,
  lookbackEligibilityDate, retestDeadline, revocationIssuance, permitDocuments } = require('./gdl-engine');
const { evaluateRecordEvidence } = require('./record-evidence');

const CREDENTIALS = new Set([
  'None', 'Instruction Permit', 'Intermediate License', 'Full License', 'Nondriver ID'
]);
const PRIVILEGE_STATUSES = new Set(['none', 'suspended', 'revoked']);
const YES_NO = new Set(['Yes', 'No']);
const PRIOR_CREDENTIALS = new Set(['Instruction Permit', 'Intermediate License', 'Full License']);
const DOCUMENT_VALIDITY = ['valid', 'invalid', 'withheld'];
const EXAM_TRANSACTIONS = ['ordinary_renewal', 'existing_credential', 'credential_return', 'issuance', 'reapplication'];

function priorCredentialApplies(input) {
  if (input.credential === 'Nondriver ID') return true;
  const dob = dateOnly(input.dob), asof = dateOnly(input.asof);
  return input.projectionMode === true && input.credential === 'Full License' &&
    Boolean(dob && asof && asof < licensingAnniversary(dob, 18));
}

function transactionQuestionFields(input) {
  const fields = [];
  if (!input.functionalIntake) return fields;
  const status = privilegeStatus(input);
  const resting = status === 'none';
  const activeChemical = status === 'revoked' && input.chemicalRefusal === 'Yes';
  const historicalChemical = input.restorationReported === 'Yes' && input.reinstatementFrom === 'chemical_refusal';
  const couldReturn = status === 'suspended' || activeChemical ||
    (input.restorationReported === 'Yes' && ['suspension', 'chemical_refusal'].includes(input.reinstatementFrom));
  const hasId = input.credential === 'Nondriver ID' && input.priorHeld === 'Yes';
  const type = hasId ? input.priorCredentialType : input.credential;
  const license = ['Intermediate License', 'Full License'].includes(type);
  const issue = dateOnly(input.credentialIssue);
  const restored = input.restorationReported === 'Yes' ? dateOnly(input.actualReinstatementDate) : null;
  const actual = dateOnly(input.asof);
  const evaluationDate = resting ? actual : dateOnly(input.restoreDate);
  const expiry = dateOnly(hasId ? input.priorLicenseExpiry : input.credentialExpiry);
  const deadline = expiry && retestDeadline(expiry);
  const revocationInput = { ...input, status, credentialIssue: issue,
    actualReinstatementDate: restored,
    independentNonchemicalRevocation: input.drivingLossPeriods || activeChemical || historicalChemical
      ? input.independentNonchemicalRevocation : ''
  };
  const revocation = revocationIssuance(revocationInput, status === 'revoked' || status === 'suspended');
  const affectedByRevocation = revocation.outstanding.includes(type);
  const expiryRetest = Boolean(PRIOR_CREDENTIALS.has(type) && evaluationDate && deadline && evaluationDate > deadline);
  const voluntaryIdReapplication = hasId && license && (!couldReturn || input.nondriverIdDuringLoss === 'No');
  if (!hasId && (license || type === 'Instruction Permit')) {
    fields.push('examOrderScope');
    if (input.examOrderScope) {
      fields.push('examOrderDisposition', 'examOrderDeadline', 'examOrderWritten',
        'examOrderSkills', 'examOrderVision', 'examOrderRoadSigns');
      if (input.examOrderDisposition === 'accepted') fields.push('examOrderAcceptedDate');
    }
  }
  if (resting || input.restorationReported === 'Yes') fields.push('restorationReported');
  if (input.restorationReported === 'Yes') fields.push('actualReinstatementDate', 'reinstatementFrom');
  if (activeChemical || historicalChemical) {
    fields.push('independentNonchemicalRevocation');
  }
  if (hasId && type === 'Instruction Permit' && resting) fields.push('concurrentPermitValid');
  if (hasId && license && couldReturn) fields.push('nondriverIdDuringLoss');
  if (license && (resting || couldReturn) && !affectedByRevocation && !expiryRetest &&
      (!hasId || (couldReturn && input.nondriverIdDuringLoss === 'Yes'))) {
    fields.push('outstandingRetest');
    if (couldReturn && expiry && evaluationDate && evaluationDate <= effectiveCredentialExpiry(type, expiry)) {
      fields.push('credentialValidity');
    }
    const renewingAfterReturn = couldReturn && expiry && evaluationDate &&
      evaluationDate > effectiveCredentialExpiry(type, expiry);
    if (expiry && evaluationDate && (resting && !couldReturn || renewingAfterReturn) &&
        evaluationDate >= addDays(expiry, -184) && evaluationDate <= deadline &&
        input.outstandingRetest !== 'Yes' && input.reapplicationRequired !== 'Yes') fields.push('ordinaryRenewalConfirmed');
  }
  const examEvidenceApplies = revocation.outstanding.length || expiryRetest ||
    voluntaryIdReapplication || hasSeparateReapplicationRetest(input);
  if (type === 'Full License' && evaluationDate && dateOnly(input.dob) &&
      evaluationDate < licensingAnniversary(dateOnly(input.dob), 18) &&
      (examEvidenceApplies || input.reapplicationRequired === 'Yes')) fields.push('permitCompletion');
  const permitExpiry = dateOnly(permitDocuments(input).expiry);
  const dob = dateOnly(input.dob);
  if (examEvidenceApplies || (dob && permitExpiry && permitExpiry < licensingAnniversary(dob, 18) && permitHistoryInquiry(input))) {
    fields.push('writtenExamCompletedDate', 'skillsExamCompletedDate');
    if (dateOnly(input.writtenExamCompletedDate)) fields.push('writtenExamRetestOn');
    if (dateOnly(input.skillsExamCompletedDate)) fields.push('skillsExamRetestOn');
    if (dateOnly(input.writtenExamCompletedDate) || dateOnly(input.skillsExamCompletedDate)) {
      fields.push('intendedCredential');
      if (PRIOR_CREDENTIALS.has(input.intendedCredential)) fields.push('intendedIssuanceDate');
    }
  }
  if (revocation.restored && resting && (revocation.outstanding.length ||
      (input.reapplicationSatisfied === 'Yes' &&
        revocationIssuance({ ...revocationInput, reapplicationSatisfied: '' }, false).outstanding.length))) {
    fields.push('reapplicationSatisfied');
  }
  if (revocation.restored && input.credentialValidity === 'valid' && issue && restored && +issue === +restored) {
    fields.push('credentialIssuedAfterReinstatement');
  }
  const birth = dateOnly(input.dob);
  if (input.credential === 'None' && birth && actual && actual >= licensingAnniversary(birth, 16) && actual < licensingAnniversary(birth, 18)) {
    fields.push('outOfStateFullConfirmed');
  }
  return fields;
}

function hasIndependentExamOrder(input) {
  return input.independentExaminationOrder === 'Yes' || (Array.isArray(input.examinationOrders) && input.examinationOrders.length > 0);
}

// The legacy aggregate flag described the same exam as outstandingRetest.
// Structured orders carry separate evidence; a reported complete retest may
// coexist with one of those orders.
function hasSeparateReapplicationRetest(input) {
  return input.outstandingRetest === 'Yes' &&
    (input.independentExaminationOrder !== 'Yes' || input.examinationOrders?.length > 0);
}

function higherCredentialOrderOnly(input) {
  return input.credential === 'Instruction Permit' && Array.isArray(input.examinationOrders) &&
    input.examinationOrders.length > 0 &&
    input.examinationOrders.every(order => order && ['issuance', 'reapplication'].includes(order.transaction) &&
      ['Intermediate License', 'Full License'].includes(order.credentialType));
}

function privilegeStatus(input) {
  if (!Object.hasOwn(input, 'activeLoss')) return input.status;
  if (input.activeLoss === 'No') return 'none';
  if (input.activeLoss === 'Yes') return input.lossStatus;
  return '';
}

function applyLossEvidence(answers) {
  const input = { ...answers, status: privilegeStatus(answers) };
  if (Array.isArray(input.drivingLossPeriods)) normalizeDrivingLossPeriods(input);
  if (input.functionalIntake && !input.examinationOrders && PRIOR_CREDENTIALS.has(input.credential) &&
      EXAM_TRANSACTIONS.includes(input.examOrderScope)) {
    const components = ['written', 'skills', 'vision', 'roadSigns'].filter(name =>
      input['examOrder' + name[0].toUpperCase() + name.slice(1)] === 'Yes');
    input.examinationOrders = [{
      transaction: input.examOrderScope, credentialType: input.credential, transactionConfirmed: true,
      reason: 'Independent Missouri DOR examination order', components,
      disposition: input.examOrderDisposition, deadline: input.examOrderDeadline,
      acceptedOn: input.examOrderDisposition === 'accepted' ? input.examOrderAcceptedDate : null
    }];
  }
  const actions = Array.isArray(input.examinationOrders) ? input.examinationOrders.filter(order =>
    order?.transactionConfirmed === true && order.credentialType === input.credential) : [];
  if (actions.some(order => ['withdrawn', 'reapplication_required'].includes(order.disposition))) {
    input.credentialValidity = 'invalid';
  } else if (actions.some(order => order.disposition === 'restricted')) {
    input.credentialValidity = 'withheld';
  }
  if (actions.some(order => order.disposition === 'reapplication_required')) input.reapplicationRequired = 'Yes';
  if (!input.functionalIntake) return input;
  if (input.restorationReported !== 'Yes') {
    input.actualReinstatementDate = null;
    input.reinstatementFrom = '';
    input.credentialIssuedAfterReinstatement = '';
  }
  if (!input.drivingLossPeriods && !(input.status === 'revoked' && input.chemicalRefusal === 'Yes') &&
      input.reinstatementFrom !== 'chemical_refusal') {
    input.independentNonchemicalRevocation = '';
  }
  return input;
}

// Preserve each action for transaction rules. Permit credit uses the existing
// interval calculation, which counts an overlapping interruption only once.
function normalizeDrivingLossPeriods(input) {
  const asof = dateOnly(input.asof), dob = dateOnly(input.dob);
  const seen = new Set();
  const current = [];
  const prior = [];
  for (const row of input.drivingLossPeriods) {
    const start = dateOnly(row?.startDate), end = dateOnly(row?.restorationDate);
    if (!row || typeof row.startDate !== 'string' || typeof row.restorationDate !== 'string') {
      input.drivingLossReview = true;
      continue;
    }
    const key = [row.type, row.startDate, row.restorationDate, Boolean(row.projected),
      row.type === 'revocation' ? row.chemicalRefusal : ''].join('|');
    const reissue = dateOnly(row.permitReissueDate);
    const invalidReissue = row.permitReissueDate && (!reissue || row.projected || row.type !== 'revocation' ||
      row.chemicalRefusal !== 'No' || reissue < end || (asof && reissue > asof));
    if (!start || !end || end < start || (dob && start < dob) || (asof && start > asof) ||
        (!row.projected && asof && end > asof) || !['suspension', 'revocation'].includes(row.type) ||
        (row.type === 'revocation' && !YES_NO.has(row.chemicalRefusal)) || seen.has(key) || invalidReissue) {
      input.drivingLossReview = true;
      continue;
    }
    seen.add(key);
    (row.projected ? current : prior).push(row);
  }
  const active = ['suspended', 'revoked'].includes(input.status);
  const action = current[0];
  if (current.length !== Number(active) || (action && action.type !==
      (input.status === 'revoked' ? 'revocation' : 'suspension'))) input.drivingLossReview = true;
  prior.sort((a, b) => b.restorationDate.localeCompare(a.restorationDate) ||
    b.startDate.localeCompare(a.startDate) || a.type.localeCompare(b.type) ||
    (a.chemicalRefusal || '').localeCompare(b.chemicalRefusal || ''));
  const latest = prior[0];
  const standard = row => row.type === 'revocation' && row.chemicalRefusal === 'No';
  const issue = dateOnly(input.credentialIssue);
  const unresolved = prior.some(row => standard(row) &&
    (!PRIOR_CREDENTIALS.has(input.credential) || !issue || issue <= dateOnly(row.restorationDate)));
  input.independentNonchemicalRevocation = unresolved ? 'Yes' : 'No';
  input.restorationReported = latest ? 'Yes' : input.restorationReported;
  input.actualReinstatementDate = latest?.restorationDate || '';
  input.reinstatementFrom = !latest ? '' : latest.type === 'suspension' ? 'suspension' :
    standard(latest) ? 'nonchemical_revocation' : 'chemical_refusal';
  input.restoreDate = action?.restorationDate || '';
  input.chemicalRefusal = action?.chemicalRefusal || '';
  if (action?.type === 'suspension' && !input.suspensionRecordType) input.suspensionRecordType = 'suspension';
  input.permitActiveLossStart = action?.startDate || '';
  input.permitActualLossStart = latest?.startDate || '';
  input.permitActualLossRequiresReissue = latest ? standard(latest) : undefined;
  input.permitActualReissueDate = dateOnly(latest?.permitReissueDate);
  input.permitLossPeriods = prior.slice(1).map(row => ({
    ...row, reissueRequired: standard(row) ? 'Yes' : undefined
  }));
  if (current.length || prior.length) input.permitCreditInterruption = 'Yes';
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

// These answers control particular transactions. Structural validation can
// still succeed so that independently supported facts and paths remain visible.
function credentialEvidence(input) {
  const fields = [];
  const errors = [];
  const result = { fields, errors };
  const asof = dateOnly(input.asof);
  const expiry = dateOnly(input.credentialExpiry);
  if (!Object.hasOwn(input, 'activeLoss') || privilegeStatus(input) !== 'none' ||
      !PRIOR_CREDENTIALS.has(input.credential) || !asof || !expiry) return result;
  const unexpired = effectiveCredentialExpiry(input.credential, expiry) >= asof;
  const actual = dateOnly(input.actualReinstatementDate);
  const issue = dateOnly(input.credentialIssue);
  const nonchemical = actual && (input.reinstatementFrom === 'nonchemical_revocation' ||
    input.independentNonchemicalRevocation === 'Yes');
  if (nonchemical && issue && issue < actual) return result;
  const retainedPermit = input.credential === 'Instruction Permit' && input.credentialValidity === 'valid' &&
    ((nonchemical && issue && (issue > actual ||
      (+issue === +actual && input.credentialIssuedAfterReinstatement === 'Yes'))) ||
     higherCredentialOrderOnly(input));
  const affected = { credential: input.credential };
  const add = (field, code, message, blocksIssuance = false) =>
    errors.push({ ...affected, field, code, message, blocksIssuance });
  if (unexpired) {
    fields.push('credentialValidity');
    if (!DOCUMENT_VALIDITY.includes(input.credentialValidity)) {
      add('credentialValidity', 'required', 'Confirm the status of the driving credential with Missouri DOR.');
    }
  }
  if (unexpired && !retainedPermit) {
    fields.push('outstandingRetest');
    if (!YES_NO.has(input.outstandingRetest)) {
      add('outstandingRetest', 'required', 'Confirm with Missouri DOR whether complete reapplication examinations remain outstanding.', true);
    }
  }
  const confirmedReturn = actual && ['suspension', 'chemical_refusal'].includes(input.reinstatementFrom);
  if (unexpired && ['invalid', 'withheld'].includes(input.credentialValidity) && !confirmedReturn &&
      input.outstandingRetest !== 'Yes') {
    fields.push('reapplicationRequired');
    if (!YES_NO.has(input.reapplicationRequired)) {
      add('reapplicationRequired', 'required', 'Confirm with Missouri DOR whether a new application is required.', true);
    }
  }
  if (unexpired && input.credentialValidity === 'valid' &&
      (input.reapplicationRequired === 'Yes' ||
        (hasSeparateReapplicationRetest(input) && !retainedPermit))) {
    add('credentialValidity', 'conflicting_evidence', 'Confirm the claimed credential validity and outstanding reapplication examinations with Missouri DOR.', true);
  }
  return result;
}

// Only ask for a GDL record where a reachable transaction uses it. Keep the
// independent privilege and exam questions even when the GDL history drops out.
function requiresGDLHistory(input = {}) {
  const dob = dateOnly(input.dob), asof = dateOnly(input.asof);
  if (!dob || !asof) return true;
  const age21 = licensingAnniversary(dob, 21);
  if (asof >= age21) return false;
  const status = privilegeStatus(input);
  const expected = dateOnly(input.restoreDate);
  if (['suspended', 'revoked'].includes(status) && expected && expected >= age21) return false;
  if (!input.functionalIntake || status !== 'none' || input.credential !== 'Full License' ||
      input.restorationReported === 'Yes' || input.outstandingRetest !== 'No' ||
      input.reapplicationRequired === 'Yes' || input.restrictedPrivilegeCurrent === 'Yes') return true;
  const expires = dateOnly(input.credentialExpiry);
  const current = expires && expires >= asof && input.credentialValidity === 'valid';
  const renewable = expires && expires < asof && asof <= retestDeadline(expires) &&
    input.ordinaryRenewalConfirmed === 'Yes' && !['invalid', 'withheld'].includes(input.credentialValidity);
  return !current && !renewable;
}

function permitHistoryInquiry(input) {
  if (!['Instruction Permit', 'None', 'Nondriver ID'].includes(input.credential) ||
      (input.credential === 'Nondriver ID' && ['Intermediate License', 'Full License'].includes(input.priorCredentialType))) return false;
  const dob=dateOnly(input.dob), asof=dateOnly(input.asof);
  if (!dob || !asof) return true;
  const status = privilegeStatus(input);
  const base=(status==='suspended'||status==='revoked') ? dateOnly(input.restoreDate) : asof;
  const adult = licensingAnniversary(dob, 18);
  if (asof >= adult || base >= adult || input.permitCompletion === 'Yes') return false;
  const { intermediateTraffic: traffic, alcohol } = evaluateRecordEvidence(input, dateOnly);
  return !(traffic && lookbackEligibilityDate(traffic, 6) >= adult ||
    alcohol && lookbackEligibilityDate(alcohol, 12) >= adult);
}

// The latest printed issue date may be a renewal or duplicate. Only the
// original qualifying date can establish that training could improve the path.
function requiresPermitProgress(input = {}) {
  if (!permitHistoryInquiry(input)) return false;
  const { issue } = permitDocuments(input);
  const basis = input.permitHistoryBasis;
  if ((!issue && !['accepted', 'training_only'].includes(basis)) || (input.functionalIntake && !basis)) return false;
  const dob = dateOnly(input.dob);
  const original = basis === 'training_only' ? dateOnly(input.asof)
    : dateOnly(['accepted', 'reissued'].includes(basis) ? input.originalPermitIssue : issue);
  return !dob || !!original && addDays(original, 182) < licensingAnniversary(dob, 18);
}

function parsePermitLossPeriods(value) {
  if (!hasValue(value) || (Array.isArray(value) && !value.length)) return [];
  let rows = value;
  if (typeof rows === 'string') {
    try { rows = JSON.parse(rows); } catch { return null; }
  }
  if (!Array.isArray(rows)) return null;
  return rows.map(row => ({
    type: row?.type, startDate: dateOnly(row?.startDate), restorationDate: dateOnly(row?.restorationDate),
    reissueRequired: row?.type === 'revocation' ? row.reissueRequired : 'No',
    permitReissueDate: dateOnly(row?.permitReissueDate), suppliedReissueDate: hasValue(row?.permitReissueDate)
  }));
}

function permitHistoryEvidence(input) {
  const fields = [], errors = [];
  if (!permitHistoryInquiry(input) || (!input.functionalIntake && !input.permitHistoryBasis)) return { fields, errors };
  const { issue } = permitDocuments(input);
  const basis = input.permitHistoryBasis;
  const dob = dateOnly(input.dob), asof = dateOnly(input.asof);
  const add = (field, code, message) => errors.push({ field, code, message });
  fields.push('permitHistoryBasis');
  const choices = issue ? ['first', 'reissued', 'accepted'] : ['none', 'training_only', 'accepted'];
  if (!choices.includes(basis) && (issue || basis)) {
    add('permitHistoryBasis', 'required', 'Confirm which permit issue date establishes holding credit with Missouri DOR.');
  }
  let original = basis === 'first' ? dateOnly(issue) : null;
  if (['reissued', 'accepted'].includes(basis)) {
    fields.push('originalPermitIssue');
    original = dateOnly(input.originalPermitIssue);
    const latest = dateOnly(issue) || asof;
    if (!original) add('originalPermitIssue', 'required', 'Enter the original qualifying issue date. For out-of-state credit, enter only the start date accepted by Missouri DOR.');
    else if ((dob && original < (basis === 'accepted' ? dob : licensingAnniversary(dob, 15))) || (latest && original > latest)) {
      add('originalPermitIssue', 'date_order', 'The qualifying date must be consistent with the applicant’s age and on or before the latest permit issue or calculation date. Verify it with Missouri DOR.');
    }
  }
  const restoration = dateOnly(input.actualReinstatementDate);
  const active = ['suspended', 'revoked'].includes(input.status);
  const relevantRestoration = restoration && restoration > original;
  const expiry = dateOnly(permitDocuments(input).expiry);
  const mandatoryReissue = (active && (input.independentNonchemicalRevocation === 'Yes' ||
    (input.status === 'revoked' && input.chemicalRefusal === 'No'))) ||
    (relevantRestoration && input.reinstatementFrom === 'nonchemical_revocation' &&
      !(input.credential === 'Instruction Permit' && dateOnly(issue) >= restoration && input.credentialValidity === 'valid'));
  if (original && asof && (mandatoryReissue || (expiry && addDays(original, 182) > expiry))) {
    fields.push('permitExpectedReissueDate');
    const projected = dateOnly(input.permitExpectedReissueDate);
    const expectedRestoration = dateOnly(input.restoreDate);
    if (hasValue(input.permitExpectedReissueDate) && (!projected || projected < asof ||
        (expectedRestoration && projected < expectedRestoration))) {
      add('permitExpectedReissueDate', 'date_order', 'Enter a projected permit issuance date on or after the calculation date and any expected reinstatement.');
    }
  }
  if (original && (active || relevantRestoration || input.permitCreditInterruption === 'Yes') &&
      (!dob || addDays(original, 182) < licensingAnniversary(dob, 18))) {
    fields.push('permitCreditInterruption');
    if (!['Yes', 'No', 'completed'].includes(input.permitCreditInterruption)) {
      add('permitCreditInterruption', 'required', 'Confirm whether a suspension or revocation interrupted the holding period before completion.');
    } else if (input.permitCreditInterruption !== 'Yes' &&
        ((relevantRestoration && restoration < addDays(original, 182)) ||
        (asof && addDays(original, 182) > asof && (input.permitCreditInterruption === 'completed' ||
          active)))) {
      add('permitCreditInterruption', 'date_order', 'The reported holding dates and privilege interruption need confirmation from Missouri DOR.');
    }
    if (input.permitCreditInterruption === 'Yes') {
      for (const [applies, field, end] of [[active, 'permitActiveLossStart', dateOnly(input.restoreDate)],
        [relevantRestoration, 'permitActualLossStart', restoration]]) {
        if (!applies) continue;
        fields.push(field);
        const start = dateOnly(input[field]);
        if (!start || (dob && start < dob) || (asof && start > asof) || (end && start > end)) {
          add(field, 'date_order', 'Enter the first day of this loss on or before reinstatement and the calculation date.');
        }
      }
      fields.push('permitLossPeriods');
      const periods = parsePermitLossPeriods(input.permitLossPeriods);
      if (!periods || periods.some(period => !['suspension', 'revocation'].includes(period.type) ||
          !period.startDate || !period.restorationDate || period.restorationDate < period.startDate ||
          (dob && period.startDate < dob) || (asof && period.restorationDate > asof) ||
          (period.reissueRequired && !YES_NO.has(period.reissueRequired)) ||
          (period.suppliedReissueDate && (!period.permitReissueDate || period.type !== 'revocation' ||
            period.reissueRequired !== 'Yes' || period.permitReissueDate < period.restorationDate ||
            (asof && period.permitReissueDate > asof))))) {
        add('permitLossPeriods', 'date_order', 'Check the type and dates for each additional loss. Use actual reinstatement dates and any verified new permit date.');
      } else if (!active && !relevantRestoration && !periods.length) {
        add('permitLossPeriods', 'required', 'Enter the prior loss periods that affected holding credit.');
      }
    }
  }
  return { fields, errors };
}

function validateApplicantInput(input = {}) {
  const suppliedPrivilegeQuestion = Object.hasOwn(input, 'activeLoss');
  input = applyLossEvidence(input);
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
  if (input.drivingLossReview) add('drivingLossPeriods', 'invalid_history',
    'Complete each privilege loss period with valid dates and remove any duplicate entries.');
  if (input.publicLossHistoryComplete === false) add('publicLossHistoryComplete', 'required',
    'Answer the applicable previous and additional suspension or revocation questions.');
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
      ![...DOCUMENT_VALIDITY, 'unknown'].includes(input.credentialValidity)) {
    add('credentialValidity', 'invalid_choice', 'Enter valid, invalid, or withheld for document validity.');
  }
  for (const field of ['permitCompletion', 'outstandingRetest', 'ordinaryRenewalConfirmed',
    'nondriverIdDuringLoss', 'concurrentPermitValid', 'independentNonchemicalRevocation',
    'independentExaminationOrder', 'credentialIssuedAfterReinstatement', 'reapplicationSatisfied', 'reapplicationRequired', 'outOfStateFullConfirmed',
    'trafficClassificationReview', 'restrictedPrivilegeCurrent']) {
    if (hasValue(input[field]) && !YES_NO.has(input[field])) add(field, 'invalid_choice', 'Choose Yes or No.');
  }
  if (input.examinationOrders !== undefined && (!Array.isArray(input.examinationOrders) ||
    input.examinationOrders.some(order => !order || !EXAM_TRANSACTIONS.includes(order.transaction) ||
      !PRIOR_CREDENTIALS.has(order.credentialType) || typeof order.reason !== 'string' || !order.reason.trim() ||
      !Array.isArray(order.components) || (!order.components.length && !input.examOrderScope) ||
      order.components.some(name => !['written', 'skills', 'vision', 'roadSigns'].includes(name)) ||
      (order.transactionConfirmed !== undefined && typeof order.transactionConfirmed !== 'boolean') ||
      (order.disposition && !['pending', 'accepted', 'withdrawn', 'restricted', 'reapplication_required'].includes(order.disposition)) ||
      (order.deadline && !dateOnly(order.deadline)) ||
      (order.acceptedOn && (!dateOnly(order.acceptedOn) ||
        (asof && dateOnly(order.acceptedOn) > asof) || (dob && dateOnly(order.acceptedOn) < dob))) ||
      Object.entries(order.acceptedDates || {}).some(([component, value]) =>
        !order.components.includes(component) || !dateOnly(value) ||
        (asof && dateOnly(value) > asof) || (dob && dateOnly(value) < dob))))) {
    add('examinationOrders', 'invalid_order', 'Provide a transaction, credential, reason, and applicable components for each documented examination order.');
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
  if (input.functionalIntake && input.restorationReported === 'Yes') {
    if (!hasValue(input.actualReinstatementDate) && !hasValue(input.reinstatementFrom)) {
      requireDate('actualReinstatementDate', 'Enter the actual full reinstatement date.');
    }
    requireValue('reinstatementFrom', 'Select the action that ended at actual reinstatement.');
  }
  if (transactionQuestionFields(input).includes('independentNonchemicalRevocation')) {
    requireValue('independentNonchemicalRevocation', 'Confirm whether there is a separate nonchemical revocation requiring a complete retest.');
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
    // This lower bound permits the documented early graduation window.
    // The printed issue date alone cannot establish how the holder qualified.
    const earliest = type === 'Full License' ? earlyGraduationWindowOpens(dob) : licensingAnniversary(dob, minimumAge);
    if (issue < earliest) add(field, 'before_minimum_age', 'The issue date is earlier than the standard Missouri eligibility window for this credential. Verify the record with DOR if an exception applies.');
  }

  const issue = dateOnly(input.credentialIssue);
  if (CREDENTIALS.has(input.credential) && input.credential !== 'None') {
    requireDate('credentialIssue', 'Enter the issue date printed on the most recent credential.');
    requireDate('credentialExpiry', 'Enter the expiration date printed on the most recent credential.');
    const expiry = dateOnly(input.credentialExpiry);
    checkIssueAge('credentialIssue', issue, input.credential);
    if (dob && issue && input.credential === 'Full License' && input.fullLicenseBand) {
      const over21 = issue >= licensingAnniversary(dob, 21);
      if (over21 !== (input.fullLicenseBand === '21+')) {
        add('credentialIssue', 'credential_age_band', 'Check the Full License type and the age on its issue date.');
      }
    }
    if (issue && asof && issue > asof) add('credentialIssue', 'future_issue_date', 'The most recent credential issue date cannot be after the calculation date.');
    if (issue && expiry && expiry < issue) add('credentialExpiry', 'date_order', 'Credential expiration cannot be earlier than its issue date.');
  }

  // Nondriver ID is not a privilege status. Ask about prior driver credentials
  // only on this path, and require all dates if a prior credential is reported.
  if (priorCredentialApplies(input)) {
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
      add('restoreDate', 'past_reinstatement_date', 'The expected date is before the calculation date. If DOR already reinstated you, report no current loss and enter the actual reinstatement.');
    }
  }

  if (input.status === 'revoked') {
    requireValue('chemicalRefusal', 'Indicate whether the revocation is a Chemical Refusal Revocation.');
    if (hasValue(input.chemicalRefusal) && !YES_NO.has(input.chemicalRefusal)) {
      add('chemicalRefusal', 'invalid_choice', 'Choose Yes or No for Chemical Refusal Revocation.');
    }
  }

  // Dates control individual paths. Keep those errors out of the structural
  // errors that prevent evaluating independent permit and renewal outcomes.
  let recordErrors = [];
  if (requiresGDLHistory(input)) {
    requireValue('trafficHistory', 'Answer whether the applicant has a traffic conviction history.');
    requireValue('alcoholHistory', 'Answer whether the applicant has an alcohol-related contact or offense history.');
    for (const field of ['trafficHistory', 'alcoholHistory']) {
      if (hasValue(input[field]) && !YES_NO.has(input[field])) add(field, 'invalid_choice', 'Choose Yes or No.');
    }
    recordErrors = evaluateRecordEvidence(input, dateOnly).errors;
    // Explicit impossible dates still require correction. Missing controlling
    // facts and uncertainty only affect the transactions that use the record.
    for (const error of recordErrors) {
      if (['trafficDate', 'alcoholDate'].includes(error.field) && hasValue(input[error.field]) &&
          ['before_birth', 'future_event_date', 'invalid_date'].includes(error.code)) errors.push(error);
    }
  }

  // A current Instruction Permit needs its printed issue date (already captured
  // as credentialIssue) and explicit Yes/No answers for both supervised-hour
  // thresholds. These questions do not apply after the permit stage is complete.
  const permitProgressApplies = requiresPermitProgress(input);
  if (permitProgressApplies) {
    if (hasValue(input.hours40) && !YES_NO.has(input.hours40)) add('hours40', 'invalid_choice', 'Choose Yes or No for completion of 40 supervised hours.');
    if (hasValue(input.night10) && !YES_NO.has(input.night10)) add('night10', 'invalid_choice', 'Choose Yes or No for completion of 10 nighttime hours.');
    if (input.projectionMode !== true) {
      requireValue('hours40', 'Answer whether the required 40 supervised driving hours are complete.');
      requireValue('night10', 'Answer whether the required 10 nighttime driving hours are complete.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    recordErrors,
    permitErrors: permitHistoryEvidence(input).errors,
    controllingErrors: credentialEvidence(input).errors,
    applicableFields: getApplicableFields(input)
  };
}

function getApplicableFields(input = {}) {
  input = applyLossEvidence(input);
  const fields = new Set(['dob', 'asof', 'credential', Object.hasOwn(input, 'activeLoss') ? 'activeLoss' : 'status']);
  for (const field of transactionQuestionFields(input)) fields.add(field);
  if (input.activeLoss === 'Yes') fields.add('lossStatus');
  if (input.functionalIntake && input.status === 'none') fields.add('restrictedPrivilegeCurrent');
  for (const field of credentialEvidence(input).fields) fields.add(field);
  for (const field of permitHistoryEvidence(input).fields) fields.add(field);
  if (requiresGDLHistory(input)) { fields.add('trafficHistory'); fields.add('alcoholHistory'); }
  if (input.credential && input.credential !== 'None') {
    fields.add('credentialIssue');
    fields.add('credentialExpiry');
  }
  if (priorCredentialApplies(input)) {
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
    const { traffic, alcohol } = evaluateRecordEvidence(input, dateOnly);
    const asof = dateOnly(input.asof), dob = dateOnly(input.dob);
    const base = dateOnly(input.restoreDate) || asof;
    const latestClearance = traffic && lookbackEligibilityDate(traffic, 6);
    const laterGate = alcohol && lookbackEligibilityDate(alcohol, 12);
    if (latestClearance && !(input.credential === 'Intermediate License' && input.credentialValidity === 'valid' &&
        dateOnly(input.credentialExpiry) >= asof && privilegeStatus(input) === 'none' &&
        input.outstandingRetest === 'No' && input.reapplicationRequired !== 'Yes') &&
        (!base || latestClearance > base) &&
        (!laterGate || latestClearance > laterGate) &&
        (!dob || latestClearance > licensingAnniversary(dob, 16))) {
      fields.add('trafficClassification');
      if (input.trafficClassification === 'alcohol_related') fields.add('nonalcoholicTrafficHistory');
      if (input.nonalcoholicTrafficHistory === 'Yes') fields.add('nonalcoholicTrafficDate');
    }
  }
  if (requiresGDLHistory(input) && input.alcoholHistory === 'Yes') fields.add('alcoholDate');
  const permitProgressApplies = requiresPermitProgress(input);
  if (permitProgressApplies && input.projectionMode !== true) {
    fields.add('hours40');
    fields.add('night10');
  }
  return [...fields];
}

module.exports = { validateApplicantInput, getApplicableFields, requiresGDLHistory, requiresPermitProgress, parseApplicantDate: toDate, parsePermitLossPeriods, applyLossEvidence, hasIndependentExamOrder, hasSeparateReapplicationRetest, higherCredentialOrderOnly };
