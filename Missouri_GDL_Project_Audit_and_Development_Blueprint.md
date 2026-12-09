# Missouri GDL Interactive Web App
## Baseline Source-Code Audit & Development Blueprint

**Audit baseline:** `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html`  
**Audit date:** December 7, 2026 (Central Time)  
**Baseline size:** 161,691 bytes; 1,471 lines (latest inspected copy)  
**Scope:** Static source review and project architecture planning. This is not a live browser QA sign-off or a legal opinion.

---

## 1. Product definition

Build a trustworthy, mobile-first, interactive Missouri Graduated Driver License (GDL) decision-support web app that helps drivers and families:

1. Understand the overall Missouri GDL licensing process.
2. Establish the applicant's current age, credential history, driving-privilege status, and relevant record events.
3. Evaluate eligibility independently for Instruction Permit, Intermediate License, and Full License pathways.
4. Calculate projected eligibility dates and identify the requirement that controls each date.
5. Understand completed requirements, outstanding requirements, assumptions, and next actions.
6. Handle both straightforward first-time-driver scenarios and complicated cases involving traffic convictions, alcohol-related contacts/offenses, suspensions, revocations, denials, reinstatement, prior credentials, and overlapping restrictions.

**Core promise:** “Know where you stand, understand what comes next, and see when you may qualify.”

This is an informational planning tool. It must not represent a projection as a guaranteed issuance date or replace the Missouri DOR driving record or an official DOR determination.

## 2. Baseline inventory

The existing HTML is a substantial working prototype, not a blank starting point. It currently includes:

- Standalone HTML/CSS/JavaScript with no external runtime framework.
- A marketing/intro hero, feature strip, navigation, resource area, and Lite Mode.
- A guided question flow with conditional steps.
- Hidden/original form controls retained as the calculation source of truth.
- An Applicant Overview with editable cloned controls.
- Three ID-style milestone cards and stage-detail accordions.
- A `buildRoadmap()` calculation function that produces independent permit, intermediate, and full-license stage objects.
- Conditional fields for privilege status, credential history, Nondriver ID, reinstatement, chemical refusal, supervised hours, and event dates.
- A custom print-only recap.

### Static checks completed

- One inline JavaScript block and one inline CSS block.
- 93 HTML IDs found; no duplicate IDs in the baseline.
- 18 original applicant input/select controls identified (including the Lite Mode toggle).
- Existing named functions include `buildRoadmap`, `calculateEligibility`, `paintMilestoneCard`, `initializeProgressiveExperience`, `buildSteps`, `renderStep`, `validateStep`, `finish`, `updateOverview`, and `printOnePageRecap`.

These checks establish source structure only. They do not prove browser behavior or legal correctness.

## 3. Findings from the top-to-bottom source review

### P0 — Correctness and trust risks to resolve before feature expansion

1. **Under-21 Full License eligibility and adult exemption.** Project-owner confirmation dated December 8, 2026 resolves the interaction between §302.178(8) and published DOR graduation guidance: an otherwise qualified applicant aged 18–20 with clear Full License lookbacks may proceed directly to Full License without first obtaining an Instruction Permit or Intermediate License. Active under-21 lookbacks still apply; the confirmed 18–20 Intermediate pathway remains available where applicable. All GDL requirements, including both record lookbacks, cease at age 21; independent reinstatement, testing and licensing requirements remain. Keep statutory text, DOR guidance and owner confirmations separately identified.
2. **Requirements are mostly free-text strings.** The stage object has `name`, `date`, `state`, `reason`, and `requirements`, but not structured requirement objects with status, actual value, required value, source, assumptions, or controlling-date metadata. This prevents robust progress bars, live checklists, and explainable date calculations.
3. **Event classification is too coarse for a complex-case product.** The form captures one traffic date and one alcohol date, with yes/no history flags. It does not represent multiple distinct events, event subtype, disposition, conviction/contact distinction, jurisdiction, or uncertain classification. The app must not silently treat every reported alcohol contact as legally identical. Keep user/DOR-confirmed administrative interpretations explicitly labeled and separate from published statutory wording.
4. **Assumptions and unknowns need first-class representation.** Some projected milestones assume hours will be completed or testing will be passed. These assumptions appear in prose but are not consistently represented as separate machine-readable statuses. “Not asked,” “unknown,” “assumed complete,” “verified complete,” “not applicable,” and “blocked” must not collapse into one state.
5. **Privilege and credential status must remain independent.** The current product direction correctly distinguishes a Nondriver ID from suspension/revocation. Preserve that distinction throughout the redesign and regression suite.

