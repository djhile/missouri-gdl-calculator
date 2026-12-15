/* Browser bundle generated from the tested CommonJS engine modules. */
(function (root) {
  'use strict';
  const definitions = Object.create(null);
  const cache = Object.create(null);
  definitions['./gdl-engine'] = function (module, exports, require) {
/*
 * Missouri GDL eligibility calculation engine — extracted baseline.
 * Updated with project-owner-confirmed adult GDL exemption rules.
 * It is pure with respect to the DOM: callers supply normalized Date values
 * and credential/event facts; it returns stage results without rendering UI.
 */

function addDays(date, count) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}
function addMonths(date, count) {
  const result = new Date(date);
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + count);
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(originalDay, lastDay));
  return result;
}
// First eligible day after the entire calendar-month lookback has elapsed.
function lookbackEligibilityDate(date, months) { return addDays(addMonths(date, months), 1); }
function addYears(date, count) {
  const result = new Date(date);
  const originalMonth = result.getMonth();
  const originalDay = result.getDate();
  result.setDate(1);
  result.setFullYear(result.getFullYear() + count);
  result.setMonth(originalMonth);
  result.setDate(Math.min(originalDay, new Date(result.getFullYear(), originalMonth + 1, 0).getDate()));
  return result;
}
function maxDate(...dates) {
  const validDates = dates.filter(Boolean);
  return validDates.length ? new Date(Math.max(...validDates.map(date => date.getTime()))) : null;
}
function licensingAnniversary(dob, age) {
  const year = dob.getFullYear() + age;
  const month = dob.getMonth();
  const day = dob.getDate();
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const anniversary = new Date(dob);
  // P08 governs licensing birthdays only. Pass an explicit valid date so
  // native overflow and the exam-validity year helper cannot decide this rule.
  if (month === 1 && day === 29 && !leapYear) anniversary.setFullYear(year, 2, 1);
  else anniversary.setFullYear(year, month, day);
  anniversary.setHours(0, 0, 0, 0);
  return anniversary;
}

function earlyGraduationWindowOpens(dob) {
  return addDays(licensingAnniversary(dob, 18), -30);
}

function ageAt(dob, date) {
  const age = date.getFullYear() - dob.getFullYear();
  return date < licensingAnniversary(dob, age) ? age - 1 : age;
}

// Compare calendar dates without counting local hours across DST transitions.
function calendarDaysBetween(start, end) {
  const ordinal = date => {
    const utc = new Date(0);
    utc.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    return utc.getTime() / 86400000;
  };
  return ordinal(end) - ordinal(start);
}

// RSMo §9.010 public holidays. A fixed holiday on Sunday is also observed
// on Monday. Office-specific closure schedules are a separate question.
function isMissouriHoliday(date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = date.getDay();
  const fixed = { 1: 1, 2: 12, 5: 8, 6: 19, 7: 4, 11: 11, 12: 25 };
  if (day === fixed[month] || (weekday === 1 && day - 1 === fixed[month])) return true;
  if (weekday === 4 && month === 11 && day >= 22 && day <= 28) return true;
  if (weekday !== 1) return false;
  return ((month === 1 || month === 2) && day >= 15 && day <= 21) ||
    (month === 5 && day >= 25) ||
    (month === 9 && day <= 7) ||
    (month === 10 && day >= 8 && day <= 14);
}

function isBusinessDay(date) {
  return date.getDay() !== 0 && date.getDay() !== 6 && !isMissouriHoliday(date);
}

function retestDeadline(expiry) {
  let date = addDays(expiry, 184);
  while (!isBusinessDay(date)) date = addDays(date, 1);
  return date;
}

function effectiveCredentialExpiry(credential, expiry) {
  if (!expiry || credential !== "Intermediate License" || isBusinessDay(expiry)) return expiry;
  let date = expiry;
  for (let remaining = 5; remaining > 0;) {
    date = addDays(date, 1);
    if (isBusinessDay(date)) remaining--;
  }
  return date;
}

const drivingStages = ["Instruction Permit", "Intermediate License", "Full License"];

function revocationIssuance(input, lossActive) {
  const separateRevocation = input.independentNonchemicalRevocation === "Yes";
  const active = lossActive && (separateRevocation ||
    (input.status === "revoked" && input.chemicalRefusal === "No"));
  const restored = Boolean(input.actualReinstatementDate) &&
    (input.reinstatementFrom === "nonchemical_revocation" || (!lossActive && separateRevocation));
  if (!active && !restored) return { active, restored, issuedCredential: null, outstanding: [] };

  const issue = input.credentialIssue;
  const reinstated = input.actualReinstatementDate;
  const issuedAfter = restored && !active && issue && (issue > reinstated ||
    (+issue === +reinstated && input.credentialIssuedAfterReinstatement === "Yes"));
  const issuedIndex = issuedAfter && input.credentialValidity === "valid"
    ? drivingStages.indexOf(input.credential) : -1;
  return {
    active, restored, issuedCredential: drivingStages[issuedIndex] || null,
    outstanding: restored && !active && input.reapplicationSatisfied === "Yes" ? [] : drivingStages.slice(issuedIndex + 1)
  };
}

function permitDocuments(input) {
  if (input.credential === "Instruction Permit") {
    return { issue: input.credentialIssue || input.permitDate, expiry: input.credentialExpiry };
  }
  if (input.credential === "Nondriver ID" && input.priorCredentialType === "Instruction Permit" &&
      (!Object.hasOwn(input, "priorHeld") || input.priorHeld === "Yes")) {
    return { issue: input.priorCredentialIssue, expiry: input.priorLicenseExpiry };
  }
  return { issue: null, expiry: null };
}

// Sweep the union of excluded intervals. Resume is the first candidate
// countable day in this calculation. An open interval can still leave
// completion established before its start.
function qualifyingHoldingDate(original, periods, resumeKey) {
  let cursor = addDays(original, 1);
  let remaining = 182;
  for (const period of periods) {
    const resume = period[resumeKey];
    if (resume && resume <= cursor) continue;
    if (period.startDate > cursor) {
      const available = calendarDaysBetween(cursor, period.startDate);
      if (available >= remaining) return addDays(cursor, remaining - 1);
      remaining -= available;
    }
    if (!resume) return null;
    cursor = resume;
  }
  return addDays(cursor, remaining - 1);
}

function permitLossBounds(input, revocation, original) {
  const periods = [...(input.permitLossPeriods || [])];
  const actual = input.actualReinstatementDate;
  if (input.permitActualLossStart && actual > original) {
    const restoredPermit = (input.credential === "Instruction Permit" && input.credentialValidity === "valid") ||
      (input.priorCredentialType === "Instruction Permit" && input.concurrentPermitValid === "Yes");
    periods.push({ startDate: input.permitActualLossStart, restorationDate: actual,
      reissueRequired: (input.permitActualLossRequiresReissue ?? revocation.restored) ? "Yes" : restoredPermit ? "No" : "",
      permitReissueDate: input.permitActualReissueDate ||
        (revocation.issuedCredential === "Instruction Permit" ? input.credentialIssue : input.permitExpectedReissueDate) });
  }
  if (input.permitActiveLossStart && ["suspended", "revoked"].includes(input.status)) {
    periods.push({ startDate: input.permitActiveLossStart, restorationDate: input.restoreDate,
      permitReissueDate: input.permitExpectedReissueDate,
      reissueRequired: revocation.active ? "Yes" : input.status === "revoked" && !input.chemicalRefusal ? "" : "No" });
  }
  const intervals = periods.map(({ startDate, restorationDate, reissueRequired, permitReissueDate, type }) => {
    // Restoration of the existing permit resumes credit on that day.
    // Mandatory issuance resumes credit the day after issue. A missing
    // issuance date leaves the upper bound open, even after reinstatement.
    const resumed = reissueRequired === "Yes" && permitReissueDate ? addDays(permitReissueDate, 1)
      : reissueRequired === "No" || (!reissueRequired && type === "suspension") ? restorationDate : null;
    return { startDate, earliestResume: resumed || restorationDate, latestResume: resumed };
  }).sort((left, right) => left.startDate - right.startDate);
  return {
    earliestDate: qualifyingHoldingDate(original, intervals, "earliestResume"),
    latestDate: qualifyingHoldingDate(original, intervals, "latestResume")
  };
}

