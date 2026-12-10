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
function ageAt(dob, date) {
  let age = date.getFullYear() - dob.getFullYear();
  if (date.getMonth() < dob.getMonth() || (date.getMonth() === dob.getMonth() && date.getDate() < dob.getDate())) age--;
  return age;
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

function buildRoadmap(input) {
  const {dob, asof, credential, status, restoreDate, chemicalRefusal,
    credentialExpiry, priorCredentialType, priorLicenseExpiry, permitDate,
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
  const age15 = addYears(dob, 15), age16 = addYears(dob, 16), age18 = addYears(dob, 18), age21 = addYears(dob, 21);
  const full18Window = addDays(age18, -30);
  const intTraffic = trafficDate ? lookbackEligibilityDate(trafficDate, 6) : null;
  const intAlcohol = alcoholDate ? lookbackEligibilityDate(alcoholDate, 12) : null;
  const fullTraffic = trafficDate ? lookbackEligibilityDate(trafficDate, 12) : null;
  const fullAlcohol = alcoholDate ? lookbackEligibilityDate(alcoholDate, 12) : null;
  // All GDL requirements cease at age 21. Age 18 permits direct Full License
  // issuance only when the applicable Full License lookbacks are satisfied.
  // Reinstatement and ordinary examination/application requirements remain.
  const fullLookbackEnd = maxDate(fullTraffic, fullAlcohol);
  const directAdultPath = base >= age21 || (base >= age18 && (!fullLookbackEnd || fullLookbackEnd <= base));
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
  const reportedRetest = input.outstandingRetest === "Yes" && !input.hasIndependentExamOrder &&
    input.independentExaminationOrder !== "Yes";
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

  const priorIntermediate = credential === "Intermediate License" ||
    (credential === "Nondriver ID" && priorCredentialType === "Intermediate License") ||
    (credential === "Full License") ||
    (credential === "Nondriver ID" && priorCredentialType === "Full License");
  const priorFull = credential === "Full License" ||
    (credential === "Nondriver ID" && priorCredentialType === "Full License");
  const priorPermitDate = credential === "Instruction Permit" ? permitDate :
    (credential === "Nondriver ID" && priorCredentialType === "Instruction Permit" ? input.priorCredentialIssue : null);
  // Preserve the RC1 compatibility contract for legacy callers. Phase 2
  // callers need actual permit evidence when only a prior Full is known.
  const needsPermitEvidence = Object.hasOwn(input, "activeLoss") && priorFull;
  const permitStageCompleted = input.permitCompletion === "Yes" ||
    (input.permitCompletion !== "No" && priorIntermediate && !needsPermitEvidence);
  const hoursKnownComplete = hours40 === "Yes" && night10 === "Yes";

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
    }
  }

  // Stage 2 — Intermediate License. The 18–20 pathway is a DOR-confirmed
  // administrative interpretation supplied by the project owner, not the literal
  // age range printed in §302.178(1). The stage still applies its other gates.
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
    intermediate = needsPermitEvidence
      ? stage("Intermediate License", null, "not-applicable", "A Full License was previously issued. The record does not establish a prior Intermediate milestone.")
      : stage("Intermediate License", null, "completed", "The applicant reports a Full License history; the Intermediate stage was previously completed.");
  } else if (directAdultPath) {
    intermediate = stage("Intermediate License", null, "not-applicable", exemptionReason + " An Intermediate License is not required for this pathway.");
  } else if (needsPermitEvidence && !permitStageCompleted) {
    intermediate = blockedStage("Intermediate License", "Confirm applicable Intermediate permit history with Missouri DOR before projecting this pathway.");
  } else {
    let permitHoldingGate = base;
    const intermediateRequirements = [
      "Minimum age 16.",
      "At least 182 days holding an Instruction Permit (beginning the day after issuance), unless the permit stage was previously completed.",
      "40 hours of supervised driving, including at least 10 hours at night; qualified-person/grandparent verification.",
      "No applicable alcohol-related enforcement contacts in the preceding 12 months.",
      "No applicable nonalcohol traffic convictions for which points are assessed in the preceding six months. The calculator does not decide whether a conviction is point-assessable."
    ];
    if (!permitStageCompleted) {
      if (priorPermitDate) permitHoldingGate = maxDate(base, addDays(priorPermitDate, 182));
      else if (credential === "Instruction Permit" && permitDate) permitHoldingGate = maxDate(base, addDays(permitDate, 182));
      else permitHoldingGate = maxDate(base, addDays(permitDateEligibleFallback(), 182));
    }
    function permitDateEligibleFallback(){ return maxDate(base, age15); }
    let intermediateGate = maxDate(base, age16, permitHoldingGate, intTraffic || base, intAlcohol || base);
    const ageAtIntermediateGate = ageAt(dob, intermediateGate);
    // The 18–20 route is available by DOR confirmation; at 21+, this stage is not used.
    const hoursMissing = !permitStageCompleted && !hoursKnownComplete;
    let intermediateReason = "Earliest date after age, permit-history, traffic and alcohol timing gates. The 18–20 applicant pathway is included based on the user's confirmation with Missouri DOR; it is an administrative interpretation, not express age wording in §302.178(1).";
    if (priorFull && retestingRequired) intermediateReason += " Although the applicant previously held a Full License, a new licensing pathway requires the Intermediate License lookbacks to be satisfied again. Previously completed permit history carries forward.";
    if (hoursMissing) intermediateReason += " The projected date assumes the required 40 supervised hours, including 10 nighttime hours, will be completed by then; those hours have not been confirmed in the answers.";
    if (ageAtIntermediateGate >= 21) {
      intermediate = stage("Intermediate License", null, "not-applicable", "The applicant reaches age 21 before this Intermediate License milestone; all GDL requirements cease at age 21. Evaluate the Full License pathway instead.");
    } else {
      intermediate = futureOrNow("Intermediate License", intermediateGate, intermediateReason, intermediateRequirements);
      if (hoursMissing && intermediate.state !== "current") intermediate.state = "conditional";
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
    const fullRequirements = ["Meet all standard licensing, identity, vision and examination requirements.", "Any required reinstatement must be fully completed before issuance."];
    let fullGate;
    if (ageAtBase < 18) {
      // Early graduation requires a valid Intermediate on the application day.
      fullGate = intermediate.state === "current" && (!validThrough || full18Window <= validThrough)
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
    else if (fullGate >= age18 && !priorIntermediate) fullRequirementsLocal.push("At age 18–20, when all other licensing requirements including applicable Full License lookbacks are met, no prior Instruction Permit or Intermediate License is required. Complete applicable driver examinations before issuance.");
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

  // Preserve an earlier Intermediate alternative, including the reapplication fixture.
  // If Full is reachable by the same date, explain that the later stage is optional.
  if (intermediate.date && full.date && ['eligible', 'future', 'conditional'].includes(intermediate.state) &&
      ['eligible', 'future'].includes(full.state) && intermediate.date >= full.date && full.date >= age18) {
    intermediate.reason += " The projected Full License path is available by this date without first obtaining Intermediate.";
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
  const candidates = stages.filter(s => s.date && ["eligible", "future", "conditional"].includes(s.state));
  const tieOrder = (ageAtBase >= 18 && credential !== "Nondriver ID") || priorFull
    ? ["Full License", "Intermediate License", "Instruction Permit"]
    : ["Instruction Permit", "Intermediate License", "Full License"];
  const next = candidates.sort((a,b) => a.date - b.date || tieOrder.indexOf(a.name)-tieOrder.indexOf(b.name))[0] || null;
  return {permit, intermediate, full, next, base, projectedRestore, noReinstatementDate,
    retestingRequired, reapplicationRequired, retestNotes, ageAtBase, trafficDate, alcoholDate, intTraffic, intAlcohol,
    fullTraffic, fullAlcohol, directAdultPath, nonChemicalRevocation, chemicalRevocation, expiredBeyond184, nondriverLicenseReapplication, validThrough, permitStageCompleted, revocation};
}

module.exports = { buildRoadmap, lookbackEligibilityDate, addDays, addMonths, addYears, maxDate, ageAt, calendarDaysBetween, retestDeadline, effectiveCredentialExpiry, revocationIssuance };
