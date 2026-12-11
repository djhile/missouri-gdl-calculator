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
