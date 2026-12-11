# Missouri GDL engine RC1

`gdl-engine-v2.js` is the browser and Node entry point. It validates applicant facts, calls the authoritative calculation path in `gdl-engine.js`, and returns structured milestones, requirements, provenance and notices. `input-validation.js` owns applicability and chronology. `rule-catalog.js` records sources and owner-confirmed policy. Run `npm test` from the project root and regenerate the bundle with `node gdl-engine/build-browser-bundle.js` after changing an engine module. See the [decision table](../ELIGIBILITY_DECISIONS.md) and [milestone log](../PLANS.md#change-log).

## Historical extraction notes

P08 uses `licensingAnniversary`, `ageAt` and `earlyGraduationWindowOpens` from the authoritative engine. Use the ordinary `addYears` function for examination-result validity. The future dates in `tests/p08-licensing-birthday.test.js` use a test clock and leave production chronology validation intact.

P07 record normalization and scoped validation use `record-evidence.js`. The engine tests whether unresolved historical dates can affect each pathway without assigning a controlling date. `tests/p07-record-lookbacks.test.js` verifies independent expected dates and review outcomes.

The P06 transaction evaluator consumes the authoritative roadmap and P01/P02 candidates. Its ordered steps are used by the Full requirements, dashboard, timeline, calendar and print. See `tests/p06-early-graduation.test.js` for independent date and sequence fixtures.

For P04, use `tests/p04-permit-credit.test.js` for independently dated credit, graduation, examination and review-state scenarios. The Chromium Phase 2.5 suite exercises original issue edits, direct graduation, and the shared questionnaire and reporting outputs. The source/bundle suite compares the scoped review result and the direct-graduation presentation.

`tests/p04-privilege-loss.test.js` covers cumulative holding, overlapping exclusions and results supported across the open restoration boundaries. The Chromium suite edits and cancels historical loss evidence through the shared Overview editor.

This folder contains a behavior-preserving extraction of the current HTML prototype's `buildRoadmap(input)` calculation function and its pure date helpers.

- `gdl-engine.js` — extracted calculation logic; no DOM or browser-global references.
- `tests/engine.test.js` — Node's built-in test suite.

Run:

```sh
node --check gdl-engine.js
node --test tests/engine.test.js
```

## Scope and important limitations

This is a **baseline extraction**, not the redesigned engine. It intentionally preserves the current HTML app's calculation behavior so it can be tested before refactoring. It does not yet implement structured requirement objects, a versioned legal rule catalog, multiple-event history, or a new eligibility interpretation.

Dates are expected as JavaScript `Date` objects at local midnight. The caller must normalize and validate input before calling `buildRoadmap`.

The tests capture the existing output for the reapplication scenario, the supplied nonchemical-revocation scenario, a first-time age-15 applicant, calendar arithmetic, and an active under-21 lookback. Additional validation tests cover required-versus-not-applicable fields, reinstatement dates, credential dates, event dates, Nondriver ID history, permit-hour answers, and the three supported privilege statuses. A passing baseline test means the extracted code behaves as expected for that fixture; it is not independent legal validation or a DOR eligibility determination.

## Rule catalog

`rule-catalog.js` is the initial provenance-aware legal and administrative rule inventory. It distinguishes statute, regulation, published DOR guidance, project-owner-confirmed DOR administrative interpretations, and product guardrails. It is not yet consumed by the calculation engine. Rules marked `documented_text_interaction_needs_clarification` must remain unresolved until clarified; in particular, §302.178(8) is not treated as an automatic waiver of an active full-license lookback.

Run the complete suite with:

```sh
node --test tests/*.test.js
```

## Structured eligibility layer (v2)

`gdl-engine-v2.js` exports `buildEligibility(input)`. It is the intended calculation boundary for the eventual UI:

- Calls `validateApplicantInput()` before any date calculation.
- Returns blocked stage objects and field-level errors when an applicable fact is missing or invalid; it never calculates from unanswered applicable facts.
- Returns stage dates, structured requirement records, rule IDs, provenance/source metadata, assumptions, and user-facing notices.
- The traffic-history prompt itself asks whether the applicant has a **point-assessed traffic conviction**. When Yes, the applicant supplies the date of the most recent point-assessed conviction. There is no separate points-confirmation question or extra click; the calculator does not independently classify convictions.
- Adapts the current permit issue date into the legacy engine's `permitDate` field.

This is an integration layer, not yet the final legal rules engine. Requirement records currently preserve baseline explanations and attach rule provenance; subsequent work should replace generic `review` statuses with individually evaluated `met`, `not_met`, `pending`, `blocked`, and `not_applicable` records. The live HTML prototype has now received the first strict-input integration changes (point-assessed traffic wording, required reinstatement date, and required supervised-hour answers). The standalone v2 module is still not directly loaded by the single-file HTML; full engine integration remains a later step.

## Browser integration status (2026-12-08)

- Added `gdl-engine-v2.browser.js`, a statically bundled browser build containing the baseline engine, strict validator, rule catalog, and structured v2 adapter. The bundle uses a small static module registry; it does not use dynamic code evaluation.
- Embedded the browser bundle in the live HTML and connected `calculateEligibility()` to `buildEligibility()`.
- The v2 engine now validates the complete applicant record before calculation. Missing applicable answers block the result at the engine boundary, even if the guided-question flow is bypassed.
- The live page passes the existing traffic-history answer and date into the engine. There is no added point-assessment question; the date label explicitly asks for the most recent point-assessed traffic conviction.
- The existing stage renderer temporarily receives the preserved baseline roadmap through `structured.baseline`. Structured requirement records are also retained at `window.__gdlStructuredResult` for the next UI-rendering phase.
- The stage renderer has not yet been converted to display every structured requirement status. Do not treat this phase as completion of the final redesigned interface.
- Validation performed: Node syntax checks for both inline HTML scripts and engine modules; VM smoke tests for the browser bundle; automated unit suite.
- Interactive browser/device testing remains outstanding.


## Structured requirement checklist integration (2026-12-08)

- The v2 engine now emits individually evaluated checklist items for permit age, permit holding period, supervised-driving hours, Intermediate age and lookbacks, Full License age and lookbacks, privilege reinstatement, and required retesting.
- Requirement statuses are `met`, `not_met`, `pending`, `review`, or `not_applicable`. A date-based requirement is evaluated against the stage's projected eligibility date, so a lookback can correctly be marked satisfied by the time the applicant reaches that stage. A requirement whose due date equals the stage date is marked as date-controlling.
- The live HTML renders the structured checklist inside each of the three stage detail panels, including due dates, remaining time, controlling-date indicators, and rule reference IDs.
- Items that require a DOR record, testing, or license-office confirmation are labeled `Confirm with DOR` rather than being represented as completed or definitely outstanding.
- No additional traffic-point question was added. The existing traffic history prompt and date field explicitly refer to a point-assessed traffic conviction.
- Static checks and automated tests are required before packaging. Interactive browser/device testing is still outstanding.


## Driving-history question interface
The live HTML asks whether the applicant has had a point-assessed traffic conviction or alcohol-related contact/enforcement within the past 12 months. Each question directs uncertain applicants to Missouri DOR. Answering Yes immediately reveals the required event-date field beneath that question; answering No hides and clears that field. There is no separate event-date wizard screen. The calculator does not independently classify convictions or contacts.


## Responsive UI milestone — December 8, 2026
- Applicant Overview heading and live chips; projected eligibility is shown only from a completed calculation.
- Equal-width desktop cards at 1000px and above; stacked cards with inline expanded details at smaller widths. Desktop detail panel spans the card row.
- Single expanded stage, keyboard activation, See Next Step and Back To Top navigation.
- Preview clears personalized requirements and resets symbols when inputs are incomplete. Existing engine and traffic/alcohol questions preserved.
- 36 engine tests passed. Chromium smoke test passed at 1200px and 390px using Playwright set_content because local-file navigation is blocked in this environment. Test covers navigation, a valid calculation, clearing missing-answer results and layout overflow. Physical devices and cross-browser testing remain outstanding.
- Next: refine the print/PDF recap, exercise complex applicant histories through the UI, improve checklist hierarchy and source links, and address any defects identified in broader testing.

## Release candidate — December 8, 2026

Run `node gdl-engine/build-browser-bundle.js` from the project root to regenerate and embed the browser bundle. Run `node --test gdl-engine/tests/*.test.js` for the complete portable Node test suite (43 passing at this checkpoint). See `tests/browser-smoke.py` and `tests/release-browser.py` for Playwright/Chromium checks, including PDF page count. See the root release notes for environment requirements, deployment instructions and open policy questions. Older checkpoints above are historical; the current release has passed Chromium smoke and print tests, but is not a final public deployment.


## Release Candidate 2 — confirmed adult exemptions (December 8, 2026)

The owner confirmed the two RC1 policy questions. The 18–20 direct Full License path bypasses permit and Intermediate when other licensing requirements and applicable lookbacks are met; at age 21 both GDL lookbacks and all other GDL requirements cease. Independent reinstatement, examination, and ordinary licensing requirements remain. The catalog stores these as `dor_confirmed_project_owner`, not as new statutory wording. The validator exports shared applicability helpers used by the browser wizard and overview. History is skipped for applicants already 21, and permit progress is not required for an exempt adult. Run the portable 52-test Node suite and all three Playwright scripts (`browser-smoke.py`, `release-browser.py`, `adult-exemptions-browser.py`). Earlier entries are historical and superseded where they identify the two questions as unresolved. Chromium tests pass; physical-device, cross-browser and accessibility acceptance and approved production deployment remain.

### RC3 visual adapter
The HTML includes `renderEligibilityDashboard`, `renderEligibilityCalendar`, and `initializeDashboardPreferences`. These functions consume the structured result, never calculate licensing dates. Run `python gdl-engine/tests/visual-dashboard-browser.py` with Playwright and Chromium for dashboard/theme regression coverage. Calendar events clear on incomplete input. Theme preference uses localStorage if available; applicant data is not persisted.

### RC4 timing and presentation

`lookbackEligibilityDate(date, months)` is the shared calendar-month-plus-one-day helper for both lookback gates and strict input applicability. It does not modify general-purpose month arithmetic or the age-21 exemption. The dashboard timeline shows the three ordered stages with historical/current/projected/exempt/blocked statuses, and retains the separately dated calendar events. Persistent top navigation contains compact Focus and appearance controls. 53 Node tests and four Chromium suites passed.

### RC5 planning UI regression

The display adapter now renders selectable event days, day-specific event listings and links to existing credential detail panels. Applicant Overview owns age and privilege; dashboard owns the next credential/date summary. No rule or engine changes. Run `python gdl-engine/tests/planning-accessibility-browser.py` for keyboard focus, same-day events, stage links, navigation, calendar-state preservation, responsive widths and stale-projection clearing. Five Chromium suites and all 53 engine tests passed. Formal accessibility and other browser/device checks remain outstanding.

### RC6 additional verification
Run `python gdl-engine/tests/contrast-browser.py` and `python gdl-engine/tests/questionnaire-accessibility-browser.py` from the package root after installing Python Playwright and locating Chromium (override with `CHROMIUM_PATH`). Run `node --test gdl-engine/tests/*.test.js` and the existing five browser suites. The contrast check is a targeted sample, not a full conformance audit. The eligibility engine is unchanged from RC5. See `../Missouri_GDL_Production_Acceptance_Checklist.md` for remaining public-release gates.

### RC7 final acceptance and staging
`parseApplicantDate` is the common date parser at both validation and structured-engine boundaries; impossible ISO calendar dates are rejected instead of normalized. Existing eligibility rules are unchanged. Run `node --test gdl-engine/tests/*.test.js` (59 tests), the previous seven Chromium scripts, and `python gdl-engine/tests/final-acceptance-browser.py` for actual questionnaire, edit, reset and adult-exemption workflows. `python gdl-engine/build-deployment.py` copies the exact HTML to `deployment/index.html` and generates script-hash-based header examples. `python gdl-engine/tests/deployment-security-browser.py --offline` checks the applicable meta-CSP subset with storage blocked; the normal HTTP test needs a browser permitted to access localhost. Full staging headers, HTTPS and host behavior are not verified here. See the root acceptance checklist.

### RC7.1 static actions regression
Run `python gdl-engine/tests/static-actions-browser.py` to verify normal-flow reset/print actions below the credential roadmap and persistent top navigation at four viewport widths. Both embedded scripts remain unchanged.

## RC7.2 — Prior Full License reapplication correction (2026-12-08)

- A former Full License is no longer treated as permanently satisfying the Intermediate milestone when a new license application and retesting are required. Reevaluate the applicable six-month traffic and twelve-month alcohol lookbacks, including the next-day rule, while preserving completed permit history.
- Covers the reported Nondriver ID replacement pathway, nonchemical revocation, and the existing more-than-184-days expiration retest trigger. Nondriver ID issuance does not itself indicate privilege loss. A valid current Full License and chemical revocation without a separate retest trigger retain prior completion status. Adult exemptions remain unchanged.
The regression covers established permit completion, a former Full License, a later Nondriver ID and a point-assessed conviction. The public fixture uses synthetic dates. The original audit remains local.
- Both Lite and full HTML embed the identical regenerated engine. 66/66 automated tests passed; targeted Chromium card/timeline/print checks passed for both editions. Browser checks populate applicant fields programmatically; not a new full end-to-end or cross-browser acceptance audit. Remaining production acceptance gates unchanged.
