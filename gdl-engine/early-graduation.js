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