function permitHoldingEvidence(input, base, age15, stageCompleted, revocation) {
  const { issue, expiry } = permitDocuments(input);
  const basis = input.permitHistoryBasis;
  const accepted = basis === "accepted";
  const original = accepted || basis === "reissued" ? (Number.isFinite(+input.originalPermitIssue) ? input.originalPermitIssue : null)
    : basis === "first" || !input.functionalIntake ? issue : null;
  const hasHistory = !!issue || accepted;
  const uninterrupted = original ? addDays(original, 182) : hasHistory ? null : addDays(maxDate(base, age15), 182);
  const knownLoss = ["suspended", "revoked"].includes(input.status) ||
    (input.actualReinstatementDate && (!original || input.actualReinstatementDate > original));
  const interrupted = input.permitCreditInterruption === "Yes";
  const missingLoss = interrupted && (!original || input.permitLossEvidenceReview ||
    (!["suspended", "revoked"].includes(input.status) && !input.permitActualLossStart && !input.permitLossPeriods?.length) ||
    (["suspended", "revoked"].includes(input.status) && !input.permitActiveLossStart) ||
    (input.actualReinstatementDate > original && !input.permitActualLossStart));
  const lossUnresolved = missingLoss || (knownLoss && !["Yes", "No", "completed"].includes(input.permitCreditInterruption));
  const { earliestDate, latestDate } = interrupted && !lossUnresolved && original
    ? permitLossBounds(input, revocation, original) : { earliestDate: uninterrupted, latestDate: uninterrupted };
  const exactDate = earliestDate && latestDate && +earliestDate === +latestDate ? earliestDate : null;
  const expiryGap = !!(expiry && ((latestDate && latestDate > expiry) || (!latestDate && earliestDate && earliestDate > expiry)));
  const concurrentCreditUnconfirmed = input.credential === "Nondriver ID" && input.concurrentPermitValid !== "Yes" &&
    original && earliestDate && input.credentialIssue >= original && input.credentialIssue < earliestDate && (!expiry || input.credentialIssue <= expiry);
  const invalidDocument = input.credential === "Instruction Permit" && input.credentialValidity === "invalid" || concurrentCreditUnconfirmed;
  const reissueRequired = !stageCompleted && expiryGap;
  const review = !stageCompleted && hasHistory && (input.permitEvidenceReview || !original || lossUnresolved || invalidDocument);
  const completionDependsOnProjectedRestoration = latestDate && ["suspended", "revoked"].includes(input.status) &&
    input.permitActiveLossStart && latestDate >= input.permitActiveLossStart;
  return { original, issue, expiry, date: exactDate, earliestDate, latestDate, accepted, hasHistory, review, reissueRequired,
    reason: input.permitEvidenceReview || !original ? "missing_original" : lossUnresolved ? "privilege_interruption"
      : expiryGap ? "expiration_requires_reissue" : invalidDocument ? "document_status" : interrupted && !exactDate ? "missing_resumption_evidence" : null,
    completed: stageCompleted || (!review && !reissueRequired && !input.permitExpectedReissueDate &&
      !completionDependsOnProjectedRestoration &&
      !!original && !!latestDate && latestDate <= input.asof) };
}

