/*
 * Missouri GDL structured eligibility layer (v2).
 *
 * This is an adapter around the preserved baseline calculation engine. It
 * enforces strict input completeness at the calculation boundary and returns
 * structured stage/requirement objects suitable for the UI. The UI must not
 * independently calculate legal dates.
 *
 * IMPORTANT: This module does not resolve legal ambiguities. Statutory rules,
 * published DOR guidance, and project-owner-reported DOR interpretations
 * remain distinct in rule-catalog.js.
 */
const { buildRoadmap: buildBaselineRoadmap, ageAt, licensingAnniversary, earlyGraduationWindowOpens,
  maxDate, calendarDaysBetween, lookbackEligibilityDate } = require('./gdl-engine');
const { validateApplicantInput, requiresGDLHistory, requiresPermitProgress, getApplicableFields,
  parseApplicantDate, parsePermitLossPeriods } = require('./input-validation');
const { RULES, SOURCES, RULE_CATALOG_VERSION } = require('./rule-catalog');

const { normalizeApplicantInput, buildApplicantFacts, isoDate } = require('./applicant-facts');
const { evaluateOrdinaryRenewal } = require('./ordinary-renewal');
const { evaluateCredentialReturn } = require('./credential-return');
const { deriveApplicantStatus } = require('./applicant-status');
const { evaluateExaminations, evaluateIndependentOrders } = require('./examination-results');
const { evaluateEarlyGraduation } = require('./early-graduation');
const { buildPresentation } = require('./eligibility-presentation');
const { evaluateRecordEvidence } = require('./record-evidence');

const prospective = new Set(['eligible', 'future', 'conditional']);
const recordRule = 'GDL-P07-CONTROLLING-RECORD-DATES';
const birthdayRule = 'GDL-P08-LICENSING-BIRTHDAY';

function recordClearanceBounds(input, record) {
  // A reported historical event occurred no later than the calculation date.
  // The latest overall conviction also bounds an unresolved nonalcoholic one.
  // These bounds test materiality; they are not assumed controlling dates.
  const alcohol = record.alcoholReview ? lookbackEligibilityDate(input.asof, 12) : null;
  const traffic = record.trafficReview ? lookbackEligibilityDate(input.asof, 12) : null;
  const intermediateTraffic = record.intermediateTrafficReview ? lookbackEligibilityDate(record.traffic || input.asof, 6) : null;
  return { full: maxDate(alcohol, traffic), intermediate: maxDate(alcohol, intermediateTraffic) };
}

function statusForDate(date, asof, originalState) {
  if (originalState === 'conditional') return originalState;
  if (originalState === 'current' || originalState === 'completed' || originalState === 'not-applicable') return originalState;
  if (originalState === 'blocked' || !date) return 'blocked';
  return isoDate(date) > isoDate(asof) ? 'future' : 'eligible';
}
function sourceIdsForStage(stageName) {
  const stage = stageName === 'Instruction Permit' ? 'permit' :
    stageName === 'Intermediate License' ? 'intermediate' : 'full_under_21';
  return RULES.filter(r => r.id === birthdayRule || r.stage === stage || (stage === 'full_under_21' && r.stage === 'full'))
    .map(r => r.id);
}
function requirement(id, title, status, explanation, extra = {}) {
  return { id, title, status, explanation, actual: null, required: null,
    unit: null, dueDate: null, remaining: null, isControlling: false,
    sourceRuleIds: [], ...extra };
}