### P1 — UX and output gaps

6. **Milestone detail panels are generic compared with the available data.** The engine currently produces text requirements; the interface needs individualized comparisons such as age vs. minimum age, days held vs. 182, driving hours completed vs. required, and lookback end dates/countdowns.
7. **Applicant Overview is still a `<details>` summary disclosure.** It needs the requested full-width heading, live highlight chips, current-situation summary, missing-answer indicators, and robust dependent-edit locking.
8. **The wizard's current sequence is conditionally dynamic.** `buildSteps()` does place applicable event dates before privilege status when Yes is selected, which is correct. This ordering must be preserved and covered by automated tests.
9. **The credential picker uses five compact buttons.** It is already visually compact; test on narrow screens and consider a responsive two-row grid or native select only if usability tests show the current choices are crowded.
10. **The print recap intentionally truncates each stage detail to 240 characters.** This is a confirmed source-level defect relative to the requested complete, untruncated printout. Replace it with a multi-page print report that uses structured requirements, avoids splitting individual cards/checklist items, includes assumptions and source notes, and has no fixed character truncation.
11. **The current print CSS is a narrow one-page layout.** Rebuild for US Letter/A4-friendly flow, margins, page headers/footers where supported, page-break control, readable font sizes, and a print preview-friendly hierarchy.
12. **The requested hero wording and Applicant Overview updates are still pending.** Current hero text includes “Your Missouri GDL roadmap.” and the old intro sentence. The overview currently includes “Back to Questions” and the old hint copy.
13. **The app needs an explicit Simple vs. Detailed experience.** Both modes must use the same rules engine. Simple mode can reduce explanation and optional detail, but must never omit information necessary to determine an eligibility projection.

### P2 — Architecture, accessibility, and product polish

14. The application is a single large HTML file with substantial inline CSS and JavaScript. Keep the single-file deployable output if desired, but develop from separated modules or clearly isolated source sections and build a reproducible single-file artifact.
15. Add accessible labels, semantic buttons, keyboard-operable card interactions, visible focus, screen-reader status announcements, and avoid clickable `<div>` elements where a `<button>` is appropriate.
16. Respect reduced-motion preferences; make mobile layouts and touch targets reliable; test zoom/reflow and contrast.
17. Add app version, ruleset version, “last reviewed” date, and a visible explanation that official DOR records control.
18. Add optional local save/resume and shareable reports only after privacy review. Default to local-only storage and do not transmit applicant information without explicit consent.

## 4. Recommended architecture

Separate the application into five logical layers, even if the deployed artifact remains one HTML file:

### A. Applicant profile / normalized input

A validated object containing date of birth, calculation date, current privilege status, credential history, event history, permit/training facts, reinstatement details, and user-confirmed facts. Preserve original answers; derive display labels separately.

### B. Event and credential history model

Represent multiple events and credentials as arrays, not single scalar dates. Each event should include at least:

- Unique local ID.
- Event category (traffic, alcohol, suspension, revocation, denial, other).
- Event subtype/classification, where known.
- Event date and relevant disposition/conviction date, where applicable.
- State/jurisdiction.
- Classification status: user-reported, DOR-confirmed, unresolved.
- Whether the user knows the event is relevant to the particular GDL rule.
- Supporting notes; never infer point assessability.

Credential history should distinguish issue date, expiration date, credential type, issuing jurisdiction, validity/status, and whether a stage was previously completed.

### C. Rule catalog

Every rule should have:

- Stable rule ID and short title.
- Credential stage(s) affected.
- Applicability conditions and age range.
- Triggering event type and date semantics.
- Time period and date arithmetic convention.
- Statute/regulation/DOR source URL and citation label.
- Rule type: statute, regulation, published DOR guidance, or DOR-confirmed administrative interpretation supplied by the project owner.
- Effective date, review date, and version.
- Exceptions and unresolved questions.

### D. Eligibility engine

Pure calculation functions receive normalized facts and a versioned rule catalog and return a structured result. The engine must not read DOM elements or write UI. Calculate each stage independently and identify:

- Eligibility state.
- Earliest projected date, if determinable.
- Controlling requirement(s).
- Every applicable requirement with status.
- Required actions and non-date gates.
- Assumptions and missing facts.
- Reasons a stage is blocked or not applicable.
- Source/rule IDs supporting each result.

### E. Presentation layer

The UI renders the structured result in the wizard, Applicant Overview, milestone cards, progress panels, next-step planner, scenario comparison, and print/PDF report. No legal date calculation should be embedded in UI rendering functions.

## 5. Requirement result model

Recommended requirement statuses:

- `met` — applicant fact confirms completion.
- `not_met` — applicant fact establishes it is not satisfied.
- `pending` — time or action remains.
- `assumed` — projected on an explicit assumption (for example, training hours completed by a future date).
- `unknown` — needed information is missing or unresolved.
- `not_applicable` — rule does not apply to this applicant/stage.
- `blocked` — cannot proceed until another legal/administrative condition is resolved.

Each requirement should carry `actual`, `required`, `unit`, `dueDate`, `remaining`, `sourceRuleIds`, `explanation`, and `isControlling` where applicable.

The eligibility date should be the maximum of applicable date gates, subject to non-date gates. If a non-date requirement remains unknown or blocked, the app may show a conditional date but must not label the person unconditionally eligible.

## 6. Core user experience specification

1. Landing/intro with the exact product promise and a clear Start button.
2. Guided questions with one question or tightly related group at a time.
3. Conditional event-date questions appear immediately after Yes and before driving-privilege status.
4. Applicant Overview becomes the central editable dashboard after Finish or Skip.
5. Overview shows dynamic chips only when relevant: age, privilege status, credential, expiry, next milestone, projected date, pending requirements, and case review status.
6. A field edit that creates a required dependency locks other edits until the follow-up is completed or the original edit is canceled.
7. Three interactive ID milestone cards remain the visual centerpiece.
8. Each milestone panel renders live requirement comparisons, progress indicators, lookback timelines, testing/document tasks, and the controlling requirement.
9. “Why this date?” explains the calculation in plain language and identifies the exact gates that control it.
10. “What should I do next?” separates actions that can be done now from actions that require waiting or official review.
11. Simple Mode and Detailed Mode share identical calculation logic.
12. A print/save report includes the applicant profile, each stage, full requirement lists, assumptions, next steps, source notes, calculation date, ruleset version, and disclaimers.

## 7. Feature roadmap

### Phase 1 — Audit, legal rules inventory, and regression baseline
- Complete source map and dependency map.
- Extract the current calculation engine from DOM dependencies.
- Build a rule inventory and legal-source register.
- Create a scenario test matrix, including all user-confirmed DOR interpretations.
- Capture current baseline outputs for known scenarios.

### Phase 2 — Eligibility engine v2
- Introduce normalized applicant/event/credential models.
- Implement structured requirement objects and status types.
- Implemented: the reconciled under-21 decision table retains active applicable lookbacks, allows the confirmed direct adult pathway at 18–20, and removes all GDL gates at age 21. Keep ordinary issuance and reinstatement gates independent.
- Separate statutory/public guidance from DOR-confirmed administrative interpretations.
- Add independent milestone calculations and controlling-requirement explanations.

### Phase 3 — Applicant experience
- Full-width Applicant Overview and live chips.
- Edit dependency locking and reliable cancel/restore.
- Open Guided Questions action.
- Simple/Detailed modes.
- Better responsive credential controls and wizard validation.

### Phase 4 — Live milestone dashboard
- Actual vs. required age and days-held comparisons.
- 40/10-hour training checklist.
- Traffic/alcohol lookback timers.
- Reinstatement and retesting checklist.
- Milestone timeline and “Why this date?” explanations.
- Next-step planner and case-complexity/confidence explanations.

### Phase 5 — Complex case capabilities
- Multiple event and credential histories.
- Scenario comparison (“what if”) without overwriting original answers.
- Explicit uncertain classification workflow.
- Denial, multiple-loss, expired-credential, and multi-jurisdiction handling.

### Phase 6 — Reports and convenience
- Multi-page print/PDF report without truncation.
- Local save/resume.
- Optional calendar reminders and export.
- Shareable privacy-conscious summary.

