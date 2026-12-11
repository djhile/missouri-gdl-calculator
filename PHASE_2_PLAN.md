# Phase 2 transaction-aware eligibility

The final RC1 Phase 2.5 development preview is published and technically verified. Owner acceptance is tracked in issue #2. The `phase-3-design` branch starts at the verified deployment baseline. Major design work and production release require separate authorization. [Publication verification](PHASE_2_ACCURACY_REPORT.md#final-publication-verification) · [Owner acceptance checklist](OWNER_ACCEPTANCE_PHASE_2_5.md)

## Phase 2.5 functional integration

The owner authorized functional integration in the existing RC1 interface while the Phase 3 visual redesign remains on hold. The [question applicability matrix](QUESTION_APPLICABILITY.md) records which facts are derived, requested, or sent for DOR confirmation. Current loss now starts with Yes/No and exposes its follow-ups inline. Reported historical reinstatement is independent of current loss.

The engine publishes one presentation for the cards, requirements, next action, timeline, calendar and print. It overlays confirmed return or renewal, preserves the separate Full path, and withholds conflicting legacy dates for an unresolved same-credential transaction. A currently held credential retains its own date when a separate renewal window opens.

The owner resolved all eight policy areas within the confirmed project scope. The [final decision register](ELIGIBILITY_DECISIONS.md#final-phase-2-decisions) records the ten closing decisions. The [accuracy report](PHASE_2_ACCURACY_REPORT.md) tracks evidence, implementation and acceptance.

P08 is resolved. The licensing engine and questionnaire use February 29 in leap years and March 1 in other years for February 29 births. The shared anniversary controls displayed age, applicability, credential chronology and prospective stages. It also anchors the 30-day early graduation window. [Decision register](ELIGIBILITY_DECISIONS.md#p08-resolved-by-project-owner-confirmation)

P07 is resolved, including the three final record decisions. Use a definitive controlling date for each applicable lookback. A confirmed historical boundary can establish that uncertainty is immaterial to a later independent licensing gate. Keep the age-21 route separate. [Decision register](ELIGIBILITY_DECISIONS.md#p07-substantially-resolved-by-project-owner-confirmation)

P06 is resolved within nine confirmed decisions, with one original question moot. Early Full graduation is a separate candidate. A required same-day Intermediate issuance or return remains a prerequisite even when projected dates tie. Compare the projection against independent age-18 and age-21 paths and include the adjusted renewal deadline. [Decision register](ELIGIBILITY_DECISIONS.md#p06-resolved-within-the-confirmed-scope)

P03 is resolved by project-owner confirmation. Compare the traditional under-18 Intermediate route against a separate adult candidate from the 18th birthday. The adult candidate retains record gates and independent licensing obligations. Confirm P04 continuity where it can improve a traditional date. Verify the age boundary and optional pathways through the questionnaire, Overview, calendar, timeline and print. See the [decision register](ELIGIBILITY_DECISIONS.md) and [regression fixtures](gdl-engine/tests/p03-adult-intermediate.test.js).

P04 is resolved. The project owner confirmed all ten original decisions and the three final boundaries. Preserve qualifying days already earned and exclude the union of suspension and revocation intervals. Ordinary expiration adds no extra exclusion on confirmed reissuance pathways. Count actual restoration of an existing permit from the restoration day. After mandatory new issuance, resume on the next calendar day. A subsequent permit is required where holding reaches day 182 during an ordinary expiration gap. [P04 decision register](ELIGIBILITY_DECISIONS.md#p04-substantially-resolved-by-project-owner-confirmation) · [Privilege-loss fixtures](gdl-engine/tests/p04-privilege-loss.test.js)

[Phase 2 tracker](https://github.com/djhile/missouri-gdl-calculator/issues/2)

## Objective

Preserve the verified RC1 results while separating credential validity, driving privilege, creditable history and examination obligations. Resolve a candidate's transaction before evaluating its policy gates. The public preview remains on the verified main branch while development proceeds on a feature branch.

## Implementation order

1. **Applicant facts.** Extend the existing normalized input contract with independent credential status, dated privilege status, confirmed permit completion, and outstanding examination facts. Represent missing, confirmed and explicit negative responses separately. Keep printed issue and expiration, effective validity, projected restoration and actual restoration as separate dates. Require a fact only if it changes an available pathway. Keep the three existing privilege choices and the existing traffic and alcohol questions.
2. **Validation.** Use one applicability and chronology validator for wizard, Overview and the calculation boundary. A branch that lacks controlling facts should return input errors or a DOR-review result. Preserve currently working chronology checks, dependent-answer invalidation and age exemptions. Keep the exact reapplication fixture local and a synthetic equivalent in CI.
3. **Transaction candidates.** Classify first issuance, ordinary renewal, GDL graduation, return after suspension or chemical revocation, new issuance after nonchemical revocation, direct adult Full issuance, Nondriver ID transition and expiration-related retesting. Chemical and nonchemical classifications describe the reported loss. Credential return or reapplication is a separate decision. Once actual reinstatement is reported, preserve independent document and examination facts.
4. **Rule evaluation.** Reuse the authoritative date and requirement helpers. Evaluate each candidate on its own application date, with source rule IDs and applicability. Apply confirmed issuance lookbacks, age thresholds and established permit credit where appropriate. Keep the 184-day retest deadline separate from effective Intermediate validity. Reassess expiration against the projected transaction date if a credential would remain unrenewed. Refer unresolved transactions to DOR review.
5. **Pathway resolution.** Select earliest supported credential and earliest supported Full License independently. Keep an earlier available Intermediate alternative and label it optional when direct Full issuance is available. Distinguish reported current credentials, conditional prospects, unavailable pathways and mandatory next actions. Show which input or prerequisite controls each result.
6. **Presentation.** Return typed transaction results from the existing entry point. Convert Overview, dashboard, cards, timeline, calendar and print to the same result rather than recalculating dates or statuses in adapters. Preserve layout and controls until Phase 3.

## Policy and acceptance

The [policy decision table](ELIGIBILITY_DECISIONS.md) is the source register for unresolved questions. Keep the current confirmed lookback next-day convention, age-21 exemption, direct adult route, nonchemical retest and established permit completion. Cover first issuance, graduation, expiration thresholds and confirmed reapplication with independent expected results before migrating logic. Add uncertainty fixtures for each unresolved branch, plus edit and reset tests for any new conditional facts. Compare source and bundle payloads and verify printed and visible results through the questionnaire and Overview.

Begin implementation with characterization fixtures and normalized fact boundaries that do not decide renewal, return, or permit-credit policy. Review DOR responses before implementing those transaction rules.

## Applicant facts checkpoint

`buildEligibility` exposes `applicantFacts` for valid inputs. Dates use local calendar semantics and are returned as ISO date strings. Selected credential facts distinguish printed expiration, effective expiration and reported validity. Prior credentials retain their own dates. Privilege facts distinguish a reported restriction, its projected end and a reported actual reinstatement. Permit completion, training answers and outstanding retest reports preserve explicit Yes and No and use null for unanswered evidence.

The new engine-only inputs are `credentialValidity` (`valid`, `invalid`, or `unknown`), `actualReinstatementDate`, `permitCompletion`, and `outstandingRetest`. The RC1 questionnaire does not collect them. The existing calculation and its legacy `calculationFacts` still describe the RC1 projection. When transaction rules are introduced, they must evaluate documented applicability before allowing these facts to affect a licensing result.

## P01 ordinary renewal checkpoint

P01 is resolved by project-owner confirmation. `transactions.ordinaryRenewal` exposes a separate result for Intermediate and Full licenses. The standard renewal window starts 184 days before printed expiration and ends at the inclusive working-day-adjusted deadline. Confirmed ordinary renewal bypasses GDL issuance lookbacks, with privilege, document, and examination facts evaluated separately. The existing Full graduation projection is independent.

Engine callers may supply `ordinaryRenewalConfirmed` (Yes or No) for the selected license. In the date window, a confirmed renewal path and explicit absence of a complete retest are required for an eligible result. P02 and P05 cases retain review states. The draft does not surface the candidate in the RC1 questionnaire or merge it into the legacy next-credential selector.

## P02 credential return and status checkpoint

P02 is resolved by project-owner confirmation. The engine separates `credentialReturn`, `ordinaryRenewal`, and `reapplication`. A return reports ID surrender where applicable. An expired, renewable license has a separate candidate after reinstatement. Both paths remain conditional during active loss. The date check uses the existing 184-day deadline without suspending it during loss. Missing P05 facts return review.

The shared validator accepts `activeLoss` (Yes or No) and, when Yes, `lossStatus`, the expected reinstatement date, and the chemical classification if revoked. The existing questionnaire and Overview adapt their three controls to these inputs. Actual reinstatement has independent `reinstatementFrom` evidence. `nondriverIdDuringLoss`, `concurrentPermitValid`, reported validity including `withheld`, and examination evidence support the independent status result. For a prior Full reapplication under the Phase 2 contract, unconfirmed permit credit is sent for review. The older flat status contract remains available for the RC1 regression harness.

Phase 3 will present the Yes/No flow, evidence fields, and transaction-aware cards, timeline, calendar and print using the shared engine results. The Overview and print already use the derived primary status. Existing milestone projections are still separate from the new transaction candidates. P03–P08 remain open. P05 is the next policy review.

## P05 partial implementation

Six confirmations are implemented. Historical nonchemical reapplication is tracked by credential stage. Document evidence, examination results, and issuance outstanding are independent. A new permit clears its applicable stage and can be Valid while higher requirements remain. A separate nonchemical action persists alongside chemical refusal. The date engine evaluates written and skills evidence independently at the candidate issuance date or the later reported intended date, and honors earlier confirmed retest dates.

The engine-only inputs include `independentNonchemicalRevocation`, `credentialIssuedAfterReinstatement` (for same-day sequence confirmation), `reapplicationSatisfied`, and component dates `writtenExamCompletedDate`, `skillsExamCompletedDate`, `writtenExamRetestOn`, and `skillsExamRetestOn`. An optional `intendedCredential` and `intendedIssuanceDate` select a later exam evaluation date for that credential. Evidence collection remains Phase 3 work.

At this checkpoint, P05-06 and P05-08 remained open. See the subsequent checkpoint for the confirmed scope and validation rules.

## Remaining P05 decisions checkpoint

P05-08 is resolved. The shared validator returns structural errors and transaction-scoped `controllingErrors` separately. The existing dates section and Overview edit the same definitive validity, outstanding complete examination, and reapplication answers. They use applicability from the same engine. Changing credential, privilege, or controlling dates clears relevant answers. Applicants can review unrelated results while affected dates are withheld. Full privilege-question layout work remains Phase 3.

P05-06 scope is confirmed. Engine callers may report multiple `examinationOrders` with a reason, transaction, credential type, and components. An order's recorded results remain separate from credential issuance and confirmed reapplication triggers. Renewal, return, issuance and existing-credential cases retain the reported scope and use review wherever policy is pending. A higher-credential order does not invalidate a confirmed valid permit. The decision register tracks the outstanding transaction-specific rules.
