# Changelog

## UX01 owner-directed layout restoration

- Applied the supplied desktop concept to the live calculator. Added a compact applicant strip, side-by-side questionnaire and summary cards, a compact Quick Entry grid and a three-card milestone row.
- Kept Guided visible while the compact Quick Entry grid is expanded in Standard Mode. Focus Mode and the all-fields control open the full shared workspace.
- Ordered conditional fields after their controlling choices. Added guided Yes and No buttons for the alcohol enforcement-contact follow-up and kept native selects in Quick Entry.
- Shortened Quick Entry labels, placed the optional calculation date after date of birth, and clarified the distinction between restricted permission and full reinstatement.
- Restored the guided and professional entry distinction from MOGDL-Main. Guided questions use choice buttons. Quick Entry uses native selectors and date fields with the same underlying answers.
- Trimmed Focus Mode around Quick Entry, Live Eligibility Summary and the credential milestones. Made unapplied history edits explicit and cancelable with Escape.

## UX01-R2 development

- Added in-place Quick Entry and moved it beside Live Eligibility Summary in Focus Mode. The questionnaire and Quick Entry reuse the same controls and applicant evidence.
- Added current and previous effective dates, automatic carry-forward into Driving History, and repeatable historical periods. The authoritative engine validates chronology and duplicates, keeps projected reinstatement separate, and counts overlapping permit interruptions once.
- Added regression coverage for historical overlap, later qualifying issuance, and an earlier standard revocation followed by chemical refusal. Owner acceptance remains pending.

## UX01 simplified development questionnaire

- Reordered intake to date of birth, recent credential, privilege and history, and the combined driving record. Added age-eligible credential choices and immediate relevant follow-ups.
- Moved routine training and exams into conditional projections and kept advanced order evidence internal. Preserved the full-evidence calculation path.

## RC1 Phase 3A functional design preview

- Added an owner-facing catalog of 22 selectable synthetic scenarios with normalized evidence, expected results and authoritative outcomes.
- Made historical permit interruption entry discoverable without a current loss. Added a holding-credit summary, preserved official resources in Focus Mode and verified complex reports on Letter and A4.

- Added Modern Missouri styling, a compact desktop wizard and summary, grouped Applicant Overview, semantic milestone states and an expandable calendar.
- Added multiple independent examination orders, DOR acceptance dates by component, and structured alcohol actions to the visible intake.
- Kept partial Overview changes separate from committed eligibility, with full restoration on cancellation. Expanded the printable evidence and added a synthetic browser acceptance utility.

## RC1 Phase 2.5 final policy reconciliation

- Require qualifying permit reissuance when day 182 falls during ordinary expiration. Resume interrupted credit on actual restoration day for an existing permit or the day after mandatory new issuance.
- Separate an independent DOR examination order, its disposition and accepted component dates from credential validity and mandatory reapplication. Preserve confirmed ordinary renewal and credential-return exemptions.
- Allow qualified direct early graduation through the adjusted renewal deadline. Keep the five-business-day driving validity extension separate.
- Use the latest qualifying alcohol action across one or more incidents, the DOR-recognized effective restricted-privilege date and the separate nonalcoholic Intermediate traffic gate.
- Added independently calculated scenarios A–K and the [policy-to-test accuracy report](PHASE_2_ACCURACY_REPORT.md).

## RC1 Phase 2.5 P08 continuation

- Resolved P08. Use February 29 in leap years and March 1 in non-leap years for licensing age. Align displayed age, credential chronology, eligibility thresholds, questionnaire applicability and early graduation. Preserve ordinary date arithmetic and reported expiry.

## RC1 Phase 2.5 P07 continuation

- Implemented ten confirmed P07 decisions for applicable record events and controlling dates. Withhold unsupported issuance dates while preserving independent permit, renewal, return and age-21 outcomes. Added optional Intermediate classification evidence and updated the shared record guidance.

## RC1 Phase 2 development preview

- Implemented the confirmed P06 early Full graduation paths, an explicit ordered prerequisite sequence, and review at the unresolved adjusted-deadline boundary. Kept independent renewal, disposition, and age-based options available.

## Phase 2.5 continuation

- Implemented P04-04 and P04-05. Preserve qualifying days earned before suspension or revocation, exclude overlapping days once, and keep material restoration or reissuance timing in review. Reuse the existing reinstatement dates in the shared permit-credit intake.
- Implemented eight confirmed P04 decisions for holding credit across permit reissuance and expiration, lawfully completed training, DOR-accepted out-of-state credit and direct Intermediate graduation. Kept incomplete credit during privilege loss and direct graduation after completion within an expiration gap without reissuance in review.
- Implemented owner-confirmed P03. Intermediate issuance at ages 18–20 bypasses mandatory permit issuance, the 182-day hold and both supervised-hour thresholds while preserving applicable record and independent licensing gates. Compared traditional eligibility, adult issuance and Full eligibility separately. Added exempt and optional pathway labels and expanded age, reapplication, and presentation regressions.
- Refined which return, renewal and retest questions apply to each transaction date. Kept confirmed historical reinstatement separate from edits to current driving privilege.
- Added keyboard cancellation, field-level Overview guidance and evidence reconfirmation after controlling edits. Aligned milestone metadata and action explanations with the selected transaction.
- Exposed confirmed earlier exam retest dates, intended issuance dates, and DOR confirmation of historical reapplication satisfaction in the existing evidence controls.

## RC1 Phase 2.5 development preview

- Published the confirmed functional integration through the existing GitHub Pages workflow. Added the development notice and print labeling. The site's build commit is embedded and the HTTPS response is verified against the tested artifact.
- Kept the earlier public RC1 source at `rc1-preview-before-phase25`. Production release and Phase 3 redesign remain on hold.

## Phase 2 development branch

- Phase 2.5 integrates the inline privilege question, confirmed transaction evidence, and one results presentation for milestones, next action, timeline, calendar and print. The overall RC1 design remains in place.

- Implemented P05-08 scoped required answers and reconfirmation in the questionnaire and Overview. Added transaction-scoped independent examination order records for P05-06, with detailed policy outcomes still in review.

- Implemented the confirmed parts of P05. Post-reinstatement reapplication uses separate credential issuance and examination results, with per-component timing. P05-06 and P05-08 remain in review.

- Implemented P02 credential return, post-reinstatement renewal, and reapplication candidates. Normalized privilege answers and derived independent applicant statuses. The full questionnaire and transaction presentation remain scheduled for Phase 3.

- Implemented P01 as a separate ordinary renewal candidate for confirmed Intermediate and Under-21 Full License renewals. Shared calendar rules preserve the early window and extended deadline. Unresolved return and examination cases retain review states.

- Added a normalized applicant facts contract that separates privilege, document validity, permit history, and reported retest obligations. Four new checks cover independent evidence, unknown and invalid answers, and Node/browser consistency. The RC1 projection continues to use its existing rules.

## RC1

- Imported the locally verified Phase 1 baseline as `rc1-baseline`, with a synthetic public reapplication fixture and the exact applicant scenario retained locally.
- Added the RC1 development-preview notice, reproducible Pages build, and GitHub Actions verification for the HTTPS preview. The workflow publishes only the standalone calculator entry point after regression, build and browser checks.
- No eligibility rules changed for the GitHub integration. See [PLANS.md](PLANS.md) for calculations, test results and policy questions.
