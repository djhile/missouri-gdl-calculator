# Repository instructions — Missouri GDL Calculator

## Goal and baseline
Develop the full, independent Missouri GDL Calculator with accuracy first. The RC7.2 full HTML is the sole active application. The separate Lite edition is retired from scope. The initial import preserves the audited full HTML and all four authoritative CommonJS engine modules byte-for-byte. Do not start a new app or replace the engine wholesale. Public deployment and Version 1.0 are on hold until corrective phases and acceptance gates are satisfied.

## Read before changing rules
- `Missouri_GDL_RC72_Accuracy_and_UX_Audit.md`: current findings, priorities, policy questions, expected outcomes and corrective plan; supersedes the older release schedule.
- `Missouri_GDL_Project_Audit_and_Development_Blueprint.md`: historical requirements and decisions; reconcile superseded statements with the latest audit and owner confirmations.
- `Missouri_GDL_Release_Notes_and_Deployment.md`, `Missouri_GDL_Production_Acceptance_Checklist.md` and `gdl-engine/README.md`: implementation and acceptance history.
- `gdl-engine/rule-catalog.js`: provenance; distinguish statutes, regulations, published DOR guidance and owner-confirmed administrative interpretations.
- `evidence/`: immutable RC7.2 audit output; known flags are not all confirmed legal defects.
- `PLANS.md`: active milestone and handoff requirements.

## Non-negotiable project rules
- Preserve the seven exact reapplication checks in the ignored local fixture, including the equivalent nonchemical revocation. Use public synthetic fixtures to verify the same permit, Intermediate and age-21 Full requirements. Preserve explicitly established permit completion.
- Add one day after the full six- or twelve-calendar-month lookback; do not add a day to birthdays, reinstatement, or existing permit-hold rule indiscriminately. Age 21 exempts all GDL requirements, not independent licensing/reinstatement requirements. Eligible 18–20 applicants may use direct Full License without permit/Intermediate when applicable lookbacks are satisfied; Intermediate alternative may remain available earlier. Completed 182-day history carries forward when established. Preserve 40 hours/10 night requirements where applicable.
- Distinguish current privilege, credential validity, historical completion, renewal, return after reinstatement, and new issuance/retesting. Nonchemical revocation requires retesting; do not automatically treat chemical refusal as requiring a retest. Resolve open policy questions before encoding a definitive result; flag uncertainty or require relevant verified facts. Never invent DOR confirmation.
- Required applicable controlling facts cannot be blank or silently defaulted. Unanswered != No. Keep three privilege statuses only; Nondriver ID is a credential, not a privilege status. No duplicate point-verification question. Preserve user's traffic and alcohol Yes/No wording, immediate date fields and DOR confirmation help; don't classify convictions for applicants.
- Preserve full calculator features: responsive cards, Applicant Overview, dashboard, timeline/calendar, light/dark and Focus switches in persistent nav, static Start Over and Print buttons, relevant DOR guidance and independent-site disclaimer. Do not add new visual features during Phase 1 unless necessary to correct accuracy/validation.
- Applicant data stays local. Do not add analytics, backend, external requests, new runtime dependencies, or deploy without explicit approval. Do not assert official DOR endorsement, WCAG conformance, or legal certainty.

## Engineering workflow
1. Use Git with a clean baseline commit and a separate branch per corrective milestone. Do not discard unrelated changes. Keep prior evidence as historical, not live verification.
2. Write independently reasoned expected-result fixtures before fixes. Preserve golden tests, but if a fixture was invalid or contradicted verified policy, document the justification and add a regression; never weaken assertions just to pass.
3. Maintain clean, well-structured, commented source. The authoritative engine is `gdl-engine/{gdl-engine,input-validation,applicant-facts,rule-catalog,gdl-engine-v2}.js`. Regenerate the browser bundle and embedded HTML with `npm run build`; do not independently patch generated code. If architecture changes, update the build and parity tests together. Keep generated deployment artifacts in sync. Preserve one authoritative rule path.
4. Run `npm test` and relevant audit/visible browser tests. Test statuses, dates, next actions, controlling requirements, missing inputs, UI/print consistency and source/bundle parity. Check dates in America/Chicago and additional time zones; use explicit calculation dates for repeatable fixtures. A passing generated matrix is not proof of legal accuracy.
5. Update `PLANS.md` and the change log after each step, with finding IDs, rationale, files changed, test commands/results, known blockers and the next step. Stop for input only when an unresolved material policy or authorization prevents safe progress; continue independent fixes otherwise.
6. Keep production release gated on independent policy review, comprehensive accessibility, real-device/browser acceptance, authorized staging security verification and deployment authorization. Report anything not tested honestly.

## Public development preview