function buildRoadmap(input) {
  const {dob, asof, credential, status, restoreDate, chemicalRefusal,
    credentialExpiry, priorCredentialType, priorLicenseExpiry,
    hours40, night10, trafficDate, alcoholDate} = input;
  const lossActive = status === "suspended" || status === "revoked";
  const reinstatement = lossActive ? restoreDate : asof;
  const noReinstatementDate = lossActive && !restoreDate;
  const projectedRestore = lossActive && Boolean(restoreDate);
  const base = reinstatement || asof;
  const revocation = revocationIssuance(input, lossActive);
  const historicalReapplication = revocation.restored && revocation.outstanding.length > 0;
  const validNewPermit = revocation.issuedCredential === "Instruction Permit";
  const permitUnaffected = validNewPermit || input.higherCredentialOrderOnly;
  const validThrough = effectiveCredentialExpiry(credential, credentialExpiry);
  const credentialCurrent = !lossActive && !["invalid", "withheld"].includes(input.credentialValidity) &&
    (!revocation.restored || revocation.issuedCredential === credential) &&
    (permitUnaffected || input.outstandingRetest !== "Yes") && input.reapplicationRequired !== "Yes" &&
    (!validThrough || validThrough >= asof) &&
    (!(Object.hasOwn(input, "activeLoss") || input.actualReinstatementDate) ||
      (input.credentialValidity === "valid" && (permitUnaffected || input.outstandingRetest === "No")));
  const ageAtBase = ageAt(dob, base);
  const age15 = licensingAnniversary(dob, 15), age16 = licensingAnniversary(dob, 16);
  const age18 = licensingAnniversary(dob, 18), age21 = licensingAnniversary(dob, 21);
  const full18Window = earlyGraduationWindowOpens(dob);
  const intermediateTraffic = Object.hasOwn(input, "intermediateTrafficDate") ? input.intermediateTrafficDate : trafficDate;
  const intTraffic = intermediateTraffic ? lookbackEligibilityDate(intermediateTraffic, 6) : null;
  const intAlcohol = alcoholDate ? lookbackEligibilityDate(alcoholDate, 12) : null;
  const fullTraffic = trafficDate ? lookbackEligibilityDate(trafficDate, 12) : null;
  const fullAlcohol = alcoholDate ? lookbackEligibilityDate(alcoholDate, 12) : null;
  // All GDL requirements cease at age 21. Age 18 permits direct Full License
  // issuance only when the applicable Full License lookbacks are satisfied.
  // Reinstatement and ordinary examination/application requirements remain.
  const fullLookbackEnd = maxDate(fullTraffic, fullAlcohol);
  const directAdultPath = base >= age21 || (base >= age18 && !input.unconfirmedFullLookback && (!fullLookbackEnd || fullLookbackEnd <= base));
  const exemptionReason = base >= age21
    ? "At age 21, all GDL requirements cease to apply. Ordinary licensing and any independent reinstatement requirements remain."
    : "At age 18–20, an otherwise qualified applicant with clear Full License lookbacks may apply directly for a Full License without first obtaining a permit or Intermediate License.";

  // The date on the selected license is the relevant expiration date, except
  // when a Nondriver ID is selected and the former driver credential is entered.
  const oldDriverExpiry = credential === "Nondriver ID" ? priorLicenseExpiry : credentialExpiry;
  const expiredBeyond184 = Boolean(credential !== "None" && oldDriverExpiry && base > retestDeadline(oldDriverExpiry));
  const nonChemicalRevocation = revocation.active;
  const chemicalRevocation = status === "revoked" && chemicalRefusal === "Yes";
  // A nondriver ID replacing a prior driver license requires a new licensing
  // pathway in the project-owner-confirmed scenario. Do not infer privilege loss.
  // An ID reported as loss-related does not prove voluntary replacement.
  // The return evaluator separately requires verified loss and restoration facts.
  const lossRelatedId = input.nondriverIdDuringLoss === "Yes" ||
    (input.functionalIntake && !input.nondriverIdDuringLoss &&
      (status === "suspended" || chemicalRevocation ||
        ["suspension", "chemical_refusal"].includes(input.reinstatementFrom)));
  const nondriverLicenseReapplication = credential === "Nondriver ID" && !lossRelatedId &&
    ["Intermediate License", "Full License"].includes(priorCredentialType);
  const reportedRetest = input.hasSeparateReapplicationRetest ??
    (input.outstandingRetest === "Yes" && input.independentExaminationOrder !== "Yes");
  const retestingRequired = nonChemicalRevocation || historicalReapplication ||
    expiredBeyond184 || nondriverLicenseReapplication || reportedRetest;
  const reapplicationRequired = retestingRequired || input.reapplicationRequired === "Yes";
  const documentNeedsReview = !lossActive && !reapplicationRequired &&
    Boolean(validThrough && validThrough >= asof) && !credentialCurrent;
  const documentReview = "Confirm credential validity and the applicable transaction with Missouri DOR.";
  const retestNotes = [];
  if (nonChemicalRevocation) retestNotes.push("After reinstatement, complete the full driver examination (knowledge and driving-skills tests), make a new application, and pay the applicable fee. Assumed successfully completed for the projected date; DOR must confirm the exact credential process.");
  if (chemicalRevocation) retestNotes.push(expiredBeyond184
    ? "The former credential expired more than 184 days before the projected application/reinstatement date; the applicable written and skills tests are included as requirements under 12 CSR 10-24.190. Chemical-refusal reinstatement requirements also apply."
    : "Chemical Refusal Revocation selected. The calculator does not automatically impose the nonchemical-revocation retesting rule. DOR's published reinstatement checklist separately identifies the SATOP completion, SR-22 filing for two years, applicable reinstatement fee, and an ignition interlock device when the record shows more than one alcohol/drug-related law-enforcement contact. Confirm all case-specific requirements with DOR.");
  else if (expiredBeyond184 && !nonChemicalRevocation) retestNotes.push("The former license/permit was not renewed within 184 days after expiration. The applicable written and skills tests are required under 12 CSR 10-24.190; assumed completed for this projection.");

  if (nondriverLicenseReapplication) retestNotes.push("The reported Nondriver ID replaced a prior driver license. Complete the applicable knowledge and driving-skills examinations and new license application before license issuance; verify requirements with DOR.");
  if (reportedRetest) retestNotes.push("Confirm and complete any outstanding full re-examination before issuance.");
  if (historicalReapplication) retestNotes.push("Actual reinstatement does not clear mandatory reapplication. Complete applicable examinations and obtain the new credential.");

  const intermediateIssue = credential === "Intermediate License" ? input.credentialIssue
    : (credential === "Nondriver ID" || (input.projectionMode === true && credential === "Full License")) &&
      priorCredentialType === "Intermediate License" ? input.priorCredentialIssue : null;
  const priorFull = credential === "Full License" ||
    (credential === "Nondriver ID" && priorCredentialType === "Full License");
  // A prior Full License alone supplies no evidence of permit completion.
  const needsPermitEvidence = priorFull;
  // A known traditional Intermediate issuance can carry its established
  // credit forward. An adult Intermediate may have bypassed the permit stage.
  const permitStageCompleted = input.permitCompletion === "Yes" ||
    (input.permitCompletion !== "No" && Boolean(intermediateIssue && intermediateIssue < age18));
  const hoursKnownComplete = hours40 === "Yes" && night10 === "Yes";
  const trainingUnverified = input.projectionMode === true && !hoursKnownComplete &&
    hours40 !== "No" && night10 !== "No";
  const intermediateRecordGate = maxDate(base, intTraffic, intAlcohol);
  const adultIntermediateGate = maxDate(age18, intermediateRecordGate);
  const permitHolding = permitHoldingEvidence(input, base, age15, permitStageCompleted, revocation);
  const traditionalFloor = maxDate(age16, intermediateRecordGate);
  const expectedPermit = input.permitExpectedReissueDate;
  const traditionalGate = maxDate(traditionalFloor, permitStageCompleted ? null : permitHolding.earliestDate,
    permitHolding.reissueRequired ? expectedPermit : null);
  const boundaryControls = !permitStageCompleted && (!permitHolding.latestDate ||
    permitHolding.latestDate > traditionalGate);
  // Training answers establish completion, not a date at which unfinished
  // training will be complete. Keep a possible earlier path separate from the
  // adult projection. Unconfirmed prior Full history still needs P04 review.
  let traditionalIntermediate = null;
  if (!noReinstatementDate && needsPermitEvidence && !permitStageCompleted && maxDate(age16, intermediateRecordGate) < age18) {
    traditionalIntermediate = { state: "review", date: null };
  } else if (!noReinstatementDate && traditionalGate < age18) {
    traditionalIntermediate = permitHolding.review || boundaryControls ? { state: "review", date: null }
      : permitHolding.reissueRequired && !expectedPermit ? { state: "conditional", date: null }
      : !permitStageCompleted && !hoursKnownComplete && !trainingUnverified
      ? { state: "conditional", date: null } : { state: "supported", date: traditionalGate };
  }

  function stage(name, date, state, reason, requirements = []) {
    return {name, date: date || null, state, reason, requirements: [...requirements, ...retestNotes]};
  }
  function blockedStage(name, reason, requirements = []) {
    return stage(name, null, "blocked", reason, requirements);
  }
  function futureOrNow(name, date, reason, requirements = [], current = false) {
    if (!date) return blockedStage(name, reason, requirements);
    if (current && credentialCurrent)
      return stage(name, input.credentialIssue, "current", "This is the credential reported as most recently issued. The calculator cannot verify its live status on the DOR record.");
    const state = date > asof ? "future" : (projectedRestore || reportedRetest || historicalReapplication) ? "conditional" : "eligible";
    if (projectedRestore) reason += " This projection requires DOR to confirm actual full reinstatement.";
    return stage(name, date, state, reason, requirements);
  }

  let permit, intermediate, full;
  const activeLossNote = noReinstatementDate
    ? "The driving privilege is currently reported as " + status + ". No driver credential can be issued until DOR confirms full reinstatement. Enter a projected reinstatement date to calculate conditional milestones."
    : "";

  // Stage 1 — Instruction Permit. Nondriver ID does not imply a loss of privilege.
  if (noReinstatementDate) {
    permit = blockedStage("Instruction Permit", activeLossNote, ["A valid noncommercial instruction permit may be held with a Nondriver ID, but not while the driving privilege is suspended or revoked."]);
  } else if (credential === "Full License" && credentialCurrent && !permitStageCompleted) {
    permit = stage("Instruction Permit", null, "not-applicable", "A valid Full License is already held. A new permit is not required.");
  } else if (directAdultPath && !(credential === "Instruction Permit" && credentialCurrent) && !permitStageCompleted) {
    permit = stage("Instruction Permit", null, "not-applicable", exemptionReason + " An Instruction Permit is not required for this pathway.");
  } else if (directAdultPath && (lossActive || credential === "Nondriver ID" || (historicalReapplication && !validNewPermit))) {
    permit = stage("Instruction Permit", null, "not-applicable", exemptionReason + " A new Instruction Permit is not required for this pathway.");
  } else {
    const permitDateEligible = maxDate(base, age15);
    const permitRequirements = ["Minimum age 15; required vision, road-sign and knowledge testing; qualified-person permission and license-office application."];
    if (credential === "Instruction Permit" && credentialCurrent) {
      permit = futureOrNow("Instruction Permit", asof, "The applicant reports holding an Instruction Permit.", permitRequirements, true);
    } else if (credential === "Instruction Permit" && documentNeedsReview) {
      permit = blockedStage("Instruction Permit", documentReview);
    } else if (permitStageCompleted && !historicalReapplication && credential !== "Nondriver ID" &&
      (!lossActive || (credential === "Full License" && !nonChemicalRevocation) || status === "suspended")) {
      permit = stage("Instruction Permit", null, "completed", "Completed learner-permit history carries forward. The 182-day period is not restarted.");
    } else {
      permit = futureOrNow("Instruction Permit", permitDateEligible,
        "Earliest age/reinstatement date for a new Instruction Permit. A Nondriver ID may be retained with a valid noncommercial instruction permit; it must be surrendered before a driver license is issued.", permitRequirements);
      if (permitDateEligible >= age18) {
        permit.optional = true;
        permit.reason += " An Instruction Permit is optional for supervised practice.";
      }
    }
  }

  // Stage 2 — Intermediate License. P03 applies at issuance. The adult
  // candidate is independent of traditional permit and training evidence.
  if (noReinstatementDate) {
    intermediate = blockedStage("Intermediate License", activeLossNote);
  } else if (credential === "Intermediate License" && documentNeedsReview) {
    intermediate = blockedStage("Intermediate License", documentReview);
  } else if (credential === "Intermediate License" && credentialCurrent) {
    const extension = credentialExpiry && validThrough > credentialExpiry
      ? " The statutory five-business-day extension applies to the printed expiration."
      : "";
    intermediate = stage("Intermediate License", input.credentialIssue, "current", "This is the credential reported as most recently issued. Verify its current validity and any record restrictions with DOR." + extension);
  // Prior graduation is historical evidence, not current eligibility when
  // a new examination/application is required. Reapply the lookbacks then.
  } else if (priorFull && !reapplicationRequired) {
    intermediate = !permitStageCompleted
      ? stage("Intermediate License", null, "not-applicable", "A Full License was previously issued. The record does not establish a prior Intermediate milestone.")
      : stage("Intermediate License", null, "completed", "The previously issued Full License supersedes Intermediate. Established permit-stage history remains on record.");
  } else if (directAdultPath) {
    intermediate = stage("Intermediate License", null, "not-applicable", exemptionReason + " An Intermediate License is not required for this pathway.");
  } else {
    if (traditionalIntermediate?.date) {
      intermediate = futureOrNow("Intermediate License", traditionalIntermediate.date,
        "Earliest traditional issuance date after the applicable age, permit holding, training, traffic and alcohol requirements.");
      intermediate.issuancePath = "traditional";
      if (!permitStageCompleted && trainingUnverified) intermediate.state = "conditional";
      if (permitHolding.reissueRequired || expectedPermit) {
        intermediate.permitReissueRequired = true;
        intermediate.state = "conditional";
        intermediate.reason = "Obtain the required qualifying permit before Intermediate issuance. The projection preserves applicable holding credit. Confirm the timing of the two transactions with Missouri DOR.";
      }
      if (!intermediate.permitReissueRequired && permitHolding.expiry && (traditionalIntermediate.date > permitHolding.expiry ||
          (input.intendedCredential === "Intermediate License" && input.intendedIssuanceDate > permitHolding.expiry))) {
        intermediate.directPermitGraduation = true;
        const application = maxDate(traditionalIntermediate.date,
          input.intendedCredential === "Intermediate License" ? input.intendedIssuanceDate : null);
        intermediate.expirationRetest = application > retestDeadline(permitHolding.expiry);
        intermediate.reason = trainingUnverified && !permitStageCompleted
          ? "The holding dates support an Intermediate projection. Complete applicable training and examinations before issuance."
          : "Proceed directly to Intermediate issuance with established holding and training credit after completing applicable examinations. The expired permit cannot be used for driving.";
      }
    } else if (adultIntermediateGate >= age21) {
      intermediate = stage("Intermediate License", null, "not-applicable", "The applicant reaches age 21 before this Intermediate License milestone; all GDL requirements cease at age 21. Evaluate the Full License pathway instead.");
    } else {
      intermediate = futureOrNow("Intermediate License", adultIntermediateGate,
        "At ages 18–20, no prior Instruction Permit, 182-day holding period or supervised driving hours are required for Intermediate issuance. Applicable lookbacks, examinations, reinstatement and ordinary licensing requirements still apply.");
      intermediate.issuancePath = "adult";
    }
  }

  // Stage 3 — Full License. Under-21 traffic/alcohol gates are independent.
  // The owner confirmed on 2026-12-08 that BOTH GDL lookbacks cease at 21.
  // Cap the combined GDL record gate at the 21st birthday, never the reinstatement gate.
  if (noReinstatementDate) {
    full = blockedStage("Full License", activeLossNote + " A person whose Intermediate License or driving privilege is suspended or revoked must have the privilege fully reinstated before applying for a Full License. If the Intermediate License was revoked under Chapter 302, complete examination, new application and fee requirements also apply under §302.178(7).", ["Nondriver ID must be surrendered before a driver license is returned or issued."]);
  } else if (credential === "Full License" && documentNeedsReview) {
    full = blockedStage("Full License", documentReview);
  } else if (credential === "Full License" && credentialCurrent) {
    full = stage("Full License", input.credentialIssue, "current", "This is the credential reported as most recently issued. Verify current validity and any record restrictions with DOR.");
  } else {
    const fullRequirements = ["Meet applicable identity, fee, vision, road-sign and examination requirements.", "Any required reinstatement must be fully completed before issuance."];
    let fullGate;
    if (ageAtBase < 18) {
      // Early graduation requires a valid Intermediate on the application day.
      fullGate = !input.transactionAwareEarlyGraduation && intermediate.state === "current" && (!validThrough || full18Window <= validThrough)
        ? maxDate(base, full18Window) : maxDate(base, age18);
    } else {
      fullGate = base;
    }
    const under21RecordGate = fullLookbackEnd && fullLookbackEnd < age21 ? fullLookbackEnd : age21;
    if (fullLookbackEnd) fullGate = maxDate(fullGate, under21RecordGate);
    if (fullGate < age18 && validThrough && fullGate > validThrough) fullGate = age18;
    // An exemption never moves the result before the ordinary licensing base.
    fullGate = maxDate(fullGate, base);
    const fullRequirementsLocal = [...fullRequirements];
    if (fullGate >= age21) fullRequirementsLocal.push("At age 21 all GDL requirements, including traffic and alcohol lookbacks, cease to apply. Separate reinstatement, examination and ordinary licensing requirements remain.");
    else if (fullGate >= age18 && !intermediateIssue && !priorFull) fullRequirementsLocal.push("At age 18–20, when all other licensing requirements including applicable Full License lookbacks are met, no prior Instruction Permit or Intermediate License is required. Complete applicable driver examinations before issuance.");
    if (fullAlcohol && fullGate < age21) fullRequirementsLocal.push("The reported alcohol-related event is used for the under-21 GDL lookback; DOR determines any independent restriction.");
    if (credential === "Nondriver ID") fullRequirementsLocal.push("Surrender the Nondriver ID before Full License issuance. A valid noncommercial Instruction Permit may be held with the Nondriver ID.");
    if (retestingRequired) fullRequirementsLocal.push("Complete the full examination/new application requirements listed above before issuance.");
    const fullReason = "Earliest projected Full License date after the applicable age, reinstatement, record-lookback and examination requirements. At 21 all GDL lookbacks cease; independent reinstatement, testing and licensing restrictions still apply.";
    full = futureOrNow("Full License", fullGate, fullReason + (directAdultPath ? " " + exemptionReason : ""), fullRequirementsLocal);
  }

  // Keep current-credential state separate from the future eligibility state.
  // If a selected license was revoked/suspended, its stage icon reports that loss,
  // while the stage copy still reports the projected reissuance date if calculable.
  if (lossActive) {
    const selectedStage = credential === "Instruction Permit" ? permit : credential === "Intermediate License" ? intermediate : credential === "Full License" ? full : null;
    if (selectedStage) selectedStage.previousCredentialStatus = status;
  }

  const stages = [permit, intermediate, full];
  for (const stage of stages) {
    if (["completed", "not-applicable", "blocked"].includes(stage.state)) continue;
    const missing = input.controllingEvidence?.find(item => item.credential === stage.name ||
      (item.blocksIssuance && stage.state !== "current") ||
      (item.field === "credentialValidity" && stage.name === "Full License" && stage.date < age18));
    if (missing) Object.assign(stage, { date: null, state: "blocked", reason: missing.message, requirements: [], needsConfirmation: true });
    const matchingOrder = input.examinationOrders?.some(order => order.credentialType === stage.name &&
      (order.transaction === "issuance" || (order.transaction === "reapplication" && reapplicationRequired)));
    if (matchingOrder && ["eligible", "future", "conditional"].includes(stage.state)) {
      Object.assign(stage, { date: null, state: "blocked", reason: "Confirm the applicable examination order and issuance requirements with Missouri DOR.", requirements: [], needsConfirmation: true });
    }
  }
  if (intermediate.directPermitGraduation && intermediate.date && permit.state !== "current" && permit.date) {
    permit.optional = true;
    permit.reason += " Permit reissuance is optional for practice before direct Intermediate graduation.";
  }
  if (intermediate.date && full.date && ["eligible", "future", "conditional"].includes(intermediate.state) &&
      ["eligible", "future", "conditional"].includes(full.state) && intermediate.date >= full.date && full.date >= age18) {
    intermediate.optional = true;
  }
  const candidates = stages.filter(s => !s.optional && s.date && ["eligible", "future", "conditional"].includes(s.state));
  const tieOrder = (ageAtBase >= 18 && credential !== "Nondriver ID") || priorFull
    ? ["Full License", "Intermediate License", "Instruction Permit"]
    : ["Instruction Permit", "Intermediate License", "Full License"];
  const next = candidates.sort((a,b) => a.date - b.date || tieOrder.indexOf(a.name)-tieOrder.indexOf(b.name))[0] || null;
  return {permit, intermediate, full, next, base, projectedRestore, noReinstatementDate,
    retestingRequired, reapplicationRequired, retestNotes, ageAtBase, trafficDate, alcoholDate, intTraffic, intAlcohol,
    fullTraffic, fullAlcohol, directAdultPath, nonChemicalRevocation, chemicalRevocation, expiredBeyond184, nondriverLicenseReapplication, validThrough, permitStageCompleted, permitHolding, traditionalIntermediate, revocation};
}