### Phase 7 — Quality and release readiness
- Automated unit, integration, and regression tests.
- Browser tests on current desktop and mobile browsers.
- Accessibility audit.
- Privacy/security review.
- Performance, versioning, deployment, and legal-source review process.

## 8. Required scenario test matrix

At minimum, automate these cases and assert every stage's state, date, controlling rule, and explanation:

1. First-time applicant younger than 15.
2. First-time 15-year-old with no event history.
3. 15-year-old with permit and all 40/10 hours complete.
4. 15-year-old with incomplete hours.
5. 16-year-old first-time applicant with no prior permit.
6. Applicant with a permit held fewer than 182 days.
7. Applicant with prior Intermediate history; permit holding period carries forward.
8. 18–20-year-old without prior Intermediate, using the project owner's DOR-confirmed Intermediate pathway.
9. Age 18–20 without prior Intermediate: direct Full License when clear, applicable lookbacks block direct issuance until satisfied or age 21.
10. Intermediate holder approaching age 18 and within the 30-day application window.
11. Traffic event within six months; verify point-assessability is not inferred.
12. Traffic event within 12 months affecting under-21 Full License.
13. Alcohol-related event/contact with 12-month timing rule as separately classified and disclosed.
14. Age-21 exemption from both traffic and alcohol GDL lookbacks; independent reinstatement still controls.
15. Suspended privilege with future reinstatement date.
16. Suspended/revoked privilege with no reinstatement date.
17. Nonchemical revocation with post-reinstatement testing/reapplication.
18. Chemical-refusal revocation with separate requirements and no automatic nonchemical retest assumption.
19. Nondriver ID with no prior driving credential.
20. Nondriver ID with prior Instruction Permit.
21. Nondriver ID with prior Intermediate License.
22. Nondriver ID with prior Full License.
23. Credential expired but privilege not reported suspended/revoked.
24. Multiple traffic/alcohol events where the latest applicable event controls.
25. Missing, conflicting, future, or impossible dates.
26. Date-of-birth transitions at 15, 16, 18, and 21.
27. Reinstatement date after one or more lookback end dates.
28. Prior credential expiry and 184-day testing rule cases.
29. Permit eligibility remains available while a higher milestone is blocked, when legally applicable.
30. User changes an answer in Applicant Overview and all dependent questions/results update consistently.

The user-provided examples (including the October 5, 2010 nonchemical-revocation scenario and the reapplication applicant’s age-21/traffic scenario) should be permanent regression fixtures, with dates and expected outputs reviewed before release.

## 9. Official-source register to maintain

- Missouri DOR — Graduated Driver License Law details: https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html
- Missouri DOR — GDL FAQs: https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html
- Missouri DOR — Form 4821 GDL brochure: https://dor.mo.gov/forms/4821.pdf
- Missouri DOR — Parent/Guardian Role in GDL: https://dor.mo.gov/driver-license/issuance/graduated-driver-license/parent-guardian-role.html
- Missouri DOR — Driver Guide: https://dor.mo.gov/driver-license/guide/
- Missouri Revisor — RSMo §302.178 (Intermediate license, full-license application, exceptions): https://revisor.mo.gov/main/OneSection.aspx?section=302.178
- Missouri Revisor — RSMo Chapter 302 / applicable sections: https://revisor.mo.gov/main/OneChapter.aspx?chapter=302
- Missouri Secretary of State — 12 CSR Chapter 10-24: https://s1.sos.mo.gov/CMSImages/AdRules/csr/current/12csr/12c10-24.pdf

Published materials are not necessarily exhaustive. Maintain a separate register for DOR-confirmed interpretations supplied by the project owner and label them accordingly in both code and user-facing explanations.

## 10. Immediate implementation order

Do not begin with decorative changes. First:

1. Freeze this HTML as the baseline and keep an untouched backup.
2. Extract `buildRoadmap()` and date helpers into a pure, testable module without changing behavior.
3. Build tests around known scenarios and identify discrepancies.
4. Correct P0 eligibility-gate issues, including under-21 Full License prerequisites.
5. Introduce structured requirement results.
6. Only then rebuild Applicant Overview, milestone detail panels, next steps, and print output on top of the structured data.

This sequence minimizes regressions and prevents visual work from masking calculation defects.

---