- The owner authorized the public RC1 development preview via GitHub Pages. Keep the RC1 notice, official-source links and local-processing behavior. Production release requires separate authorization.
- Create a feature branch for significant milestones. Keep commits descriptive and scoped. Check the full regression suite, reproducible build and applicable visible browser flows before merging into main. Never force-push. The `rc1-baseline` tag anchors the reviewed import. Revert published changes with a new commit if rollback is needed.
- Review the staged files and history before pushing. Keep actual applicant records, source archives, unreviewed audit captures, secrets, local paths and browser artifacts out of Git, Actions artifacts and issues. Use synthetic public fixtures to preserve eligibility gates and maintain exact applicant regressions locally. Adding a software license requires owner approval.
- Preserve rules with source provenance and document any new policy interpretation. Report the objective, files changed, calculation effects, actual tests, Git and deployment status, open decisions and next step after each milestone.

## Phase 2.5

- Functional integration is authorized on the Phase 2 draft branch. Keep the RC1 layout and static actions. Use the [question applicability matrix](QUESTION_APPLICABILITY.md), shared validation and the authoritative transaction presentation. Keep historical loss facts independent from changes to the current-loss answer.
- Verify the questionnaire and Overview with visible browser controls, including successful and review states. Keep Phase 3 visual redesign and production release gated separately.
- The owner authorized publication of the reviewed Phase 2.5 checkpoint through the existing Pages workflow on December 10, 2026. The preview must identify itself in Focus Mode and print. Continue subsequent development on a separate branch and keep the rollback reference `rc1-preview-before-phase25`.

## Phase 3A development boundary

The owner separately authorized UX01 R01–R07 on the development branch. Use the [UX01 projection contract](UX01_ACCEPTANCE.md#authoritative-contract) for simplified intake. Retain full-evidence behavior and the protected Phase 2.5 publication.

The owner approved D01–D10 for the functional design preview on `phase-3-design`. Preserve the Phase 2.5 engine at `rc1-phase2-5-final` and use the checked-in synthetic utilities for owner testing. Keep application data local and keep browser captures out of Git and Actions artifacts. Publication, production release and detailed component refinement require separate authorization. [Phase 3A implementation and acceptance guide](PHASE_3A_FUNCTIONAL_PREVIEW.md)

## Confirmed Phase 2 policies

- Apply all five P08 owner confirmations. For a February 29 birth, use February 29 in leap years and March 1 otherwise for licensing age and the 30-day early graduation window. Preserve the actual DOB and independent examination, lookback, holding and expiration arithmetic.

- Apply the ten confirmed P07 decisions using established controlling dates. Keep alcohol, overall traffic, separately established nonalcoholic traffic and reinstatement independent. Use the latest applicable action even for the same incident, apply only nonalcoholic traffic to the Intermediate six-month gate, and use the DOR-recognized effective administrative date for qualifying restricted privilege.

- Apply the nine confirmed P06 decisions and record P06-07 as moot for directly graduating with a recently expired Intermediate. Preserve actual issuance and required same-day order, separate driving validity from graduation, and include the adjusted renewal deadline in direct early graduation.

- Apply the [P01 and P02 decision register](ELIGIBILITY_DECISIONS.md). Separate privilege, validity, and transaction eligibility. Ordinary renewal and confirmed credential return after suspension or chemical refusal bypass issuance lookbacks. No ordinary renewal is projected during an active loss. Preserve deadline extensions, independent retesting, the separate Intermediate validity extension, and voluntary ID reapplication.
- Apply the project-owner-confirmed P03 decision to Intermediate issuance and reapplication at ages 18–20. Exempt prior permit issuance, the 182-day hold, and both supervised driving thresholds as of the candidate issuance date. Preserve applicable lookbacks and independent reinstatement, examination and licensing obligations. Compare with the traditional under-18 path and direct Full eligibility. Keep exemption separate from historical credit and preserve P04 review for uncertain traditional continuity.
- Apply all ten original P04 decisions as project-owner confirmations. Count from the day after qualifying original issuance. Preserve accumulated days and exclude overlapping suspension and revocation days once. Keep permit validity, holding, training and examinations independent. Count actual restoration day for the existing permit and the following day for mandatory new issuance. Require ordinary reissuance when the holding threshold falls during expiration.
- Keep older DOR processing guidance distinct from the project-owner interpretation. Evaluate new issuance separately, preserve actual versus projected reinstatement, and leave outstanding post-restoration obligations in review where evidence is incomplete.
- For Phase 2 inputs, prior Full possession alone does not establish permit completion. Retain confirmed history for the golden reapplication fixture and the concurrent permit and ID exception.
- Apply the six confirmed P05 decisions in the decision register. Actual nonchemical reinstatement does not clear reapplication. Separate prior credential invalidation, stage-specific credential issuance and examination timing. A newly issued valid permit can be Valid while higher obligations remain. Preserve renewal and return exemptions for confirmed independent orders after DOR accepts the required results. Keep uncertain credential validity and incomplete order facts in scoped review.
- For P05-08, require definitive applicable answers and use the shared validator to withhold affected calculations while preserving independent results. Evaluate applicable order deadlines, accepted components and effective DOR disposition independently. Preserve independent order reasons and exam evidence without inferring invalidation or a GDL reset.