function compareDate(a, b) { return isoDate(a).localeCompare(isoDate(b)); }
function evaluatedRequirement(id, title, status, explanation, extra = {}) {
  return requirement(id, title, status, explanation, extra);
}
function buildEvaluatedRequirements(stage, input, raw, stageDate, stageState) {
  const asof = input.asof instanceof Date ? input.asof : new Date(`${input.asof}T00:00:00`);
  const base = raw.base || asof;
  const out = [];
  const priorPermitCompleted = raw.permitStageCompleted;
  const holding = raw.permitHolding;
  const evaluationDate = stageDate || base;
  const applicableDateStatus = due => compareDate(evaluationDate, due) >= 0 ? 'met' : 'pending';
  const add = (id,title,status,explanation,extra={}) => out.push(evaluatedRequirement(id,title,status,explanation,extra));
  function addRecordGate(prefix, key, months, date, unresolved, rule) {
    const kind = key === 'TRAFFIC' ? 'point-assessed traffic' : 'alcohol-related';
    const title = `${months === 6 ? 'Six' : 'Twelve'}-month ${kind} lookback`;
    const id = `${prefix}-${key}-LOOKBACK`;
    const sourceRuleIds = [rule, recordRule];
    if (unresolved) {
      const bound = raw.recordBounds[prefix === 'FULL' ? 'full' : 'intermediate'];
      const explanation = stageDate && stageDate >= bound
        ? 'Confirm the controlling date with Missouri DOR. The date shown is supported by a later independent requirement.'
        : 'Confirm the applicable controlling date with Missouri DOR.';
      add(id, title, 'review', explanation, { sourceRuleIds });
    } else if (date) {
      const due = lookbackEligibilityDate(date, months);
      const status = applicableDateStatus(due);
      add(id, title, status, status === 'met' ? 'The lookback clears by the projected date.'
        : 'The lookback has not elapsed by this date.', { actual: isoDate(date), required: `${months} calendar months, then following day`,
        unit: 'months', dueDate: due, remaining: Math.max(0, calendarDaysBetween(asof, due)),
        isControlling: status !== 'met' || compareDate(evaluationDate, due) === 0, sourceRuleIds });
    } else add(id, title, 'not_applicable', 'No applicable controlling event is established for this lookback.', { sourceRuleIds });
  }

  // A bypassed milestone must not show GDL requirements as outstanding.
  if (stageState === 'not-applicable') {
    add('GDL-STAGE-NOT-REQUIRED','Stage not required','not_applicable',raw[stage === 'Instruction Permit' ? 'permit' : 'intermediate'].reason,{sourceRuleIds:['GDL-DIRECT-ADULT-FULL','GDL-AGE21-ALL-EXEMPT']});
    return out;
  }
  // Current and historical milestones describe credential status. Issuance
  // gates only belong to a separately evaluated prospective transaction.
  if (stageState === 'current' || stageState === 'completed') return out;

  if (stage === 'Instruction Permit') {
    const age15 = licensingAnniversary(input.dob,15);
    const age = compareDate(stageDate || base, age15) >= 0;
    add('PERMIT-MINIMUM-AGE','Minimum age 15',age?'met':'pending',age?'The applicant has reached age 15.':'The applicant must reach age 15 before a permit can be issued.',{actual:isoDate(base),required:isoDate(age15),dueDate:age15,isControlling:compareDate(stageDate || base, age15)===0,sourceRuleIds:['GDL-PERMIT-MIN-AGE',birthdayRule]});
    add('PERMIT-EXAMINATIONS','Vision, road-sign and knowledge testing','review','Confirm all required tests and license-office application steps with Missouri DOR.',{sourceRuleIds:['GDL-PERMIT-TESTING']});
  }

  if (stage === 'Intermediate License') {
    const minAge=licensingAnniversary(input.dob,16);
    const ageAtBase=compareDate(stageDate || base,minAge)>=0;
    add('INTERMEDIATE-MINIMUM-AGE','Minimum age / applicable age pathway',ageAtBase?'met':'pending',ageAtBase?'The applicant has reached the standard age-16 threshold.':'The applicant has not yet reached age 16. For ages 18–20, the separate DOR-confirmed administrative pathway is recognized by the calculator.',{actual:isoDate(base),required:isoDate(minAge),dueDate:minAge,isControlling:compareDate(stageDate || base, minAge)===0,sourceRuleIds:['GDL-INTERMEDIATE-AGE-16','GDL-INTERMEDIATE-AGE-18-20',birthdayRule]});
    if (priorPermitCompleted) add('INTERMEDIATE-PRIOR-PERMIT','Previously completed permit stage','met','Completed permit history carries forward; the permit holding period is not restarted.',{sourceRuleIds:['GDL-PERMIT-HISTORY-CARRIES']});
    if (holding.reissueRequired && raw.traditionalIntermediate) {
      add('INTERMEDIATE-QUALIFYING-PERMIT-REISSUE', 'Qualifying permit reissuance for the traditional pathway', 'pending',
        'Obtain a qualifying permit before traditional Intermediate issuance. Established holding credit carries forward.',
        { dueDate: input.permitExpectedReissueDate, sourceRuleIds: ['GDL-P04-PERMIT-CONTINUITY'] });
    }
    if (raw.intermediate.issuancePath === 'adult') {
      for (const [id, title] of [['INTERMEDIATE-PERMIT-ISSUANCE', 'Prior Instruction Permit issuance'],
        ['INTERMEDIATE-182-DAY-HOLD', '182-day permit holding period'],
        ['INTERMEDIATE-40-HOURS', '40 supervised driving hours'],
        ['INTERMEDIATE-10-NIGHT-HOURS', '10 nighttime driving hours']]) {
        add(id, title, 'exempt', 'Exempt at age 18 or older on the selected issuance date.', { sourceRuleIds: ['GDL-P03-ADULT-INTERMEDIATE'] });
      }
      if (raw.traditionalIntermediate?.state === 'conditional') {
        add('INTERMEDIATE-TRADITIONAL-TRAINING', 'Earlier traditional Intermediate pathway', 'conditional',
          'An earlier date may be possible after the applicable holding, record and supervised training requirements are all satisfied.',
          { sourceRuleIds: ['GDL-INTERMEDIATE-TRAINING-40-10', 'GDL-P04-TRAINING-CARRYFORWARD'] });
        if (holding.original && holding.date) {
          add('TRADITIONAL-182-DAY-HOLD', 'Traditional permit holding credit', holding.completed ? 'met' : 'pending',
            holding.completed ? 'The reported permit dates establish completion.' : 'The traditional holding period is still in progress.',
            { dueDate: holding.date, sourceRuleIds: ['GDL-P04-PERMIT-CONTINUITY'] });
        }
      } else if (raw.traditionalIntermediate?.state === 'review') {
        const explanations = {
          missing_original: 'Confirm the original qualifying permit date and applicable permit evidence.',
          privilege_interruption: 'Confirm how the suspension or revocation affects incomplete holding credit.',
          missing_resumption_evidence: 'Qualifying days already earned carry forward. Confirm the applicable restoration or required permit issuance date with Missouri DOR.',
          document_status: 'Confirm the status of the previous permit and which holding credit can be used.'
        };
        add('INTERMEDIATE-TRADITIONAL-HISTORY', 'Earlier traditional Intermediate pathway', 'review',
          explanations[holding.reason] || 'Confirm applicable permit history with Missouri DOR to assess an earlier traditional date.',
          { sourceRuleIds: ['GDL-PERMIT-HISTORY-CARRIES', 'GDL-P04-PERMIT-CONTINUITY', 'GDL-P04-PRIVILEGE-LOSS-CREDIT'] });
      }
      if (!raw.retestingRequired) add('INTERMEDIATE-ADULT-EXAMINATIONS', 'Applicable driver examinations and application', 'review',
        'Complete all applicable examinations and ordinary licensing requirements before issuance.', { sourceRuleIds: ['GDL-P03-ADULT-INTERMEDIATE'] });
    } else if (!priorPermitCompleted && holding.original && holding.latestDate) {
      const due = holding.latestDate;
      add('INTERMEDIATE-182-DAY-HOLD', '182-day permit holding period', applicableDateStatus(due),
        !holding.date ? 'Holding credit is satisfied by the projected issuance date under either restoration or resumption boundary.'
          : holding.accepted ? 'Measured from the qualifying start date accepted by Missouri DOR.' : 'Measured from the original qualifying permit issue date, excluding applicable privilege-loss days.',
          { actual: isoDate(holding.original), required: '182 days', unit: 'days', dueDate: holding.date,
            remaining: holding.date ? Math.max(0, calendarDaysBetween(asof, due)) : null,
            isControlling: !!holding.date && compareDate(evaluationDate, due) === 0,
          sourceRuleIds: ['GDL-PERMIT-HOLD-182', 'GDL-P04-PERMIT-CONTINUITY', 'GDL-P04-PRIVILEGE-LOSS-CREDIT'] });
    }
    if ((raw.intermediate.issuancePath === 'traditional' || raw.traditionalIntermediate) && !priorPermitCompleted) {
      const selected = raw.intermediate.issuancePath === 'traditional';
      for (const [field, id, title] of [['hours40', '40-HOURS', '40 supervised driving hours'], ['night10', '10-NIGHT-HOURS', '10 nighttime driving hours']]) {
        const answer = input[field];
        if (!['Yes', 'No'].includes(answer)) {
          if (input.projectionMode === true) add('INTERMEDIATE-' + id, title, 'pending',
            'Complete and certify this training before issuance.',
            { sourceRuleIds: ['GDL-INTERMEDIATE-TRAINING-40-10'] });
          continue;
        }
        const complete = answer === 'Yes';
        add(`${selected ? 'INTERMEDIATE' : 'TRADITIONAL'}-${id}`, selected ? title : `${title} for the traditional route`,
          complete ? 'met' : 'not_met', complete ? 'The applicant reports certifiable completion.' : 'The applicant reports this requirement is outstanding.',
          { actual: answer, required: 'Yes', isControlling: selected && !complete,
            sourceRuleIds: ['GDL-INTERMEDIATE-TRAINING-40-10', 'GDL-P04-TRAINING-CARRYFORWARD'] });
      }
    }
    if (stageDate && input.credential === 'Nondriver ID') add('INTERMEDIATE-SURRENDER-ID', 'Surrender the Nondriver ID', 'pending',
      'Surrender the Nondriver ID before a driver license is issued. A valid noncommercial permit may be held with the ID.');
    if (raw.intermediate.directPermitGraduation) add('INTERMEDIATE-DIRECT-PERMIT-GRADUATION', 'Direct Intermediate graduation', 'applied',
      'Complete the applicable examinations and issuance steps. Permit renewal is optional for supervised practice.',
      { sourceRuleIds: ['GDL-P04-DIRECT-INTERMEDIATE'] });
    if (raw.intermediate.expirationRetest && !raw.expiredBeyond184) add('INTERMEDIATE-EXPIRATION-RETEST', 'Expiration-related examinations', 'review',
      'The intended or projected Intermediate issuance is after the working-day-adjusted 184-day deadline.',
      { sourceRuleIds: ['GDL-184-DAY-RETEST'] });
    addRecordGate('INTERMEDIATE', 'TRAFFIC', 6, raw.recordEvidence.intermediateTraffic,
      raw.recordEvidence.intermediateTrafficReview, 'GDL-INTERMEDIATE-TRAFFIC-6');
    addRecordGate('INTERMEDIATE', 'ALCOHOL', 12, raw.recordEvidence.alcohol,
      raw.recordEvidence.alcoholReview, 'GDL-INTERMEDIATE-ALCOHOL-12');
  }

  if (stage === 'Full License') {
    const age18=licensingAnniversary(input.dob,18);
    const window = earlyGraduationWindowOpens(input.dob);
    const ageGate = raw.full.graduation && stageDate < age18 && stageDate >= window
      ? window : age18;
    const at18=compareDate(stageDate||base,ageGate)>=0;
    add('FULL-MINIMUM-AGE','Minimum age 18 / adult pathway',at18?'met':'pending',at18?'The applicable age or eligible graduation window is satisfied at the projected date.':'The applicant must reach the applicable age or graduation window before issuance.',{actual:isoDate(stageDate||base),required:isoDate(ageGate),dueDate:ageGate,isControlling:compareDate(stageDate || base, ageGate)===0,sourceRuleIds:['GDL-FULL-18-WINDOW','GDL-AGE18-INTERMEDIATE-EXEMPTION',birthdayRule]});
    const fullTarget=stageDate||base;
    const age21=licensingAnniversary(input.dob,21);
    if(compareDate(fullTarget,age21)>=0) {
      add('FULL-AGE21-EXEMPT','Age-21 exemption from GDL requirements',compareDate(asof,age21)>=0?'met':'pending','All GDL requirements, including both lookbacks, cease at age 21. Ordinary licensing and reinstatement still apply.',{dueDate:age21,isControlling:compareDate(fullTarget,age21)===0 && !!(raw.fullTraffic && compareDate(raw.fullTraffic,age21)>0 || raw.fullAlcohol && compareDate(raw.fullAlcohol,age21)>0),sourceRuleIds:['GDL-AGE21-ALL-EXEMPT',birthdayRule]});
    } else if(!priorPermitCompleted && compareDate(fullTarget,age18)>=0) {
      add('FULL-DIRECT-ADULT','Direct Full License pathway at age 18–20','not_applicable','No prior permit or Intermediate License is required when all other licensing requirements, including the applicable Full License lookbacks, are satisfied.',{sourceRuleIds:['GDL-AGE18-INTERMEDIATE-EXEMPTION','GDL-DIRECT-ADULT-FULL']});
      add('FULL-ADULT-EXAMINATIONS','Required driver examinations and application','review','Complete the applicable knowledge, driving-skills, vision and road-sign examinations and ordinary application requirements before issuance. The date assumes these can be completed.',{sourceRuleIds:['GDL-DIRECT-ADULT-FULL','GDL-PERMIT-TESTING']});
    }
    if (fullTarget >= age21 && ['None', 'Nondriver ID', 'Instruction Permit'].includes(input.credential) &&
        !priorPermitCompleted && !raw.retestingRequired) {
      add('FULL-ADULT-EXAMINATIONS', 'Required driver examinations and application', 'review',
        'Complete the applicable driver examinations and ordinary application requirements before issuance.',
        {sourceRuleIds:['GDL-AGE21-ALL-EXEMPT','GDL-PERMIT-TESTING']});
    }
    if (fullTarget >= age21) {
      for (const [id, label, rule] of [['TRAFFIC', 'Point-assessed traffic', 'GDL-FULL-TRAFFIC-12'],
        ['ALCOHOL', 'Alcohol-related', 'GDL-FULL-ALCOHOL-UNDER21']]) {
        add(`FULL-${id}-LOOKBACK`, label + ' GDL lookback', 'not_applicable',
          'This GDL lookback does not apply at age 21. Independent licensing restrictions still apply.',
          { sourceRuleIds: [rule, 'GDL-AGE21-ALL-EXEMPT'] });
      }
    } else {
      addRecordGate('FULL', 'TRAFFIC', 12, raw.recordEvidence.traffic, raw.recordEvidence.trafficReview, 'GDL-FULL-TRAFFIC-12');
      addRecordGate('FULL', 'ALCOHOL', 12, raw.recordEvidence.alcohol, raw.recordEvidence.alcoholReview, 'GDL-FULL-ALCOHOL-UNDER21');
    }
  }

  if (input.status==='suspended' || input.status==='revoked') {
    const due=input.restoreDate instanceof Date?input.restoreDate:new Date(`${input.restoreDate}T00:00:00`);
    add('DRIVING-PRIVILEGE-REINSTATEMENT','Full driving-privilege reinstatement','pending','The projected pathway assumes full reinstatement on the date supplied. DOR must confirm actual reinstatement before driving or issuance.',{actual:isoDate(asof),required:isoDate(due),dueDate:due,isControlling:compareDate(stageDate || base, due)===0,sourceRuleIds:['GDL-FULL-REINSTATEMENT']});
  } else add('DRIVING-PRIVILEGE-REINSTATEMENT','Full driving-privilege status','met','The applicant reports Eligible / Active status; verify the live DOR record.',{sourceRuleIds:['GDL-FULL-REINSTATEMENT']});

  if (raw.retestingRequired) add('REQUIRED-EXAMINATIONS','Required examinations / new application','review',raw.retestNotes.join(' '),{isControlling:false,sourceRuleIds:[...(raw.nonChemicalRevocation?['GDL-NONCHEMICAL-RETEST-ALL-RELEVANT']:[]),...(raw.expiredBeyond184?['GDL-184-DAY-RETEST']:[]),...(raw.nondriverLicenseReapplication?['GDL-REAPPLICATION-LOOKBACKS']:[])]});
  return out;
}