## Audit limitation

This review inspected the saved HTML source and performed static inventory checks. It did not execute the application in a live browser, verify every interaction, or provide a legal determination. The legal-source register is a starting point for a rule-by-rule review, not a claim that every existing calculation has been legally validated.


## 10. Phase 1 progress — extraction and baseline tests

**Completed after the initial audit:**

- Re-inspected the latest HTML source (161,691 bytes; 1,471 lines) and preserved an untouched copy as `Missouri_GDL_Eligibility_Calculator_Pre_Engine_Extraction_Backup_2026-12-07.html`.
- Rechecked the current HTML structure: one inline JavaScript block, 93 IDs, no duplicate IDs. The inline JavaScript passes `node --check`.
- Extracted the existing `buildRoadmap(input)` function and its pure date helpers into `gdl-engine/gdl-engine.js`. The extracted module contains no DOM or browser-global references. This is a behavior-preserving baseline extraction; the live HTML remains standalone and has not yet been modified or wired to the module.
- Added a Node built-in test suite. All 10 tests pass: calendar arithmetic, age boundaries, reapplication scenario, the October 2010 nonchemical-revocation scenario, first-time age-15 baseline, active under-21 lookback, rule-catalog identifier/source validation, and legal-provenance guardrails. 
- Captured baseline outputs: reapplication — Intermediate License March 4, 2027 and Full License June 21, 2027 under the existing age-21 traffic exception; nonchemical revocation — Instruction Permit October 1, 2027, Intermediate License November 2, 2027, and Full License September 5, 2028; first-time age-15 baseline — permit eligible on the calculation date and conditional Intermediate projection June 7, 2027.

**Historical interpretation guardrail:** The age-18 clarification item from this checkpoint was resolved by the project owner on December 8, 2026; see RC2 below. Turning 18 does not waive active Full License lookbacks.

**Not yet completed:** no eligibility logic in the deployed HTML has been changed; no browser-based interaction or responsive QA has been performed; the extracted tests validate baseline behavior for selected fixtures, not legal correctness.

### Baseline extraction files

- `gdl-engine/gdl-engine.js` — extracted engine module.
- `gdl-engine/tests/engine.test.js` — regression baseline tests.
- `gdl-engine/rule-catalog.js` — initial provenance-aware rule inventory separating statute, regulation, published DOR guidance, project-owner-confirmed DOR interpretations, and product guardrails.
- `gdl-engine/tests/rule-catalog.test.js` — catalog structure and interpretation-guardrail tests.
- `gdl-engine/README.md` — usage and scope notes.
- `Missouri_GDL_Eligibility_Calculator_Pre_Engine_Extraction_Backup_2026-12-07.html` — untouched HTML backup.


## Development update — strict required-input policy (2026-12-08)

The project owner clarified that any fact capable of changing the applicant's eligibility path or projected date must be answered whenever it applies. The calculator must not accept blank or unknown values for controlling information. A field is optional only when its condition genuinely does not apply.

### Required-input policy
- Driving privilege status is limited to Eligible / Active, Suspended, or Revoked. A Nondriver ID is a credential choice, not a privilege status.
- Suspended and Revoked cases require an expected full-reinstatement date before a projected eligibility calculation can proceed. If reinstatement has already occurred, the applicant should select Eligible / Active instead of entering a past reinstatement date while retaining an active-loss status.
- Revoked cases also require a Yes/No answer identifying whether the revocation is a Chemical Refusal Revocation.
- Any selected credential requires its issue and expiration dates.
- A traffic or alcohol event date is required when the corresponding history answer is Yes; it is not applicable when the answer is No. The traffic-history question itself asks whether the applicant has a point-assessed traffic conviction. If Yes, the date of the most recent point-assessed conviction is required. Do not add a second point-confirmation question or extra click. The calculator must not independently classify a conviction; the applicant should use the DOR record if uncertain.
- Nondriver ID requires an answer about prior permit/license history. If prior history is Yes, prior credential type, issue date, and expiration date are required. If that prior credential was an Instruction Permit, supervised-hour completion answers are also required.
- A current Instruction Permit requires explicit Yes/No answers for the 40-hour and 10-nighttime-hour requirements.
- No Credential does not require credential issue/expiration dates. Permit-stage questions are not required after the permit stage has been completed.

