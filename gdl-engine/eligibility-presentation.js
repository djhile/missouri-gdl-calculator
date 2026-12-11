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