function blockedResult(validation) {
  const reqs = validation.errors.map((e, i) => requirement(
    `INPUT-${e.field}-${i+1}`, e.field, 'missing_or_invalid', e.message,
    { actual: null, required: 'A valid answer', isControlling: true }
  ));
  const blocked = name => ({ name, date: null, state: 'blocked', reason:
    'No eligibility date is calculated until every applicable question is answered with valid information.', requirements: reqs });
  return {
    valid: false, canCalculate: false, validation,
    applicantStatus: { primary: 'Not determined', credentialStatus: 'not_determined', indicators: ['Required information'] },
    permit: blocked('Instruction Permit'),
    intermediate: blocked('Intermediate License'),
    full: blocked('Full License (Under 21)'),
    next: null, controllingDate: null, assumptions: [],
    notices: ['Complete all applicable questions. An unanswered fact is not treated as No.']
  };
}

function buildEligibility(input = {}) {
  input = normalizeApplicantInput(input);
  const validation = validateApplicantInput(input);
  if (!validation.valid) return blockedResult(validation);
  const record = evaluateRecordEvidence(input, parseApplicantDate);
  const bounds = recordClearanceBounds(input, record);
  const pointsApply = input.trafficHistory === 'Yes';
  const priorPermitDate = input.credential === 'Nondriver ID' && input.priorHeld === 'Yes' && input.priorCredentialType === 'Instruction Permit'
    ? input.priorCredentialIssue : null;
  const lossFields = ['permitActiveLossStart', 'permitActualLossStart', 'permitLossPeriods'];
  const scopedLoss = input.permitCreditInterruption === 'Yes';
  const lossInput = Object.fromEntries(lossFields.filter(field => scopedLoss && validation.applicableFields.includes(field)).map(field =>
    [field, field === 'permitLossPeriods' ? parsePermitLossPeriods(input[field]) : parseApplicantDate(input[field])]));
  const restricted = input.restrictedPrivilegeCurrent === 'Yes';
  const restrictedInLieu = input.projectionMode === true && input.status === 'suspended' &&
    input.suspensionRecordType === 'restricted_in_lieu';
  const suspensionUnconfirmed = input.projectionMode === true && input.status === 'suspended' &&
    input.credential !== 'None' && input.suspensionRecordType !== 'suspension';
  const restrictedMessage = 'Confirm your current restricted driving privilege and credential options with Missouri DOR.';
  const calculationInput = { ...input, controllingEvidence: validation.controllingErrors,
    transactionAwareEarlyGraduation: true,
    permitActiveLossStart: null, permitActualLossStart: null, permitLossPeriods: [], ...lossInput,
    permitExpectedReissueDate: validation.applicableFields.includes('permitExpectedReissueDate') &&
      !validation.permitErrors.some(error => error.field === 'permitExpectedReissueDate')
      ? input.permitExpectedReissueDate : null,
    permitEvidenceReview: validation.permitErrors.some(error => !lossFields.includes(error.field)),
    permitLossEvidenceReview: suspensionUnconfirmed || validation.permitErrors.some(error => lossFields.includes(error.field)),
    permitDate: input.credential === 'Instruction Permit' ? input.credentialIssue : (priorPermitDate || input.permitDate),
    trafficDate: record.traffic, intermediateTrafficDate: record.intermediateTraffic, alcoholDate: record.alcohol,
    unconfirmedFullLookback: bounds.full > (input.restoreDate || input.asof) };
  const raw = buildBaselineRoadmap(calculationInput);
  if (restricted) {
    for (const stage of [raw.permit, raw.intermediate, raw.full]) {
      if (stage.state === 'current' || prospective.has(stage.state)) {
        Object.assign(stage, { date: null, state: 'blocked', reason: restrictedMessage, needsConfirmation: true, requirements: [] });
      }
    }
  }
  raw.recordEvidence = record;
  raw.recordBounds = bounds;
  const applicantFacts = buildApplicantFacts(calculationInput, raw.validThrough, raw.revocation, raw.permitHolding);
  applicantFacts.record = {
    overallPointAssessedConvictionDate: isoDate(record.traffic),
    nonalcoholicPointAssessedConvictionDate: isoDate(record.intermediateTraffic),
    reportedNonalcoholicConvictionDate: input.nonalcoholicTrafficDate && !record.intermediateTrafficReview ? isoDate(record.intermediateTraffic) : null,
    alcoholControllingDate: record.alcoholReview ? null : isoDate(record.alcohol),
    latestConfirmedAlcoholDate: isoDate(record.alcohol),
    intermediateTrafficReview: record.intermediateTrafficReview,
    overallTrafficReview: record.trafficReview,
    alcoholReview: record.alcoholReview
  };
  const transactions = {
    ordinaryRenewal: evaluateOrdinaryRenewal(applicantFacts, raw.nonChemicalRevocation),
    credentialReturn: evaluateCredentialReturn(applicantFacts, raw)
  };
  if (suspensionUnconfirmed && transactions.credentialReturn) {
    transactions.credentialReturn = { ...transactions.credentialReturn, state: 'review',
      reason: 'restricted_privilege', dateISO: null, renewalAfterReinstatement: null };
  }
  if (restricted) {
    for (const key of ['ordinaryRenewal', 'credentialReturn']) if (transactions[key]) {
      transactions[key] = { ...transactions[key], state: 'review', reason: 'restricted_privilege',
        dateISO: null, renewalAfterReinstatement: null };
    }
    applicantFacts.privilege.restrictedPrivilegeReported = true;
  }
  const conflictingEvidence = validation.controllingErrors.some(error => error.code === 'conflicting_evidence');
  if ((validation.controllingErrors.length && ['eligible', 'future'].includes(transactions.ordinaryRenewal?.state)) ||
      (conflictingEvidence && transactions.ordinaryRenewal?.reason === 'outstanding_retest')) {
    transactions.ordinaryRenewal = { ...transactions.ordinaryRenewal, state: 'review', dateISO: null,
      reason: 'credential_evidence_required' };
  }
  const age21 = licensingAnniversary(input.dob, 21);
  const confirmRecord = 'Confirm the applicable GDL record date or classification with Missouri DOR.';
  const intermediateReview = prospective.has(raw.intermediate.state) && bounds.intermediate > raw.intermediate.date;
  if (intermediateReview) {
    Object.assign(raw.intermediate, { date: null, state: 'blocked', reason: confirmRecord, needsConfirmation: true, requirements: [] });
  }
  let graduation = evaluateEarlyGraduation(input, raw, applicantFacts, transactions);
  const earlyReview = Boolean(graduation?.dateISO && bounds.full > parseApplicantDate(graduation.dateISO));
  if (earlyReview) graduation = { type: 'early_graduation', state: 'review', dateISO: null, reason: confirmRecord, sourceRuleIds: [recordRule] };
  const fullReview = prospective.has(raw.full.state) && raw.full.date < age21 && bounds.full > raw.full.date;
  if (fullReview) {
    Object.assign(raw.full, { date: maxDate(age21, raw.base), state: raw.projectedRestore ? 'conditional' : 'future',
      reason: 'The earliest Under-21 Full License date needs record confirmation. The separate age-21 pathway remains available.' });
  }
  transactions.recordReview = { intermediate: intermediateReview, full: fullReview || earlyReview };
  transactions.earlyGraduation = graduation;
  if (graduation?.dateISO) {
    const examStep = graduation.sequence.find(step => step.id === 'complete_examinations');
    if (examStep) {
      const prerequisiteExams = evaluateExaminations(applicantFacts, {
        baselineName: 'Intermediate License', dateISO: examStep.dateISO, state: 'conditional'
      }, true);
      if (prerequisiteExams.state === 'results_valid') examStep.status = 'met';
    }
    Object.assign(raw.full, { date: parseApplicantDate(graduation.dateISO), state: graduation.state,
      reason: graduation.reason, graduation });
  }
  const asof = input.asof instanceof Date ? input.asof : new Date(`${input.asof}T00:00:00`);

  const stages = [raw.permit, raw.intermediate, raw.full].map(stage => {
    const name = stage.name;
    const rules = sourceIdsForStage(name);
    const requirements = stage.needsConfirmation
      ? [requirement('CONFIRM-CONTROLLING-FACTS', 'Confirm required information', 'review', stage.reason)]
      : buildEvaluatedRequirements(name, input, raw, stage.date, stage.state);
    if (stage.graduation) {
      for (const step of stage.graduation.sequence) requirements.push(requirement(
        'P06-' + step.id, step.title, step.status, 'Follow the listed licensing steps in order.',
        { dueDate: parseApplicantDate(step.dateISO), sourceRuleIds: stage.graduation.sourceRuleIds }
      ));
    } else if (name === 'Full License' && graduation?.state === 'review') {
      requirements.push(requirement('P06-REVIEW', 'Confirm early Full License graduation', 'review',
        graduation.reason, { sourceRuleIds: graduation.sourceRuleIds }));
    }
    if (name === 'Full License' && fullReview) {
      requirements.push(requirement('P07-FULL-REVIEW', 'Confirm the earlier Under-21 date', 'review', confirmRecord,
        { sourceRuleIds: [recordRule] }));
    }
    const examAssessment = evaluateExaminations(applicantFacts, {
      baselineName: name, dateISO: isoDate(stage.date), state: stage.state
    }, raw.retestingRequired || stage.expirationRetest || stage.directPermitGraduation ||
      stage.graduation?.prerequisite === 'expiration_reapplication');
    if (examAssessment) examAssessment.mandatoryRetest = Boolean(raw.retestingRequired || stage.expirationRetest ||
      stage.graduation?.prerequisite === 'expiration_reapplication');
    if (examAssessment) requirements.push(requirement(
      'EXAM-RESULTS-AT-ISSUANCE', 'Examination results on the issuance date',
      examAssessment.state === 'results_valid' ? 'met' : 'review',
      examAssessment.state === 'results_valid'
        ? 'The supplied examination dates satisfy the timing check. The credential still must be issued.'
        : 'Confirm or complete applicable examination results for this issuance date.',
      { sourceRuleIds: examAssessment.sourceRuleIds }
    ));
    (stage.state === 'current' || stage.state === 'completed' ? [] : stage.requirements).forEach((item, index) => requirements.push(requirement(
      `${name.toUpperCase().replace(/[^A-Z0-9]+/g,'-')}-GUIDANCE-${index+1}`,
      typeof item === 'string' ? item.split(/[.;]/)[0] : item.title || 'Additional licensing requirement',
      'review',
      typeof item === 'string' ? item : item.explanation || '',
      { sourceRuleIds: rules }
    )));



    return {
      name: name === 'Full License' ? ((stage.state === 'current' ? asof : stage.date) >= age21 ? 'Full License (21+)' : 'Full License (Under 21)') : name, baselineName: name, date: stage.date || null, dateISO: isoDate(stage.date),
      state: statusForDate(stage.date, asof, (input.projectionMode === true && prospective.has(stage.state)) ||
        (stage.directPermitGraduation && stage.state === 'eligible' && examAssessment?.state !== 'results_valid')
        ? 'conditional' : stage.state),
      issuancePath: stage.issuancePath,
      graduation: stage.graduation,
      sequence: stage.graduation?.sequence,
      directPermitGraduation: stage.directPermitGraduation && !!stage.date,
      optional: stage.optional,
      examAssessment,
      reason: stage.reason,
      requirements: requirements.map(req => ({...req, metAtProjection: req.status === 'met' && !!req.dueDate && compareDate(req.dueDate, asof) > 0})),
      controllingDate: stage.date || null,
      sourceRuleIds: rules
    };
  });

  const [permit, intermediate, full] = stages;
  const assessment = applicantFacts.intendedIssuance
    ? stages.find(stage => stage.baselineName === applicantFacts.intendedIssuance.credentialType)?.examAssessment
    : full.examAssessment || intermediate.examAssessment || permit.examAssessment;
  transactions.reapplication = raw.reapplicationRequired ? {
    type: 'reapplication',
    state: conflictingEvidence ? 'review' : raw.projectedRestore ? 'conditional'
      : !raw.retestingRequired || assessment?.state === 'results_valid' ? 'requires_issuance' : 'requires_examination',
    outstandingCredentials: raw.revocation.outstanding,
    earliestApplicationBase: isoDate(raw.base),
    surrenderNondriverId: input.credential === 'Nondriver ID',
    issuance: { permit, intermediate, full }
  } : null;
  transactions.independentExaminationReview = evaluateIndependentOrders(applicantFacts);
  const applicantStatus = restricted && input.status === 'none'
    ? { primary: 'Not determined', credentialStatus: 'not_determined', indicators: ['Restricted privilege reported'] }
    : deriveApplicantStatus(applicantFacts, transactions, raw.retestingRequired, validation.controllingErrors);
  if (restrictedInLieu) applicantStatus.primary = 'Not fully reinstated';
  const presentation = buildPresentation(stages, transactions, applicantFacts, applicantStatus);
  const next = restricted || graduation?.dateISO || intermediateReview || fullReview ? presentation.next
    : raw.next ? stages.find(s => s.baselineName === raw.next.name) || null : null;
  const assumptions = [];
  if (raw.retestingRequired) assumptions.push('Required examinations are included in the projection but successful completion has not been independently verified.');
  if (raw.projectedRestore) assumptions.push('The projected dates require DOR to confirm actual full reinstatement.');
  if (input.trafficHistory === 'Yes') assumptions.push('The applicant identifies the reported event as a point-assessed traffic conviction. The calculator does not independently classify convictions; confirm the record with Missouri DOR if uncertain.');

  const notices = [
    'This is an informational projection, not a determination of driving privilege or a guarantee of issuance.',
    'Missouri DOR records, applicable law, testing, and license-office review control actual eligibility.'
  ];
  for (const order of transactions.independentExaminationReview?.orders || []) {
    if (order.disposition === 'pending') {
      notices.push('Independent DOR examination order outstanding.' +
        (order.deadline ? ` Reported deadline ${order.deadline}.` : '') +
        (order.deadline && order.deadline < applicantFacts.asOfDate
          ? ' Confirm the current disposition with Missouri DOR.' : ''));
    }
  }


  for (const [event, label] of [[record.traffic, 'traffic conviction'], [!record.alcoholReview && record.alcohol, 'alcohol-related event']]) {
    if (event && lookbackEligibilityDate(event, 12) < asof) {
      notices.push(`The reported ${label} is outside the current 12-month GDL lookback.`);
    }
  }

  return {
    valid: true, canCalculate: true, validation,
    // Retain the baseline object during the UI migration so the existing renderer
    // can consume the exact same stage calculations while the structured results
    // are exposed alongside it.
    baseline: raw,
    applicantFacts,
    transactions,
    presentation,
    applicantStatus,
    permit, intermediate, full, next,
    controllingDate: next ? next.date : null,
    assumptions, notices,
    provenance: { ruleCatalogVersion: RULE_CATALOG_VERSION, sources: SOURCES, rules: RULES },
    calculationFacts: {
      ageAtCalculationBase: raw.ageAtBase,
      reinstatementBase: isoDate(raw.base),
      trafficConvictionDate: isoDate(record.traffic),
      trafficPointAssessedConvictionReported: pointsApply,
      trafficPointLookbackApplied: Boolean(record.traffic || record.intermediateTraffic),
      alcoholEventDate: record.alcoholReview ? null : isoDate(record.alcohol),
      alcoholClearanceDate: record.alcoholReview ? null : isoDate(raw.fullAlcohol),
      projectedRestore: Boolean(raw.projectedRestore),
      retestingRequired: raw.retestingRequired
    }
  };
}

function credentialChoices(birth, calculationDate) {
  const choices = ['None', 'Nondriver ID'];
  const dob = parseApplicantDate(birth), asof = parseApplicantDate(calculationDate);
  if (!dob || !asof || dob > asof) return choices;
  if (asof >= licensingAnniversary(dob, 15)) choices.push('Instruction Permit');
  if (asof >= licensingAnniversary(dob, 16)) choices.push('Intermediate License');
  if (asof >= earlyGraduationWindowOpens(dob)) choices.push('Full License');
  if (asof >= licensingAnniversary(dob, 21)) choices.push('Full License — 21 & Over');
  return choices;
}

module.exports = { buildEligibility, credentialChoices, isoDate, ageAt, parseApplicantDate, requiresGDLHistory,
  requiresPermitProgress, validateApplicantInput, getApplicableFields };
