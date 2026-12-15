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