### Implementation checkpoint
A standalone `input-validation.js` module now enforces this policy before the eligibility engine is called. It returns field-specific validation errors and a list of applicable fields. The existing baseline calculation engine remains separate and behavior-preserving; the new validator has not yet been wired into the live HTML interface. The engine's privilege-state vocabulary remains limited to `none` (displayed as Eligible / Active), `suspended`, and `revoked`.

Validation tests cover missing reinstatement dates, chemical-refusal classification, credential issue/expiration dates, event dates, prior Nondriver ID history, supervised-hour answers, and supported privilege states.


## Development update — point-assessed traffic question and first UI validation integration (2026-12-08)

The traffic history question is now phrased as **“Point-assessed traffic conviction?”** and its conditional date field is **“Most recent point-assessed traffic conviction date.”** This intentionally avoids adding a separate Yes/No confirmation question. A Yes answer means the applicant is reporting a point-assessed traffic conviction; the calculator does not independently classify the conviction. The applicant should use the Missouri DOR record if uncertain. The strict validator and v2 engine now use that single history answer and its date.

The live single-file HTML prototype received an initial integration pass: updated calculator heading and introduction; updated point-assessed traffic prompt and date label; mandatory expected full-reinstatement date for Suspended/Revoked; required 40-hour and 10-nighttime-hour answers when permit progress applies; and permit-history visibility/mirroring for a Nondriver ID whose previous credential was an Instruction Permit. The original baseline engine remains in the HTML pending full replacement/integration with v2. Static JavaScript syntax validation passed; interactive browser testing has not yet been performed.

## Development update — live structured-engine integration (2026-12-08)

The live calculator now embeds the browser bundle for the structured v2 engine. `calculateEligibility()` calls `buildEligibility()` and stops if the strict validator reports any missing or invalid applicable fact. This protects the calculation boundary even when the user bypasses the guided question sequence. The existing renderer temporarily consumes the preserved baseline roadmap returned as `structured.baseline`, while the structured stage objects are retained at `window.__gdlStructuredResult` for the next presentation phase.

The traffic flow does not add a second point-assessment confirmation question. The existing traffic-history answer is interpreted as reporting a **point-assessed traffic conviction**, and the event-date prompt explicitly requests the most recent point-assessed traffic conviction date. The calculator does not independently classify convictions.

The browser bundle is statically assembled from the tested baseline engine, validator, rule catalog, and v2 adapter. The bundle and both inline scripts pass Node syntax checks. The browser-bundle smoke tests verify the reapplication scenario and verify that a missing applicable traffic date blocks calculation. Interactive browser/device testing remains outstanding. The milestone and stage renderers still need conversion to consume the structured requirement records directly; the final three-section interface redesign is not yet complete.


## Development update — structured requirement checklist integration (2026-12-08)

The structured v2 engine now evaluates and returns stage-specific requirement records rather than only copying baseline requirement strings. The live HTML renders those records inside each of the three stage detail panels.

### Current checklist behavior
- **Instruction Permit:** minimum age 15, 182-day permit holding period when applicable, 40 supervised hours, 10 nighttime hours, and testing/license-office confirmation.
- **Intermediate License:** applicable age pathway, prior permit completion or 182-day holding period, supervised-hour answers when applicable, six-month point-assessed traffic lookback, and twelve-month alcohol-related lookback.
- **Full License:** direct age-18 pathway when clear, separate applicable under-21 traffic and alcohol lookbacks, all GDL requirements cease at age 21; ordinary licensing and reinstatement requirements remain.
- **All stages:** driving-privilege reinstatement is surfaced separately from credential status. Revocation-related examination and new-application requirements are displayed as DOR-confirmation items rather than falsely marked complete.

### Requirement statuses
The checklist distinguishes `met`, `not_met`, `pending`, `review`, and `not_applicable`. Date-based rules are evaluated against the projected date for that stage. If a lookback or holding period determines the projected stage date, the checklist identifies it as date-controlling. Items requiring DOR record, testing, or license-office verification are labeled **Confirm with DOR**.

The traffic prompt remains a single question: **Point-assessed traffic conviction?** The conditional date field asks for the **Most recent point-assessed traffic conviction date**. No separate points-confirmation field has been added.

