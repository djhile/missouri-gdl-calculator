# Missouri GDL Calculator RC1 development plan

## Current project status — December 14, 2026

This section governs current work; the historical log below preserves earlier instructions and evidence, including superseded policy questions and checkpoints. AGENTS.md remains the engineering guardrail; ELIGIBILITY_DECISIONS.md governs confirmed policy.

- Published Phase 2.5 development baseline: main at `4121766`, tagged `rc1-phase2-5-final`. P01–P08 resolved within confirmed scope; owner acceptance remains pending (issue #2).
- Active milestone: UX01-R2 on `phase-3-design`, draft PR #6. Reviewed starting head `7e7be76`; both latest CI runs succeeded. Repository records report 248 regressions in each of three time zones, seven private checks and reproducible build. These are prior verification records, not a new local run.
- Preserve the approved MOGDL-Main interaction design and later dated privilege model. No UX01-R3 milestone or competing roadmap.
- Production and publication of Phase 3 remain gated.

## Active milestone — UX01-R2 acceptance and stabilization

Use [UX01_ACCEPTANCE.md](UX01_ACCEPTANCE.md#ux01-r2) as the detailed acceptance contract and [QUESTION_APPLICABILITY.md](QUESTION_APPLICABILITY.md) for intake rules. Continue in the existing draft PR.

| Order | Outstanding work | Acceptance evidence |
|---|---|---|
| 1 | Review rendered candidate against approved UX01 design | Mobile, tablet and desktop observations |
| 2 | Verify Standard Mode, Quick Entry and Focus Mode | Independent equivalent inputs produce identical results |
| 3 | Verify driving history, older mandatory permit reissues and same-day issuance | Independently reasoned fixtures and visible journeys |
| 4 | Verify conditional projections and required evidence | Unverified training/exams remain pending; scoped review preserved |
| 5 | Verify Overview edits, cancellation, dependencies and all result surfaces | Cards, summary, timeline, calendar and print agree |
| 6 | Manual keyboard and assistive-technology acceptance | Record actual tested environments and gaps |
| 7 | Correct confirmed defects, regenerate assets and rerun regression/build/browser checks | Passing checks and documented findings |
| 8 | Owner acceptance and checkpoint | Explicit approval; update plan and changelog |

Do not mark acceptance complete solely from CI. Record blockers and unresolved combinations; seek confirmation for new material policy interpretations. Preserve exact private fixtures locally and use synthetic public evidence.

## Upcoming milestones and authorization

| Milestone | Gate |
|---|---|
| Detailed component refinement | Separate owner authorization after UX01-R2 acceptance |
| Phase 4 accuracy and acceptance audit | Independent policy review, boundary and transaction fixtures, presentation consistency |
| Phase 5 / Version 1.0 | Accessibility, cross-browser and physical-device acceptance, privacy/security and authorized staging verification, explicit release approval |
| Educational resource expansion | Future scope; not part of current milestone |

Current authorization covers UX01-R2 development, testing, documentation reconciliation and confirmed defect corrections. New policy interpretations, detailed redesign, Phase 3 publication and production release require separate approval. Keep main unchanged until publication is authorized.

## Documentation responsibilities

AGENTS.md: durable engineering rules; PLANS.md: active roadmap and historical progress; ELIGIBILITY_DECISIONS.md: policy provenance; QUESTION_APPLICABILITY.md: intake contract; UX01_ACCEPTANCE.md: acceptance evidence; PHASE_2_ACCURACY_REPORT.md: accuracy evidence; PHASE_3A_FUNCTIONAL_PREVIEW.md: design traceability; CHANGELOG.md: completed changes; README.md: current overview and setup.

## Development history and prior milestone records

The following original records are retained for traceability. Their historical next steps and open questions do not override the current status above.

## UX01 authorized development

The owner directed the design back to the last MOGDL-Main dialogue, which identified `b0987f9` as its starting UX01 checkpoint. The corrective branch history preserves the later dated privilege model and reapplies the approved interaction design. Owner review covers guided choice buttons, direct keyboard entry, and expanded Quick Entry in Focus Mode.

The UX01-R2 recovery restored `b0987f9` and preserved the interrupted changes in a local recovery reference. R2 continues the approved work on `phase-3-design` under draft PR #6. The [R2 acceptance record](UX01_ACCEPTANCE.md#ux01-r2) tracks the implementation, known limitations, and manual review.

The owner approved R01–R07 and separately authorized implementation. The four-screen intake and conditional projection contract are developed under draft PR #6. The [UX01 acceptance guide](UX01_ACCEPTANCE.md) records input handling, the protected public checkpoint and the local review procedure.

## Phase 3A functional design preview

The owner authorized a Modern Missouri functional preview on `phase-3-design` from `rc1-phase2-5-final`. The work covers the mobile-first questionnaire and live summary, atomic Applicant Overview, optional calendar, semantic milestone cards, printing and structured complex intake. Keep the verified Phase 2.5 deployment separate while the owner tests the functional design. [Phase 3A implementation and input traceability](PHASE_3A_FUNCTIONAL_PREVIEW.md)

The acceptance follow-up adds 22 selectable synthetic scenarios, historical interruption discovery without an active loss, a holding-credit summary and expanded browser evidence. The engine hashes match the protected checkpoint. Review the draft preview locally before authorizing any detailed component refinement or publication.

## Final Phase 2.5 policy reconciliation

The owner resolved all ten remaining decisions on permit continuity, independent orders, the adjusted early graduation deadline and record lookbacks. See the [decision register](ELIGIBILITY_DECISIONS.md#final-phase-2-decisions) and [accuracy audit and fixture matrix](PHASE_2_ACCURACY_REPORT.md).

The continuation branch remains separate from the public P06 checkpoint. Candidate acceptance requires the full regression and browser workflow, privacy review and separate owner authorization to publish. Phase 3 and production release remain separately gated.

## Handoff checkpoint
Full RC7.2 unchanged; original 66 tests are baseline regression coverage. See audit report for 20 grouped findings and six unresolved policy questions. Baseline evidence includes 34,320 generated combinations and 179,712 independent arithmetic comparisons, not legal signoff. This import is not a new release or Phase 1 completion.

## Phase 1 — accuracy corrections
- Build a source-linked decision table, with rule applicability, input requirements, expected dates/statuses, transaction scope, uncertainty and corresponding tests. Distinguish confirmed defects, suspected bugs and open policy.
- Fix confirmed business-day exceptions (184-day retest deadline and Intermediate five-business-day validity extension) using verified official rules and Missouri legal holiday handling. Cover weekends, holidays, observed days and exact boundaries. Do not silently resolve ambiguous holiday/scope details.
- Add chronology validation: dates before DOB, historical credential age/issue bounds, inconsistent prior history, future and out-of-window event dates; account for documented exceptions rather than inventing blanket constraints. Clear/reconfirm dependent data when credential or relevant facts change.
- Ensure actual reinstatement remains distinct from a projected date. Clear incorrect lookbacks on currently held credentials; correct conditional statuses, countdowns and historical date displays where supported. Flag unresolved transaction classification rather than assume eligibility.
- Add regression fixtures for each confirmed fix, including reapplication and nonchemical revocation. Re-run existing suite, parity, calendar and applicable browser checks. Keep UI changes limited to correctness. Document any remaining issues before Phase 2.

## Phase 2 — transaction-aware framework
Resolve remaining policy questions in audit §3, establish credential state and verified permit completion, distinguish ordinary renewal, return, retest, graduation and direct adult routes. Evaluate earliest available credential and earliest Full separately, with optional paths clearly labeled. Unknown controlling facts require answers or DOR review. Preserve existing owner-confirmed decisions. Work on independent pieces while awaiting clarification.

The [implementation plan](PHASE_2_PLAN.md) defines the migration order and test gates. The first two characterization tests cover distinct dates for the earliest credential and Full License, and same-day age-21 reinstatement and retest. The existing eligibility engine is unchanged.

## Phase 3 — streamlined questionnaire and unified results
Four sections: applicant, credential, privilege, driving record; inline dependent questions and single normalized state/validator for wizard and Overview. Retain full planning interface; reduce redundancy. Verify all edit, reset, Back, Skip, conditional-input and print flows.

## Phase 2.5 — functional UX integration

- Baseline verified on `6becac4` and the existing Phase 2 branch with all 150 tests passing. Added the question applicability matrix and audited the legacy-versus-transaction display path.
- Integrated the inline loss question, independent historical restoration, confirmed transaction evidence, and shared results presentation. Existing cards, timeline, calendar, Overview and print remain in place.
- Added unit and visible-control scenarios for confirmed actions and review states. Unresolved policy remains P03, P04, P05-06 detailed rules, P06, P07 and P08. The complete Phase 3 redesign and production release remain on hold.
- All 155 tests passed across the three configured time zones. The seven exact local reapplication checks passed. The generated audit counted 34,320 scenarios with zero calculation or presentation parity mismatches. The initial draft [CI run](https://github.com/djhile/missouri-gdl-calculator/actions/runs/48489046210) passed the reproducible build and Chromium journeys. Browser coverage includes visible controls for issuance, renewal, return, and reapplication, plus print, Overview synchronization and responsive widths.
- The current scope is functional integration and targeted keyboard, label, and narrow-layout checks. Full visual design, physical-device and cross-browser acceptance remain separate.

### Authorized Phase 2.5 preview checkpoint

- Publish the reviewed Phase 2.5 development checkpoint through the existing Pages workflow, as authorized on December 10, 2026. The previous public source is tagged `rc1-preview-before-phase25`.
- Incorporated the reviewed preview preparation changes. CI checks the notice at mobile and desktop widths, light and dark themes, Focus Mode, and print. The deployment verification matches the public HTTPS document to the verified build and commit.
- Continue from the published commit on a separate development branch. P03, P04, P05-06, P06, P07 and P08 remain open. Version 1.0 and Phase 3 redesign remain on hold.

#### Published checkpoint and continuation

- The existing public Pages site serves commit `36b7d7ae1392f5200521e43e74e6c23b63990a68`. The public HTTPS response contained that commit marker and the exact local verified browser bundle. Response SHA-256 is `c7a6c7b0a1151313cecf3b54864b516f0aeea4b4e8e8a18ba6f1ab62f10e8909`. [Deployment workflow](https://github.com/djhile/missouri-gdl-calculator/actions/runs/48491991656)
- All 155 tests passed across the three configured time zones, and all seven private local reapplication checks passed. The publication PR verified the reproducible build and notice in light and dark themes, normal and Focus Mode, mobile and desktop widths, and PDF. [Publication checks](https://github.com/djhile/missouri-gdl-calculator/actions/runs/48491850711)
- The post-deployment workflow also passed the live byte-for-byte HTTPS check and Chromium questionnaire, notice, and print checks. The continuation branch does not deploy.
- Continue on `phase-2-5-continuation` from the published commit. Prioritize independent regression coverage for cross-view evidence edits and confirmed transactions. Field verification and review states remain the boundary for P03, P04, P05-06, P06, P07 and P08. Keep formal production acceptance separate.

### Phase 2.5 continuation — evidence edits and transaction presentation

- Preserved the in-progress branch changes in `applicant-facts.js`, `input-validation.js`, `gdl-engine.js`, and `eligibility-presentation.js`. The intake now distinguishes evidence for a projected return, renewal after expiration, and a known complete retest at the applicable date. Rejected stale hidden loss history at the shared normalization boundary.
- Fixed a next-action defect where an established valid Full License without confirmed prior permit history could prompt a new permit while waiting for renewal. The result preserves unknown permit history and shows the future renewal window with matching language. Renewal, return, and review milestones carry the dates and requirements of their own transaction.
- The full HTML now clears former-credential evidence on identity edits, clears renewal confirmation on forecast edits, and discards Overview drafts on Escape or Cancel. Overview hides inactive questions and associates field guidance with reviewed inputs. Tests exercise a return that becomes renewal after an Overview date edit and actual reinstatement preserved across a current-loss edit.
- All 161 tests passed in America/Chicago, UTC, and America/Los_Angeles. The seven exact local reapplication checks passed. The browser bundle and full HTML were regenerated. Draft CI runs the reproducible build and visible Chromium checks.
- Preserve P03, P04, P05-06, P06, P07, and P08 review states. The next independent checkpoint can extend cancellation and evidence combinations across more viewports. The public checkpoint remains the separately authorized Phase 2.5 build.
- The intake audit identified confirmed inputs that were still engine-only. Added earlier DOR-confirmed exam retest dates, intended issuance date and credential, and historical reapplication satisfaction. Applicability comes from the engine and applies to both editing surfaces. The expanded suite passed all 162 tests across three time zones and all seven exact local checks. Chromium exercises an earlier retest date entered through Overview while preserving both exam completion dates.

### Phase 2.5 continuation — P03 adult Intermediate issuance

- Resolved P03 by project-owner confirmation. The calculation engine now compares the traditional route before age 18 with an independent Intermediate route beginning on the 18th birthday. Protected the applicable six- and twelve-month gates, actual and projected reinstatement, examination requirements, age 21, and confirmed renewal and return. Unconfirmed permit continuity still requires review for the traditional route.
- Updated the eligibility adapter, shared applicability, rule catalog and results presentation. Optional practice and Intermediate alternatives remain visible without being recommended as prerequisites. The questionnaire and Overview reuse credential issue dates. They hide training questions when the answers cannot improve the under-18 path. Print shows the adult exemptions.
- Added independently dated age, record, reapplication and parity cases in `gdl-engine/tests/`. Updated historic expectations for the new recommendation and adult projection. Two point-lookback fixtures now use a permit expiration after projected issuance to isolate the record gate from P04. The public and private reapplication fixtures explicitly record the established completed history.
- The 173 automated tests passed in America/Chicago, UTC and America/Los_Angeles. All seven exact private checks passed. The generated audit evaluated 34,320 cases with zero source/bundle calculation or presentation mismatches. The continuation branch runs reproducible-build and visible Chromium verification using the existing workflow.
- Next, extend review-state and edit coverage for P04, P05-06, P06, P07 and P08 without establishing policy outcomes. The previously published `36b7d7a` checkpoint remains the public preview.

### Phase 2.5 continuation — confirmed P04 permit credit

- Implemented eight project-owner-confirmed P04 decisions. Track original qualifying issue and latest document separately. Preserve credit through renewal, replacement, expiration and reissuance, and accept DOR-confirmed out-of-state evidence without adding overlapping periods. Keep the 40 total and 10 nighttime thresholds independent of holding and permit validity.
- Added a separate direct Intermediate presentation for established holding and training credit with an expired permit. The adjusted 184-day deadline can trigger examinations without restarting holding or imposing permit renewal. The shared examination evaluator checks the intended or projected issuance date.
- Added original-date and loss evidence to shared validation, the questionnaire and Overview. Missing credit evidence affects only the traditional date. Milestone, calendar, timeline and print use the resulting decision. Added independently calculated boundary and transaction fixtures plus source/bundle and Chromium flows.
- All 184 automated regressions passed in America/Chicago, UTC and America/Los_Angeles. The seven exact local reapplication checks passed. The continuation workflow checks the reproducible deployment artifact and Chromium flows.
- Continue testing and reviewing P04-04, P04-05 and direct graduation without reissuance when day 182 falls during an expiration gap. Preserve P05-06, P06, P07 and P08 review. The authorized public checkpoint remains separate.

### Phase 2.5 continuation — P04 cumulative holding after loss

- Implemented P04-04 and P04-05. Calculate qualifying days from original issuance, exclude the union of documented loss intervals, and retain previously completed holding and training. Compare both restoration and resumption boundaries against independent issuance gates.
- Added scoped validation and a shared historical loss editor using existing reinstatement dates. Keep the traditional pathway in review when evidence or an open boundary affects the date. Preserve P03 and independent reinstatement, examination and credential obligations.
- All 192 automated regressions passed in America/Chicago, UTC and America/Los_Angeles. All seven exact local reapplication checks passed. The continuation workflow checks build reproducibility and Chromium journeys.
- Keep P04-11 and material restoration or resumption boundaries open alongside P05-06, P06, P07 and P08. Extend review-state coverage as these decisions are confirmed. The authorized public preview remains separate.

### Phase 2 continuation — early Full graduation and authorized preview publication

- Start from verified continuation checkpoint `c00c3ba` and preserve public checkpoint `36b7d7a` at `rc1-preview-before-p06`.
- P06 adds a separate Full graduation candidate with an ordered Intermediate issuance or return prerequisite when applicable. Keep the 30-day age window, 184 literal-day graduation gate, adjusted renewal deadline and five-business-day driving-validity extension separate. The point-lookback fixture now projects December 2 rather than the January 1 birthday because the confirmed P06 sequence applies after its prior traditional Intermediate date.
- Run the three-zone regression, private checks, generated audit, reproducible build and Chromium checks. Verify HTTPS against the exact tested build and exercise the integrated P06 sequences against the live endpoint before continuing work on a separate branch.
- All 205 automated regressions passed locally in America/Chicago, UTC and America/Los_Angeles. All seven private exact reapplication checks passed. Branch CI verifies the reproducible artifact and the expanded Chromium journeys.
- Preserve P04-11, the P04 restoration and resumption boundaries, P05-06, the P06 adjusted-deadline boundary, P07 and P08. Production acceptance and the major visual redesign remain separate.

### P06 preview publication and P07 continuation

- Published PR #4 from authorized source `dfb1c87501de1eb6994f6fd17a3ebe9e21c1efd2`. The public preview serves merge `e3027c47a9ad9de6a4e5cea4c7c9ceb9ef32e521` and returned HTTP 200. Both the deployed response and local artifact reconstruction matched SHA-256 `da8c0eda028a2acc54087fbbc9c460067305853b5fbf6bd2dcd80452b9b90b5a`. Live Chromium and Pages verification passed. [Main workflow](https://github.com/djhile/missouri-gdl-calculator/actions/runs/48680425681)
- Preserved `rc1-preview-before-p06` at `36b7d7ae1392f5200521e43e74e6c23b63990a68`. Started P07 from the verified merge on `phase-2-5-p07-continuation`. This branch has separate publication scope.
- P07 adds shared record normalization, scoped evidence errors, independent age-21 fallback, and a record guidance update. Missing-date fixtures now assert affected transaction review alongside independent permit outcomes. Keep P07-04, P07-07, P07-13 and the earlier unresolved boundaries open.
- All 217 regressions passed locally in America/Chicago, UTC and America/Los_Angeles. All seven private exact reapplication checks passed. The continuation workflow verifies reproducibility, record edits, cancellation and shared presentation in Chromium.
- Follow-up omitted GDL record questions once verified Full credential or renewal evidence, or projected reinstatement at age 21 or later, supports an independent transaction. All 218 regressions passed in the three zones and all seven private checks passed.

### Phase 2.5 continuation — P08 licensing anniversary

- Started from verified continuation head `3c5b793` on `phase-2-5-p07-continuation`, draft PR #5. Implemented the five owner-confirmed P08 decisions in one licensing anniversary helper shared by roadmap calculation, age display, questionnaire, validation and early graduation. The separate exam year and calendar-month functions retain their established behavior.
- Added independently dated February 29, March 1, age-15, age-16, age-18, age-21 and century cases, along with P06 sequencing and shared browser boundary checks. Expanded the scenario audit with additional leap-birth dates.
- All 228 automated regressions passed in America/Chicago, UTC and America/Los_Angeles. All seven private exact reapplication checks passed. Continuation CI checks the reproducible build, shared birthday displays and cross-view edits in Chromium.
- Preserve P04-11, P04 restoration/resumption, P05-06, the adjusted P06 deadline, P07-04, P07-07 and P07-13. The authorized public preview remains the P06 merge.

## Phase 4 — independent verification
Independently reviewed DOR fixtures, boundary/negative/mutation/combination tests, source-bundle parity, time-zone coverage, real browser interactions, policy signoff. Do not mistake test counts for legal approval.

## Phase 5 — Version 1.0 and release
Resume only when accuracy gates are satisfied. Accessibility, cross-browser and physical-device acceptance, privacy/security and authorized staging verification, owner authorization. No public deployment otherwise.

## Change log
- Handoff: merged full RC7.2 and audit evidence; omitted retired standalone edition and legacy HTML backups (original archives remain separate); added repository guidance and commands, portable browser paths and full-only reapplication browser fixture. No application or calculation changes. Phase 1 pending.

### RC1 baseline verification — December 9, 2026

- The archived HTML matched the audited hash. All 66 original tests passed. Local Chrome verified the original reapplication questionnaire and print recap.
- The workspace arrived without Git metadata. Local initialization required sandbox approval, which was declined. The original ZIP remains the baseline comparison and rollback reference.

### RC1 Phase 1 accuracy — December 9, 2026

- Added the [source-linked decision table](ELIGIBILITY_DECISIONS.md) and independent regression fixtures in `gdl-engine/tests/rc1-accuracy.test.js`. The first seven fixtures reproduced the baseline defects.
- **A02, A09, A14:** Implemented the inclusive 184-day working-day deadline, Intermediate five-business-day validity extension, and calendar-day countdowns. The holiday calendar follows §9.010. The two expiration rules are evaluated separately.
- **A05, A06, A12:** Validated birth, historical issue ages, prior-license order, and actual event history. Retained permit and ID coexistence. Older events display a cleared-window notice. Wizard and Overview share engine validation and clear dependent answers when controlling facts change.
- **A07, A08, A11, A19:** Same-day expected reinstatement stays conditional. Incomplete intake shows awaiting answers. Held credentials and completed stages carry no new-issuance gates. Current stages use the reported issue date, and earlier milestones with no supplied date have no date. Early graduation uses a current Intermediate that remains valid through the application date.
- **A10, A17:** Explained the Intermediate alternative when earlier Full is available and added an ordinary-exam checklist for first-time age-21 Full applicants. Projected retests and optional-path selection await transaction-aware modeling.
- Corrected two impossible historical inputs. The older reapplication duplicate now uses the confirmed prior Full License and December 8 calculation date. A future-lookback fixture now issues the permit on the 15th birthday. Updated one legacy revoked-Intermediate fixture’s Full date from September 5 to October 5, 2028 because the inputs establish no valid Intermediate for early graduation. Kept its reinstatement, lookback and retest checks.
- All 77 tests passed in America/Chicago, UTC and America/Los_Angeles using VS Code’s bundled Node 20.19. The independent .NET oracle reported 179,712 calendar comparisons with zero mismatches. The matrix found zero source/bundle mismatches, exceptions, premature projected issuances, or controlling lookbacks on held stages across 34,320 cases. It retains 280 cases with Intermediate later than Full. Local Chrome verified the reapplication applicant’s questionnaire and print and the stale credential edit. Python Playwright suites were unavailable on this host.
- **Next:** Review the unresolved DOR questions and credential/retest facts in the decision table, then implement transaction-aware renewal, return, reapplication and direct-adult pathways. The public release remains on hold.

### GitHub baseline and public preview — December 9, 2026

- The owner authorized a public RC1 development preview. Formal production acceptance remains on hold. The reviewed import is on `main` and tagged `rc1-baseline`.
- Original applicant dates, archive and raw audit captures were kept local. Public fixtures use synthetic equivalents. The 77 public tests and seven private reapplication checks passed. Rebuilding the browser bundle and standalone HTML reproduced both files byte for byte.
- The Pages pull request added branch and pull request checks, the independently built `index.html`, a preview and privacy notice, and an HTTPS smoke test. The first CI attempt passed regression and build checks but failed to install browser dependencies on Ubuntu 26.04. The workflow now pins Ubuntu 24.04 for Playwright compatibility.
- The browser command was aligned with the public fixture name. Browser waits use visible result state so the tests run under the same script-hash policy as the deployed app. Reapplication, questionnaire, Overview edits, timeline, calendar and print checks passed. The published page returned the RC1 title and privacy notice over HTTPS, and live Chromium checks passed at 390px and 1280px without application network requests. [Pages deployment run](https://github.com/djhile/missouri-gdl-calculator/actions/runs/48427799950)
- Phase 2 adds a transaction implementation plan, eight tracked policy questions and two characterization tests. The 79-test suite passed in America/Chicago, UTC and America/Los_Angeles. Renewal, return, permit credit and other unresolved policy remain open.

### Phase 2 applicant facts

- Added the normalization and facts module, extended input validation, and wired the additive structured result into the source and generated browser engine. Reported actual reinstatement, document validity, permit completion and retest obligations are independently represented. None of the new facts drive RC1 eligibility.
- Added three evidence regressions and one source/bundle parity test. All 83 automated tests passed in America/Chicago, UTC and America/Los_Angeles. All seven exact local reapplication checks passed.
- Continue transaction classification once the relevant policy questions are resolved. The live RC1 preview is served from main.

### Phase 2 P01 ordinary renewal

- P01 is resolved by project-owner confirmation. Added the separate `ordinary_renewal` engine candidate and recorded distinct rule provenance for the lookback exemption and regulatory renewal window.
- Confirmed ordinary Intermediate and Under-21 Full renewal bypass issuance lookbacks. Printed and effective expiration remain separate from the renewal deadline. Full graduation retains its own lookbacks. Known complete retests and an elapsed ordinary renewal deadline prevent ordinary renewal. Unresolved return and retest circumstances remain review states under P02 and P05.
- Added 13 renewal regressions and extended browser parity coverage. The expected-result fixtures include early and late boundaries, Sunday and observed-holiday deadlines, separate Intermediate driving validity, full retest, invalidation, graduation and reapplication. The existing public synthetic and exact private reapplication checks remain in place.
- All 96 automated tests passed in America/Chicago, UTC and America/Los_Angeles, and all seven exact local reapplication checks passed. The browser bundle and standalone HTML were regenerated.
- Keep this engine-only candidate on the draft Phase 2 branch. P02–P08 remain open, and the live RC1 preview continues from main.

### Phase 2 P02 credential return and privilege status

- Implemented the owner-confirmed return and post-restoration renewal rules in the transaction engine. It preserves the 184-day adjusted deadline and separate driving-validity extension, uses projected restoration conditionally, requires ID surrender when applicable, and keeps complete retesting independent. The decision register explains the discrepancy with older DOR guidance.
- Added the normalized loss-answer contract and derived applicant status. The existing questionnaire and Overview use the same validator and normalized input. Overview and print use the derived status, while the full Yes/No flow, evidence intake, and transaction presentation remain Phase 3 work.
- Added 29 regressions and expanded parity and visible-control checks. All 125 automated tests passed in America/Chicago, UTC and America/Los_Angeles. All seven exact local reapplication regressions passed. Bundle and standalone HTML reproduced byte for byte.
- The existing Phase 2 draft remains separate from main. P03–P08 remain open. P05 is next for policy review, especially where actual reinstatement leaves document validity or exam status unknown.

### Phase 2 P05 partial resolution

- Implemented six project-owner confirmations. Nonchemical reapplication survives actual reinstatement. Under-21 issuance rules remain applicable. A valid new permit can establish Valid while higher credentials require separate issuance and examinations. A chemical refusal does not erase an independent nonchemical action.
- Examination results and issuance obligations are distinct. The engine checks written and skills dates separately against the intended or projected issuance date, with an inclusive one-year anniversary and confirmed earlier retest dates. P05-06 discretionary examination orders and P05-08 uncertain credential validity remain under review.
- Added 13 regression and parity checks. All 138 tests passed in America/Chicago, UTC and America/Los_Angeles, along with all seven exact local reapplication checks. Generated browser assets reproduced byte for byte. The Phase 2 branch remains separate from main and uses engine-only evidence fields.

### Phase 2 remaining P05 decisions

- Resolved P05-08. The shared validator requires definitive applicable validity and reapplication evidence. It withholds dates for affected credentials while retaining independently established results. Questionnaire and Overview share the same answers, DOR guidance, applicability, and dependency clearing.
- Recorded P05-06 as scope confirmed. Independent orders retain transaction, credential, reason and component evidence, with unresolved legal effects in review. Existing Valid status and unaffected paths are preserved. Confirmed reapplication and independently reported orders can coexist.
- Added 12 regression and browser-parity checks and extended visible browser flows for credential-date edits and reconfirmation. All 150 tests passed in America/Chicago, UTC and America/Los_Angeles. All seven exact local reapplication checks passed. The generated bundle and standalone HTML reproduced byte for byte. P05-06 detailed transaction rules remain open. The full privilege-question layout remains Phase 3 work.
