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
      name, dateISO && examinations[name]
        ? evaluateComponent(examinations[name], dateISO) : { state: 'not_determined' }
    ]));
    return { ...order, dateISO, results: components };
  });
  return { state: 'review', reason: 'confirm_discretionary_order_scope', orders };
}

module.exports = { evaluateExaminations, evaluateIndependentOrders };