### Validation checkpoint
- 36 automated tests pass, including requirement-status, controlling-date, point-assessed lookback, prior-permit, reapplication, and nonchemical-revocation scenarios.
- Both inline JavaScript blocks in the live HTML pass Node VM syntax parsing.
- The live HTML has no duplicate element IDs.
- A Chromium headless smoke-test attempt timed out in this environment, so interactive browser/device testing remains outstanding.
- The final mobile interface redesign and full legal rule-by-rule validation remain future work.


### Driving-history question UX update (December 7, 2026)
- Ask the traffic question as: “Have you received a Point Assessed Traffic Conviction in the past 12 months?”
- Ask the alcohol question as: “Have you had an Alcohol Related Contact or Enforcement within the last 12 months?”
- Each question includes concise help text directing applicants to contact Missouri DOR if they need confirmation of their record or event classification.
- A Yes answer immediately reveals its required date input directly beneath that question. A No answer hides and clears the corresponding date.
- Removed the separate event-date wizard screen; date completeness is validated while the applicant is still on the driving-history step.
- The calculator still does not independently classify traffic convictions or alcohol events.


## Responsive UI milestone — December 8, 2026
- Applicant Overview heading and live chips; projected eligibility is shown only from a completed calculation.
- Equal-width desktop cards at 1000px and above; stacked cards with inline expanded details at smaller widths. Desktop detail panel spans the card row.
- Single expanded stage, keyboard activation, See Next Step and Back To Top navigation.
- Preview clears personalized requirements and resets symbols when inputs are incomplete. Existing engine and traffic/alcohol questions preserved.
- 36 engine tests passed. Chromium smoke test passed at 1200px and 390px using Playwright set_content because local-file navigation is blocked in this environment. Test covers navigation, a valid calculation, clearing missing-answer results and layout overflow. Physical devices and cross-browser testing remain outstanding.
- Next: refine the print/PDF recap, exercise complex applicant histories through the UI, improve checklist hierarchy and source links, and address any defects identified in broader testing.

## Release candidate milestone — December 8, 2026

Enhanced print summary, source-linked checklist, conditional timing labels, stale-data exclusion, and reproducible browser bundle completed. Added a release scenario regression suite and complex browser/print check; 43 Node tests pass and Chromium checks pass at desktop and mobile viewport widths. A tested complex report prints on one Letter page. See `Missouri_GDL_Release_Notes_and_Deployment.md` for deployment instructions, policy questions, and the remaining acceptance gates. The age-18 exemption/no prior Intermediate and age-21 alcohol-event interpretation remain explicitly provisional; previously confirmed scenarios retain their projected dates. Public deployment has not occurred. Cross-browser, physical-device and formal accessibility checks remain outstanding.

## Release Candidate 2 — December 8, 2026

Both RC1 adult-pathway questions resolved by the project owner. The calculation caps both GDL lookbacks at age 21, while retaining the ordinary licensing/reinstatement base. Otherwise qualified applicants aged 18–20 can bypass the permit and Intermediate milestones. GDL history questions are skipped for people already 21; supervised-hour questions apply only to a relevant permit-to-Intermediate pathway. Updated catalog, cards, checklists and print report. Removed the obsolete duplicate inline engine so the bundled module is the single calculation authority. 52/52 Node tests and all three Chromium suites pass. RC1 and pre-policy HTML retained for rollback. Remaining acceptance tasks: real-device and cross-browser tests, formal accessibility review, final policy/QA approval and approved hosting/deployment. No public deployment performed.

## Visual overhaul — Release Candidate 3 (December 8, 2026)
- Rebranded to Missouri GDL Calculator; removed driver-guide branding and visible design credit. Replaced generic hero with original, accessible three-stage guidance based on DOR's published GDL information and FAQ. Independent-resource disclosure retained.
- Added a visible eligibility dashboard with next credential, projected date, reported privilege and age; chronological upcoming milestone/requirement timeline and navigable monthly calendar sourced from the existing structured engine. Completed/current stages are not presented as newly dated events; exempt requirements and dates beyond their stage projection are omitted from the planning timeline.
- Redesigned credential selection as responsive labeled rows, preserving original control IDs and calculation behavior. Renamed Lite Mode to Focus Mode; added independently selectable light/dark theme with system default and local preference where browser storage is available.
- Preserved RC2 policy and engine. Current validation: 52 automated tests and Chromium dashboard/theme, responsive, adult exemption and print smoke checks. Full browser/device/accessibility acceptance remains pending.