module.exports = { buildRoadmap, lookbackEligibilityDate, addDays, addMonths, addYears, maxDate,
  licensingAnniversary, earlyGraduationWindowOpens, ageAt, calendarDaysBetween, retestDeadline,
  effectiveCredentialExpiry, revocationIssuance, permitDocuments };

  };
  definitions['./record-evidence'] = function (module, exports, require) {
// P07 accepts an applicant's established latest controlling date, or typed
// qualifying evidence. It never derives dates from arrests, notices or sanctions.
const effectiveTypes = new Set(['administrative_suspension', 'administrative_revocation', 'chemical_refusal']);
const convictionTypes = new Set(['alcohol_conviction', 'drug_impaired_conviction']);
const confirmedDateTypes = new Set(['other', 'restricted_privilege', 'same_incident']);

function evaluateRecordEvidence(input, parseDate) {
  const errors = [];
  const asof = parseDate(input.asof);
  const dob = parseDate(input.dob);
  const add = (field, code, message) => errors.push({ field, code, message });
  function establishedDate(field, value, label, latest = asof) {
    const date = parseDate(value);
    if (!date) {
      add(field, value ? 'invalid_date' : 'required', `Enter or confirm the ${label} with Missouri DOR.`);
    } else if (dob && date < dob) {
      add(field, 'before_birth', `The ${label} cannot be before the applicant's date of birth.`);
    } else if (latest && date > latest) {
      add(field, 'future_event_date', `The ${label} cannot be after the applicable reported date.`);
    } else return date;
    return null;
  }

  const traffic = input.trafficHistory === 'Yes'
    ? establishedDate('trafficDate', input.trafficDate, 'most recent applicable point-assessed conviction date') : null;
  const trafficReview = input.trafficHistory === 'Yes' && !traffic;
  const nonalcoholic = input.trafficHistory === 'Yes' && input.nonalcoholicTrafficHistory !== 'No' &&
    input.trafficClassification !== 'nonalcoholic' && input.nonalcoholicTrafficDate
    ? establishedDate('nonalcoholicTrafficDate', input.nonalcoholicTrafficDate, 'latest established nonalcoholic point-assessed conviction date', traffic || asof)
    : null;
  const classification = input.trafficClassification;
  const separate = classification === 'alcohol_related' && input.nonalcoholicTrafficHistory === 'Yes';
  const noNonalcoholic = classification === 'alcohol_related' && input.nonalcoholicTrafficHistory === 'No';
  const useOverall = classification === 'nonalcoholic';
  const intermediateTrafficReview = input.trafficHistory === 'Yes' && !nonalcoholic && !noNonalcoholic &&
    (!useOverall || separate || trafficReview);
  const intermediateTraffic = nonalcoholic || (useOverall && !intermediateTrafficReview ? traffic : null);

  let alcohol = null;
  if (input.alcoholHistory === 'Yes') {
    if (!Array.isArray(input.alcoholEvents) || !input.alcoholEvents.length) {
      alcohol = establishedDate('alcoholDate', input.alcoholDate, 'latest applicable alcohol-related controlling date');
    } else {
      const pending = [];
      const confirmed = [];
      for (const action of input.alcoholEvents) {
        // Exclusion is action-specific. A dismissal or removal never erases
        // another qualifying action, even when both carry one incident ID.
        if (['removed', 'inapplicable'].includes(action?.disposition)) continue;
        if (action?.disposition !== 'applicable') {
          pending.push('Confirm which reported action qualifies with Missouri DOR.');
        } else confirmed.push(action);
      }
      for (const action of confirmed) {
        const value = effectiveTypes.has(action.type) ? action.effectiveDate
          : convictionTypes.has(action.type) ? action.convictionDate
            : action.type === 'restricted_privilege' ? action.recognizedEffectiveDate || action.controllingDate
              : confirmedDateTypes.has(action.type) ? action.controllingDate : null;
        const date = establishedDate('alcoholDate', value, action.type === 'restricted_privilege'
          ? 'DOR-confirmed restricted-privilege controlling date' : 'applicable controlling date');
        if (date && (!alcohol || date > alcohol)) alcohol = date;
      }
      for (const message of new Set(pending)) add('alcoholDate', 'confirmation_required', message);
    }
  }
  const alcoholReview = errors.some(error => error.field === 'alcoholDate');
  return { traffic, intermediateTraffic, alcohol, trafficReview, intermediateTrafficReview, alcoholReview, errors };
}

module.exports = { evaluateRecordEvidence };

  };
  definitions['./input-validation'] = function (module, exports, require) {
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

  };
  definitions['./applicant-facts'] = function (module, exports, require) {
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

  };
  definitions['./ordinary-renewal'] = function (module, exports, require) {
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

  };
  definitions['./credential-return'] = function (module, exports, require) {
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

  };
  definitions['./applicant-status'] = function (module, exports, require) {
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

  };
  definitions['./examination-results'] = function (module, exports, require) {
const { addYears } = require('./gdl-engine');
const { isoDate } = require('./applicant-facts');
const { parseApplicantDate } = require('./input-validation');

function evaluateComponent({ completedDate, retestOn }, evaluationDate) {
  const ordinaryValidThrough = completedDate ? isoDate(addYears(parseApplicantDate(completedDate), 1)) : null;
  let state = 'not_reported';
  if (completedDate) {
    // The anniversary is inclusive. A separately confirmed earlier retest
    // date is the first day the earlier completion cannot be used.
    if (retestOn && completedDate < retestOn && evaluationDate >= retestOn) state = 'retest_due';
    else state = evaluationDate > ordinaryValidThrough ? 'expired' : 'valid';
  }
  return { state, completedDate, ordinaryValidThrough, retestOn };
}

function evaluateExaminations(facts, stage, required) {
  if (!required || !stage.dateISO || !['eligible', 'future', 'conditional'].includes(stage.state)) return null;
  const { intendedIssuance, examinations } = facts;
  const dateISO = intendedIssuance?.credentialType === stage.baselineName &&
    intendedIssuance.dateISO > stage.dateISO ? intendedIssuance.dateISO : stage.dateISO;
  const components = { written: evaluateComponent(examinations.written, dateISO) };
  if (stage.baselineName !== 'Instruction Permit') components.skills = evaluateComponent(examinations.skills, dateISO);
  return {
    dateISO, components,
    state: Object.values(components).every(item => item.state === 'valid') ? 'results_valid' : 'outstanding',
    credentialIssuanceOutstanding: true,
    sourceRuleIds: ['GDL-EXAM-RESULT-VALIDITY']
  };
}

function evaluateIndependentOrders(facts) {
  const { examinations, intendedIssuance, asOfDate } = facts;
  if (!examinations.discretionaryOrderReported) return null;
  const orders = examinations.orders.map(order => {
    const dateISO = order.transaction === 'existing_credential' ? asOfDate
      : intendedIssuance?.credentialType === order.credentialType ? intendedIssuance.dateISO : null;
    const components = Object.fromEntries(order.components.map(name => [
      name, order.acceptedDates[name] || (order.disposition === 'accepted' && order.acceptedOn)
        ? { state: 'accepted', dateISO: order.acceptedDates[name] }
        : dateISO && examinations[name]
        ? evaluateComponent(examinations[name], dateISO) : { state: 'not_determined' }
    ]));
    return { ...order, dateISO, results: components };
  });
  const unresolved = !orders.length || orders.some(order => !order.transactionConfirmed || !order.components.length ||
    (order.disposition === 'accepted' && !orderAcceptanceDate(order)) ||
    !order.disposition || (order.disposition === 'pending' && order.deadline && order.deadline < asOfDate));
  return { state: unresolved ? 'review' : 'documented', orders };
}

function orderAcceptanceDate(order) {
  if (order.disposition !== 'accepted' || !order.components.length) return null;
  const dates = order.components.map(name => order.acceptedDates[name]);
  if (!order.acceptedOn && dates.some(date => !date)) return null;
  return [order.acceptedOn, ...dates].filter(Boolean).sort().at(-1);
}

// Passing a general examination is not proof that DOR accepted that component
// for this specific order. Only the accepted dates on the order clear it.
function transactionExamGate(examinations, transaction, credentialType) {
  if (!examinations.discretionaryOrderReported) return null;
  const orders = examinations.orders.filter(order =>
    order.transaction === transaction && order.credentialType === credentialType);
  if (!examinations.orders.length || orders.some(order => !order.transactionConfirmed)) {
    return { reason: 'discretionary_examination_order' };
  }
  const acceptedDates = orders.map(orderAcceptanceDate);
  if (acceptedDates.some(date => !date)) {
    return { reason: 'independent_examinations_outstanding' };
  }
  if (!orders.length) return null;
  return { dateISO: acceptedDates.sort().at(-1) };
}

module.exports = { evaluateExaminations, evaluateIndependentOrders, transactionExamGate };

  };
  definitions['./early-graduation'] = function (module, exports, require) {
const { addDays, licensingAnniversary, earlyGraduationWindowOpens, maxDate, retestDeadline } = require('./gdl-engine');
const { isoDate, examinationOrderAffects } = require('./applicant-facts');
const { parseApplicantDate } = require('./input-validation');

const sourceRuleIds = ['GDL-P06-EARLY-GRADUATION'];
const actionable = new Set(['eligible', 'future', 'conditional']);

// Evaluate the dependency before selecting a Full milestone. Eligibility to
// obtain an Intermediate never establishes that a valid license was issued.
function evaluateEarlyGraduation(input, raw, facts, transactions) {
  const eighteenth = licensingAnniversary(input.dob, 18);
  const floor = maxDate(raw.base, earlyGraduationWindowOpens(input.dob), raw.fullTraffic, raw.fullAlcohol);
  if (floor >= eighteenth || !actionable.has(raw.full.state)) return null;
  const { credential, privilege, examinations } = facts;
  const license = credential?.type === 'Nondriver ID' ? facts.previousCredential : credential;
  const recovery = transactions.credentialReturn?.credentialType === 'Intermediate License' ? transactions.credentialReturn : null;
  const renewal = recovery?.renewalAfterReinstatement || transactions.ordinaryRenewal;
  let retestAfter = null;
  const review = reason => ({ type: 'early_graduation', state: 'review', dateISO: null, reason, sourceRuleIds });
  const step = (id, title, date, status = 'pending') => ({ id, title, dateISO: isoDate(date), status });
  const reinstate = () => {
    const actual = parseApplicantDate(privilege.actualReinstatementDate);
    return step('reinstatement', 'Complete full reinstatement', raw.projectedRestore ? raw.base : actual,
      raw.projectedRestore ? 'pending' : 'met');
  };
  function candidate(path, date, reason, steps = [], prerequisite = null, conditional = false) {
    if (date >= eighteenth) return null;
    return { type: 'early_graduation', path, dateISO: isoDate(date), prerequisite, reason, sourceRuleIds,
      state: conditional || prerequisite || raw.projectedRestore ? 'conditional' : date > input.asof ? 'future' : 'eligible',
      sequence: [...steps, step('graduate_full', 'Graduate to Full License', date)] };
  }

  if (input.outOfStateFullConfirmed === 'Yes' && !credential && !raw.reapplicationRequired) {
    return candidate('out_of_state_full', floor,
      'Missouri DOR confirmed qualifying out-of-state Full License transfer evidence. Complete the applicable transfer and graduation requirements.',
      [], null, true);
  }

  if (license?.type === 'Intermediate License') {
    const printed = parseApplicantDate(license.printedExpirationDate);
    const renewalDeadline = retestDeadline(printed);
    const effective = parseApplicantDate(recovery?.validThrough || credential.effectiveExpirationDate);
    const recoveryDate = actionable.has(recovery?.state) ? parseApplicantDate(recovery.dateISO) : null;
    if (examinationOrderAffects(examinations, 'existing_credential', 'Intermediate License') &&
        raw.intermediate.state !== 'current' && !raw.reapplicationRequired) {
      return review('Confirm how the independent examination order affects the Intermediate License used for early graduation.');
    }
    if (raw.intermediate.state === 'current' && floor <= effective) {
      return candidate(floor > printed ? 'extended_intermediate' : 'valid_intermediate', floor,
        floor > printed ? 'The Intermediate remains valid under its five-business-day extension on this date.'
          : 'An issued valid Intermediate, including a valid temporary license, qualifies for the early graduation window.');
    }
    if (recoveryDate && maxDate(floor, recoveryDate) <= effective) {
      const date = maxDate(floor, recoveryDate);
      return candidate('intermediate_return', date, 'Recover the valid Intermediate after full reinstatement before graduating.',
        [reinstate(), step('return_intermediate', 'Recover Intermediate License', recoveryDate)], 'credential_return');
    }
    if (floor > effective && renewal?.credentialType === 'Intermediate License' && actionable.has(renewal.state)) {
      const graduationDate = maxDate(floor, parseApplicantDate(renewal.dateISO));
      if (graduationDate <= renewalDeadline) {
        const steps = recovery?.renewalAfterReinstatement ? [reinstate()] : [];
        if (renewal.surrenderNondriverId) steps.push(step('surrender_id', 'Surrender the Nondriver ID', floor));
        return candidate('renewable_expired_intermediate', graduationDate,
          'Graduate directly with the ordinarily renewable expired Intermediate. Separate renewal is unnecessary. The expired license cannot be used for driving.',
          steps, null, renewal.state === 'conditional');
      }
      // This path is conditional on leaving the expired license unrenewed.
      // P01 still supplies an independent ordinary renewal option before then.
      retestAfter = addDays(renewalDeadline, 1);
    }
    if (raw.expiredBeyond184 && raw.base > renewalDeadline) retestAfter = addDays(renewalDeadline, 1);
    if (!raw.reapplicationRequired && !retestAfter && raw.intermediate.state !== 'current') {
      return review('Confirm whether the Intermediate License is valid, returnable or ordinarily renewable for early graduation.');
    }
  }

  const intermediate = raw.intermediate;
  if (intermediate.permitReissueRequired && intermediate.date <= input.permitExpectedReissueDate) {
    return review('Confirm the timing of required permit reissuance and Intermediate issuance before early graduation.');
  }
  const confirmedReapplication = retestAfter || raw.expiredBeyond184 || raw.nonChemicalRevocation || raw.revocation.restored;
  if (raw.reapplicationRequired && !confirmedReapplication) {
    return review('Confirm whether the independently required retesting or reapplication supports early graduation.');
  }
  if (intermediate.issuancePath !== 'traditional' || !actionable.has(intermediate.state) || !intermediate.date) {
    return raw.traditionalIntermediate?.state === 'review' || intermediate.needsConfirmation
      ? review('Confirm the traditional Intermediate requirements before projecting early Full graduation.') : null;
  }
  const intended = input.intendedCredential === 'Intermediate License' ? input.intendedIssuanceDate : null;
  const issue = maxDate(intermediate.date, intended, retestAfter);
  const date = maxDate(floor, issue);
  const steps = [];
  if (raw.projectedRestore || privilege.actualReinstatementDate) steps.push(reinstate());
  if (raw.retestingRequired || intermediate.expirationRetest || retestAfter) {
    steps.push(step('complete_examinations', 'Complete applicable examinations', issue));
  } else {
    steps.push(step('intermediate_requirements', 'Complete applicable Intermediate requirements', issue));
  }
  steps.push(step('issue_intermediate', 'Obtain an issued valid Intermediate License', issue));
  const reason = 'Obtain an issued valid Intermediate before graduating. A valid temporary Intermediate is sufficient. Both transactions can occur on the same day.';
  return candidate(confirmedReapplication ? 'intermediate_reapplication' : 'intermediate_issuance', date,
    retestAfter ? 'If the Intermediate remains expired beyond the renewal deadline, complete mandatory retesting and reapplication. ' + reason : reason,
    steps, retestAfter ? 'expiration_reapplication' : 'intermediate_issuance');
}

module.exports = { evaluateEarlyGraduation };

  };
  definitions['./eligibility-presentation'] = function (module, exports, require) {
const { parseApplicantDate } = require('./input-validation');

const actionable = new Set(['eligible', 'future', 'conditional']);
const transactionNames = { ordinary_renewal: 'Renew', credential_return: 'Recover' };

function transactionMilestone(stage, candidate, facts) {
  const isReturn = candidate.type === 'credential_return';
  const verb = transactionNames[candidate.type];
  const conditional = candidate.state === 'conditional';
  const actionLabel = conditional ? `Conditional ${isReturn ? 'return' : 'renewal'}`
    : candidate.state === 'future' ? 'Renewal window opens'
      : isReturn ? 'Eligible for return' : 'Eligible to renew';
  const requirements = [{
    id: 'TRANSACTION-NO-LOOKBACK', title: 'GDL issuance lookbacks do not apply',
    status: 'not_applicable', explanation: 'This candidate is for the existing license.',
    sourceRuleIds: candidate.sourceRuleIds
  }];
  if (facts.privilege.expectedReinstatementDate) requirements.push({
    id: 'TRANSACTION-REINSTATEMENT', title: 'Confirm actual full reinstatement',
    status: 'pending', explanation: 'The expected date is a projection.',
    dueDate: parseApplicantDate(facts.privilege.expectedReinstatementDate), isControlling: true
  });
  if (candidate.surrenderNondriverId) requirements.push({
    id: 'TRANSACTION-SURRENDER-ID', title: 'Surrender the Nondriver ID',
    status: 'pending', explanation: 'Surrender is required before the license can be returned or renewed.'
  });
  const date = parseApplicantDate(candidate.dateISO);
  if (candidate.independentExaminationsAcceptedOn) requirements.push({
    id: 'TRANSACTION-ORDER-ACCEPTED', title: 'Independent examination requirements accepted', status: 'met',
    explanation: 'The DOR order for this transaction was satisfied.',
    dueDate: parseApplicantDate(candidate.independentExaminationsAcceptedOn)
  });
  const timing = conditional ? 'Complete the applicable conditions before you can'
    : candidate.state === 'future' ? 'When the renewal window opens, you can' : 'You can';
  return {
    ...stage, name: stage.baselineName, nextLabel: `${verb} ${stage.baselineName}`,
    actionLabel, transactionType: candidate.type, state: candidate.state,
    dateISO: candidate.dateISO, date, controllingDate: date,
    examAssessment: null, optional: false, sourceRuleIds: candidate.sourceRuleIds,
    reason: `${timing} ${isReturn ? 'recover' : 'renew'} your existing ${stage.baselineName}.` +
      (candidate.deadline ? ` The ordinary renewal deadline is ${candidate.deadline}.` : ''),
    requirements, previousCredentialStatus: undefined
  };
}

function reviewMilestone(stage, candidate) {
  const reason = candidate.reason === 'independent_examinations_outstanding'
    ? 'Confirm the required components and complete the independent examination order before this transaction.'
    : 'Confirm with Missouri DOR whether this credential can be returned or renewed and whether a new application or exams are required.';
  return { ...stage, dateISO: null, date: null, controllingDate: null, examAssessment: null,
    state: 'blocked', actionLabel: 'Additional information required',
    reason, requirements: [{ id: 'TRANSACTION-REVIEW', title: 'Confirm the licensing transaction', status: 'review', explanation: reason }] };
}

function buildPresentation(stages, transactions, facts, applicantStatus) {
  const recovery = transactions.credentialReturn;
  const candidates = [recovery, recovery?.renewalAfterReinstatement, transactions.ordinaryRenewal].filter(Boolean);
  const additional = [];
  const holdsIntermediate = stages.some(stage => stage.baselineName === 'Intermediate License' && stage.state === 'current');
  const milestones = stages.map(stage => {
    const prior = facts.previousCredential;
    if (stage.baselineName === 'Instruction Permit' && facts.credential?.type === 'Nondriver ID' &&
        prior?.type === 'Instruction Permit' && prior.concurrentPermitValid === true &&
        applicantStatus.credentialStatus === 'valid') {
      const date = parseApplicantDate(prior.issueDate);
      return { ...stage, state: 'current', dateISO: prior.issueDate, date, controllingDate: date, examAssessment: null,
        actionLabel: 'Currently valid', requirements: [],
        reason: 'The reported noncommercial permit remains valid alongside the Nondriver ID.' };
    }
    const related = candidates.filter(candidate => candidate.credentialType === stage.baselineName);
    const available = related.find(candidate => candidate.dateISO && actionable.has(candidate.state));
    if (available) {
      const action = transactionMilestone(stage, available, facts);
      if (stage.state !== 'current') return action;
      additional.push(action);
    }
    const expired = facts.credential?.effectiveExpirationDate < facts.asOfDate;
    const review = related.find(candidate => candidate.state === 'review' &&
      (candidate.type === 'credential_return' || expired));
    if (stage.state !== 'current' && !transactions.reapplication && review) return reviewMilestone(stage, review);
    const issuanceLabel = stage.directPermitGraduation || stage.graduation ? 'Graduate to' : transactions.reapplication ? 'Reapply for'
      : stage.baselineName === 'Full License' && holdsIntermediate ? 'Graduate to'
        : 'Apply for';
    return {
      ...stage,
      actionLabel: stage.graduation ? stage.graduation.prerequisite ? 'Early graduation after Intermediate' : 'Early Full License graduation'
        : stage.directPermitGraduation ? 'Direct Intermediate graduation'
        : stage.optional && actionable.has(stage.state) ? 'Optional supervised practice'
        : stage.state === 'current' ? 'Currently valid'
        : stage.state === 'completed' ? 'Previously completed'
          : stage.state === 'not-applicable' ? 'Not required'
            : stage.state === 'blocked' ? 'Additional information required'
              : stage.state === 'eligible' ? 'Eligible to apply' : 'Projected eligibility',
      nextLabel: `${issuanceLabel} ${stage.name}`
    };
  });
  const [permit, intermediate, full] = milestones;
  const earliestFull = full.dateISO && actionable.has(full.state) ? full : null;
  if (full.graduation?.path === 'renewable_expired_intermediate' && intermediate.transactionType === 'ordinary_renewal') {
    intermediate.optional = true;
    intermediate.actionLabel = 'Optional Intermediate renewal';
  }
  if (actionable.has(intermediate.state) && intermediate.transactionType === undefined) {
    intermediate.optional = Boolean(earliestFull && !full.graduation?.prerequisite && intermediate.dateISO >= earliestFull.dateISO);
    if (intermediate.optional) {
      intermediate.actionLabel = 'Optional Intermediate pathway';
      intermediate.reason += ' The Full License path is available by this date without first obtaining Intermediate.';
    }
  }
  const next = [...milestones, ...additional].filter(stage => !stage.optional && stage.dateISO && actionable.has(stage.state))
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO) || Number(Boolean(b.transactionType)) - Number(Boolean(a.transactionType)))[0] || null;
  return { permit, intermediate, full, next, earliestFull, additional };
}