## RC4 implementation checkpoint — December 8, 2026

The project owner superseded the earlier anniversary-date convention: applicable six- and twelve-month traffic/alcohol lookbacks must complete the calendar-month anniversary day; eligibility begins the following day. the reapplication applicant’s Intermediate projection is now March 12, 2027; the nonchemical revocation example’s Intermediate projection is November 3, 2027. The age-21 exemption still applies on the birthday itself; ordinary licensing, reinstatement and permit-holding timing remains unchanged. Earlier baseline snapshots above are historical, not current expected results.

Navigation now has persistent compact Focus and theme switches without a hamburger menu. Timeline includes all three licensing stages with distinct completion/current/future/exempt/blocked states, avoiding fictitious historical dates. Separate controlling events populate the calendar. All 53 engine tests and four Chromium test suites pass. Further cohesive presentation, calendar interaction, legacy CSS cleanup, formal accessibility and cross-browser acceptance remain pending.

## RC5 implementation checkpoint — dashboard cohesion and accessibility

Dashboard no longer duplicates reported age/privilege metrics; Applicant Overview owns them. Timeline stage links and calendar stage events open existing credential requirements. Highlighted dates are keyboard-operable, show same-day events and allow return to the complete month. Equivalent valid recalculations preserve calendar browsing state. Added section navigation, skip link, hidden-control tab-order fixes and responsive spacing. Preserved all RC4 policy, including lookback anniversary plus one day. Embedded engine byte-identical to RC4. 53/53 Node tests and five Chromium browser suites pass, including the new planning/accessibility suite at four viewport widths. Broad legacy CSS/markup cleanup and formal accessibility/device/browser acceptance are still pending. See RC5 release notes for the remaining deployment gates.

### RC6 — targeted production cleanup
Retired duplicate hidden result presentation and 43 obsolete CSS rules, preserved the RC5 eligibility engine byte-for-byte, corrected unanswered-state presentation, introduced inline questionnaire validation and focus management, and improved targeted contrast. All 53 engine tests and seven Chromium suites pass. Production acceptance checklist records open physical-device, cross-browser, formal accessibility, policy signoff and hosting gates. No new eligibility policy was introduced. Further broad CSS refactoring is deferred until acceptance to limit unnecessary regression risk.

### RC7 — final acceptance and staging preparation
Completed the targeted boundary and actual-questionnaire acceptance phase. Strict date parsing rejects calendar rollover and Overview edit/reset repairs prevent stale results. 59/59 automated tests, eight Chromium workflow/regression suites and a limited offline CSP/storage-blocked test passed. Added privacy notice and reproducible deployment artifact with a proposed response-header manifest. Public-release gates remain: actual staging HTTP/security verification, non-Chromium browsers and physical devices, full accessibility review, policy/owner acceptance and authorized hosting. No change to licensing policy, no public deployment.

### RC7.1 — Static action row
Start Over and Print / Save PDF must remain static below the credential roadmap at all viewport widths; only the existing top navigation remains persistent. Verified normal scrolling at 320, 390, 768 and 1200 px. No change to eligibility rules or button handlers.

## RC7.2 — Prior Full License reapplication correction (2026-12-08)

- A former Full License is no longer treated as permanently satisfying the Intermediate milestone when a new license application and retesting are required. Reevaluate the applicable six-month traffic and twelve-month alcohol lookbacks, including the next-day rule, while preserving completed permit history.
- Covers the reported Nondriver ID replacement pathway, nonchemical revocation, and the existing more-than-184-days expiration retest trigger. Nondriver ID issuance does not itself indicate privilege loss. A valid current Full License and chemical revocation without a separate retest trigger retain prior completion status. Adult exemptions remain unchanged.
The regression covers established permit completion, a former Full License, a later Nondriver ID and a point-assessed conviction. The public fixture uses synthetic dates. The original audit remains local.
- Both Lite and full HTML embed the identical regenerated engine. 66/66 automated tests passed; targeted Chromium card/timeline/print checks passed for both editions. Browser checks populate applicant fields programmatically; not a new full end-to-end or cross-browser acceptance audit. Remaining production acceptance gates unchanged.