module.exports = { buildPresentation };

  };
  definitions['./rule-catalog'] = function (module, exports, require) {
/*
 * Initial Missouri GDL rule catalog.
 *
 * This is a provenance-aware inventory, not yet wired into buildRoadmap().
 * Keep statutory text, published DOR guidance, and project-owner-confirmed
 * administrative interpretations distinct. Items marked clarification-needed
 * must not be silently promoted into a definitive legal rule.
 */
const RULE_CATALOG_VERSION = '1.0.0-rc.1';
const RULES_LAST_REVIEWED = '2026-12-08';

const SOURCES = {
  rsmo9010: 'https://revisor.mo.gov/main/OneSection.aspx?section=9.010',
  rsmo302178: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.178',
  rsmo302525: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.525',
  rsmo302505: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.505',
  rsmo302574: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.574',
  rsmo302302: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.302',
  dorAlcohol: 'https://dor.mo.gov/driver-license/revocation-reinstatement/dwi.html',
  rsmo302177: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.177',
  dorReinstatement: 'https://dor.mo.gov/driver-license/revocation-reinstatement/reinstatement-requirements.html',
  rsmo302130: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.130',
  rsmo302171: 'https://revisor.mo.gov/main/OneSection.aspx?section=302.171',
  dorGdlDetails: 'https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html',
  dorGdlFaq: 'https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html',
  dorTemporaryLicense: 'https://dor.mo.gov/faq/driver-license/new-look.html',
  dorDriverGuide: 'https://dor.mo.gov/forms/Driver%20Guide.pdf',
  csrChapter1024: 'https://s1.sos.mo.gov/CMSImages/AdRules/csr/current/12csr/12c10-24.pdf'
};

const RULES = [
  {id:'GDL-P08-LICENSING-BIRTHDAY',stage:'age',title:'Licensing anniversary for February 29 births',ruleType:'project_owner_confirmation',status:'project_owner_confirmed',effect:'Use February 29 in leap years and March 1 in non-leap years when determining licensing age, thresholds, exemptions and the early graduation window. Preserve the recorded date of birth and independent calendar arithmetic.',sourceIds:['rsmo302130','rsmo302171','rsmo302177','rsmo302178'],note:'P08-01 through P08-05. The linked statutes provide age-threshold context.'},
  {id:'GDL-P07-CONTROLLING-RECORD-DATES',stage:'record',title:'Established alcohol-contact and point-assessed conviction dates',ruleType:'project_owner_confirmation',status:'project_owner_confirmed',effect:'Use effective administrative or refusal dates and conviction dates for qualifying criminal actions. Use the latest qualifying action even from the same incident. Use the DOR-recognized effective administrative date when restricted privilege was granted in lieu of ordinary suspension. Separate nonalcoholic traffic for Intermediate from all applicable point-assessed traffic for Full. Exclude only confirmed inapplicable or removed actions. Reinstatement remains separate.',sourceIds:['rsmo302178','rsmo302525','rsmo302505','rsmo302574','rsmo302302','dorAlcohol'],note:'P07-01 through P07-13. Section 302.178 expressly distinguishes nonalcoholic traffic for Intermediate.'},
  {id:'GDL-P06-EARLY-GRADUATION',stage:'full_under_21',title:'Early Full License graduation and required transaction sequence',ruleType:'project_owner_confirmation',status:'project_owner_confirmed',effect:'During the 30 calendar days before age 18, an issued valid Intermediate, including a temporary license, can support graduation without a holding minimum. Confirmed issuance and return may precede graduation on the same day. An ordinarily renewable Intermediate expired through the authorized working-day-adjusted renewal deadline can support direct graduation.',sourceIds:['rsmo302178','dorGdlFaq','dorTemporaryLicense'],note:'P06-01 through P06-11. P06-07 is moot in the confirmed direct-graduation case. The adjusted deadline and driving validity are independent.'},
  {id:'GDL-INTERMEDIATE-VALIDITY-EXTENSION',stage:'intermediate',title:'Intermediate weekend or holiday expiration',ruleType:'statute',status:'documented',effect:'When printed expiration falls on a weekend or legal holiday, validity extends through the fifth following business day.',sourceIds:['rsmo302178','rsmo9010']},
  {id:'GDL-PERMIT-TESTING',stage:'permit',title:'Permit examination and application',ruleType:'published_dor_guidance',status:'documented',effect:'Confirm required vision, road-sign and written tests and application requirements.',sourceIds:['dorGdlDetails','rsmo302130']},
  {id:'GDL-FULL-AGE21-EXCEPTION',stage:'full',title:'Six-year license traffic restriction exception',ruleType:'statute',status:'documented',effect:'The traffic restriction exception requires otherwise qualifying for a six-year license and full driving privileges.',sourceIds:['rsmo302177','rsmo302178']},
  {id:'GDL-184-DAY-RETEST',stage:'reinstatement',title:'Retesting after credential expiration',ruleType:'regulation',status:'documented',effect:'The inclusive 184-day examination deadline rolls forward to the next working day when necessary.',sourceIds:['csrChapter1024','rsmo9010']},
  {id:'GDL-ORDINARY-RENEWAL-WINDOW',stage:'renewal',title:'Ordinary driver license renewal window',ruleType:'regulation',status:'documented',effect:'The standard early renewal window opens 184 days before the printed expiration date.',sourceIds:['csrChapter1024']},
  {id:'GDL-EXAM-RESULT-VALIDITY',stage:'reinstatement',title:'Examination results at issuance',ruleType:'regulation',status:'documented',effect:'Evaluate each applicable result at issuance under the one-year rule and any independent earlier retest requirement.',sourceIds:['csrChapter1024']},
  {id:'GDL-REAPPLICATION-AFTER-ACTUAL-REINSTATEMENT',stage:'reinstatement',title:'Reinstatement leaves applicable reapplication outstanding',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'After actual nonchemical reinstatement, applicable issuance obligations remain until the new credential is obtained or DOR confirms resolution. Passing examinations alone does not validate a credential.',sourceIds:[]},
  {id:'GDL-RETURN-AFTER-REINSTATEMENT',stage:'return',title:'Credential return after reinstatement',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'After suspension or chemical refusal, an otherwise returnable license may be returned without GDL issuance lookbacks. An ID obtained during that loss does not independently require retesting and must be surrendered before return.',sourceIds:[]},
  {id:'GDL-NO-RENEWAL-DURING-ACTIVE-LOSS',stage:'renewal',title:'No projected ordinary renewal during active loss',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'The preview does not project ordinary renewal during active suspension or chemical refusal revocation.',sourceIds:[],note:'Older DOR driver guides described renewal processing in these circumstances. This is a confirmed project interpretation, not an express statutory prohibition.'},
  {id:'GDL-ORDINARY-RENEWAL-LOOKBACK-EXEMPTION',stage:'renewal',title:'GDL record lookbacks do not apply to ordinary renewal',ruleType:'dor_confirmed_project_owner',status:'project_owner_confirmed',effect:'Confirmed ordinary Intermediate renewal, including within the extended renewal period, and ordinary Under-21 Full renewal are exempt from GDL issuance lookbacks. Independent privileges and reapplication or retest obligations still apply.',sourceIds:[]},

  {
    id: 'GDL-PERMIT-MIN-AGE', stage: 'permit', title: 'Minimum age for instruction permit',
    ruleType: 'published_dor_guidance', status: 'documented',
    effect: 'First-time GDL applicants may begin the instruction-permit stage at age 15.',
    sourceIds: ['dorGdlDetails']
  },
  {
    id: 'GDL-PERMIT-HOLD-182', stage: 'intermediate', title: 'Instruction permit holding period',
    ruleType: 'published_dor_guidance', status: 'documented',
    effect: 'The instruction permit must be held for at least 182 days; DOR describes the count as beginning the day after issuance.',
    sourceIds: ['dorGdlDetails']
  },
  {
    id: 'GDL-PERMIT-HISTORY-CARRIES', stage: 'intermediate', title: 'Previously completed permit period carries forward',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'When the applicant previously graduated from the permit stage, the 182-day permit holding period is not restarted merely because a later credential was revoked or a Nondriver ID was issued.',
    sourceIds: [],
    note: 'Administrative interpretation reported by the project owner after confirmation with Missouri DOR; retain provenance and do not present as quoted statutory language.'
  },
  {
    id: 'GDL-INTERMEDIATE-AGE-16', stage: 'intermediate', title: 'Standard intermediate-license age',
    ruleType: 'statute_and_dor_guidance', status: 'documented',
    effect: 'The standard statutory Intermediate License pathway is for qualified persons ages 16 through 18, subject to the listed requirements.',
    sourceIds: ['rsmo302178', 'dorGdlDetails']
  },
  {
    id: 'GDL-INTERMEDIATE-AGE-18-20', stage: 'intermediate', title: 'DOR-confirmed Intermediate pathway for ages 18–20',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'DOR has confirmed to the project owner that an otherwise eligible 18–20-year-old may be issued an Intermediate License, including an applicant who did not previously hold one, subject to the applicable timing and other requirements.',
    sourceIds: ['rsmo302178'],
    note: 'Not the literal age range in §302.178(1). Preserve as a separately labeled administrative interpretation.'
  },
  {
    id: 'GDL-P03-ADULT-INTERMEDIATE', stage: 'intermediate', title: 'Permit-stage exemptions for Intermediate issuance at ages 18–20',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'First-time and reapplying applicants ages 18–20 at issuance need no prior permit issuance, 182-day holding period, or 40/10 supervised driving hours. Issuance lookbacks and independent examination, reinstatement and licensing requirements still apply.',
    sourceIds: ['rsmo302130', 'rsmo302171', 'rsmo302177', 'rsmo302178', 'dorGdlDetails'],
    note: 'Operational interpretation confirmed by the project owner. Linked public sources provide context.'
  },
  {
    id: 'GDL-P04-PERMIT-CONTINUITY', stage: 'intermediate', title: 'Original permit issue and preserved holding credit',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'Renewal, duplicate and replacement issuance preserve original qualifying credit. Completed credit survives expiration. Expiration followed by reissuance retains original calendar counting. Use a qualifying out-of-state start accepted by Missouri DOR.',
    sourceIds: ['rsmo302130', 'rsmo302178', 'dorGdlDetails'],
    note: 'P04-01, P04-02, P04-03 and P04-09. P04-11 requires subsequent qualifying reissuance when day 182 falls during ordinary expiration.'
  },
  {
    id: 'GDL-P04-PRIVILEGE-LOSS-CREDIT', stage: 'intermediate', title: 'Cumulative qualifying days after suspension or revocation',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'Preserve qualifying days already earned. Exclude the union of applicable suspension and revocation days. Ordinary expiration adds no separate deduction on confirmed reissuance pathways.',
    sourceIds: ['rsmo302178', 'dorReinstatement'],
    note: 'P04-04 and P04-05. P04-R1 counts actual restoration day for an existing qualifying permit. P04-R2 resumes on the day after mandatory new permit issuance. Linked references provide public context.'
  },
  {
    id: 'GDL-P04-TRAINING-CARRYFORWARD', stage: 'intermediate', title: 'Qualifying supervised training carries forward',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'Lawful, certifiable training carries forward across renewal, expiration, loss and reissuance. Include accepted out-of-state hours. Nighttime hours count within the 40 total; evaluate the two thresholds separately.',
    sourceIds: ['rsmo302178', 'dorGdlDetails'], note: 'P04-06 and P04-10.'
  },
  {
    id: 'GDL-P04-DIRECT-INTERMEDIATE', stage: 'intermediate', title: 'Direct Intermediate graduation with an expired permit',
    ruleType: 'project_owner_confirmation', status: 'project_owner_confirmed',
    effect: 'With established holding and training credit, proceed directly after applicable examinations, including mandatory retesting after the adjusted 184-day deadline. Permit expiry does not establish driving authority.',
    sourceIds: ['rsmo302178', 'csrChapter1024'], note: 'P04-07 and P04-08. Public sources provide context.'
  },
  {
    id: 'GDL-INTERMEDIATE-TRAINING-40-10', stage: 'intermediate', title: 'Supervised driving hours',
    ruleType: 'statute_and_dor_guidance', status: 'documented',
    effect: 'At least 40 hours of supervised driving, including at least 10 hours at night, must be certified for the standard GDL progression.',
    sourceIds: ['rsmo302178', 'dorGdlDetails']
  },
  {
    id: 'GDL-INTERMEDIATE-ALCOHOL-12', stage: 'intermediate', title: 'Alcohol-related enforcement-contact lookback',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(1)(5) requires no alcohol-related enforcement contacts, as defined in §302.525, during the preceding 12 months for the standard Intermediate License pathway.',
    sourceIds: ['rsmo302178'],
    note: 'Project-owner calculation convention (December 8, 2026): eligibility begins on the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-INTERMEDIATE-TRAFFIC-6', stage: 'intermediate', title: 'Point-assessed traffic conviction lookback',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(1)(6) requires no nonalcohol traffic convictions for which points are assessed during the preceding six months. The app must not decide whether a particular conviction is point-assessable.',
    sourceIds: ['rsmo302178'],
    note: 'Project-owner calculation convention (December 8, 2026): eligibility begins on the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-FULL-18-WINDOW', stage: 'full_under_21', title: 'Age-18 full-license application window',
    ruleType: 'statute', status: 'documented',
    effect: 'Under §302.178(6)(1), a qualifying Intermediate Licensee may apply upon reaching age 18 or within the 30 days immediately preceding the 18th birthday, subject to the stated preceding-12-month clean-history condition.',
    sourceIds: ['rsmo302178']
  },
  {
    id: 'GDL-FULL-TRAFFIC-12', stage: 'full', title: 'Full-license traffic conviction restriction',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(6)(3) prohibits issuance until the applicant has had no point-assessed traffic convictions for 12 months before application, or until eligible to apply for a six-year license under §302.177, provided the applicant is otherwise eligible for full driving privileges.',
    sourceIds: ['rsmo302178'],
    note: 'Project-owner calculation convention (December 8, 2026): eligibility begins on the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-FULL-ALCOHOL-UNDER21', stage: 'full_under_21', title: 'Under-21 alcohol-related lookback',
    ruleType: 'published_dor_guidance', status: 'documented_dor_guidance',
    effect: 'DOR guidance says an under-21 applicant graduating to a Full License may not have an alcohol-related offense within the preceding 12 months; DOR FAQ describes the restriction for an under-21 Intermediate holder as lasting until the event is 12 months old or age 21, whichever comes first.',
    sourceIds: ['dorGdlDetails', 'dorGdlFaq'],
    note: 'Keep separate from the statutory definition of alcohol-related enforcement contact in §302.525; do not assume all contact/offense categories are interchangeable. Project-owner calculation convention (December 8, 2026): eligibility starts the day after the calendar-month anniversary, unless the age-21 exemption applies.'
  },
  {
    id: 'GDL-FULL-VALID-INTERMEDIATE', stage: 'full_under_21', title: 'Valid Intermediate License for under-21 full-license graduation',
    ruleType: 'published_dor_guidance', status: 'documented_dor_guidance',
    effect: 'DOR published GDL details describe a valid Intermediate License for ordinary GDL graduation; this is not a prerequisite for the confirmed direct adult pathway.',
    sourceIds: ['dorGdlDetails', 'dorDriverGuide']
  },
  {
    id: 'GDL-AGE18-INTERMEDIATE-EXEMPTION', stage: 'full', title: 'Age-18 exemption from intermediate licensing requirements',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(8) exempts a person who has reached age 18 from intermediate licensing requirements if the person meets all other licensing requirements.',
    sourceIds: ['rsmo302178'],
    note: 'Do not treat this as an automatic waiver of an active Full License lookback. See the project-owner-confirmed direct adult pathway.'
  },
  {
    id: 'GDL-DIRECT-ADULT-FULL', stage: 'full', title: 'Direct Full License pathway at age 18–20',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'Confirmed by the project owner on December 8, 2026: an otherwise qualified applicant aged 18–20 with clear Full License lookbacks may obtain a Full License without first obtaining a permit or Intermediate License. Required examinations and ordinary licensing requirements remain.',
    sourceIds: ['rsmo302178','dorGdlDetails']
  },
  {
    id: 'GDL-AGE21-ALL-EXEMPT', stage: 'full', title: 'Age-21 exemption from all GDL requirements',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'Confirmed by the project owner on December 8, 2026: all GDL requirements, including both record lookbacks, cease at age 21. Independent reinstatement, testing and other licensing requirements are not waived.',
    sourceIds: ['rsmo302178','rsmo302177','dorGdlFaq']
  },
  {
    id: 'GDL-FULL-REINSTATEMENT', stage: 'full', title: 'Reinstatement before full-license application',
    ruleType: 'statute', status: 'documented',
    effect: 'Under §302.178(7), a person whose Intermediate License or driving privilege is suspended or revoked must have the license or privilege fully reinstated before applying for a Full License.',
    sourceIds: ['rsmo302178']
  },
  {
    id: 'GDL-REVOKED-RETEST', stage: 'reinstatement', title: 'Examination and new application after qualifying revocation',
    ruleType: 'statute', status: 'documented',
    effect: 'Section 302.178(7) requires a person whose Intermediate License was revoked under Chapter 302 to pass the complete driver examination, apply for a new license, and pay the proper fee after reinstatement.',
    sourceIds: ['rsmo302178']
  },
  {
    id: 'GDL-NONCHEMICAL-RETEST-ALL-RELEVANT', stage: 'reinstatement', title: 'Nonchemical revocation testing after reinstatement',
    ruleType: 'dor_confirmed_project_owner', status: 'project_owner_confirmed',
    effect: 'The project owner reports DOR confirmation that the described nonchemical revocation pathway requires complete knowledge and driving-skills examinations after reinstatement, including where the prior credential was a Full License.',
    sourceIds: ['rsmo302178'],
    note: 'Preserve as a DOR-confirmed administrative interpretation; do not apply chemical-refusal requirements to this category.'
  },
  {
    id: 'GDL-REAPPLICATION-LOOKBACKS', stage: 'reinstatement', title: 'Reevaluate Intermediate eligibility on a new licensing pathway',
    ruleType: 'product_logic_guardrail', status: 'project_owner_confirmed',
    effect: 'Prior Full License history does not bypass applicable Intermediate lookbacks when the applicant must retest, including the reported Nondriver ID replacement and nonchemical revocation cases. Previously completed permit history carries forward; adult exemptions still apply.',
    sourceIds: [], note: 'Project-owner clarification of December 8, 2026; confirm individual examination requirements with DOR. A Nondriver ID alone does not imply privilege loss.'
  },
  {
    id: 'GDL-NONDRIVER-ID-NOT-LOSS', stage: 'credential_history', title: 'Nondriver ID does not itself mean suspended or revoked',
    ruleType: 'product_logic_guardrail', status: 'project_owner_confirmed',
    effect: 'Selecting a Nondriver ID must not imply a suspended or revoked driving privilege. Ask separately about privilege status and prior driver credential history.',
    sourceIds: []
  },
  {
    id: 'GDL-NONDRIVER-ID-PERMIT-COEXIST', stage: 'permit', title: 'Nondriver ID and instruction permit coexistence',
    ruleType: 'regulation', status: 'documented',
    effect: 'A valid noncommercial Instruction Permit may be held with a Nondriver ID; do not state that all credentials are prohibited from coexisting.',
    sourceIds: ['csrChapter1024']
  },
  {
    id: 'GDL-POINT-CLASSIFICATION-UNKNOWN', stage: 'record_classification', title: 'Point assessability must be verified',
    ruleType: 'product_logic_guardrail', status: 'required_guardrail',
    effect: 'The calculator must not classify a traffic conviction as point-assessable. Ask the applicant to verify the record classification with DOR; if the applicant cannot verify the classification, require them to obtain the classification from DOR before presenting a definitive projection.',
    sourceIds: ['rsmo302178']
  }
];

module.exports = { RULE_CATALOG_VERSION, RULES_LAST_REVIEWED, SOURCES, RULES };

  };
  definitions['./gdl-engine-v2'] = function (module, exports, require) {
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

  };
  function localRequire(name) {
    if (cache[name]) return cache[name].exports;
    if (!definitions[name]) throw new Error('Unknown bundled module: ' + name);
    const module = { exports: {} }; cache[name] = module;
    definitions[name](module, module.exports, localRequire); return module.exports;
  }
  root.MissouriGDLEngineV2 = localRequire('./gdl-engine-v2');
})(window);