# UX01 simplified intake and projections

## UX01-R2

Standard Mode puts the applicant information strip above the primary workspace and places Quick Entry below it. Focus Mode promotes Quick Entry next to Live Eligibility Summary. Both presentations move the existing controls and keep a single calculation input. Applicant Overview retains its existing targeted edit and cancellation flow.

The compact Standard Mode grid can stay open while Guided is active. It mirrors applicable personal and credential fields through the existing answer setters. **Open all Quick Entry fields** switches to the complete entry form. Focus Mode opens that form immediately. The supplied desktop concept guides the compact navigation, aligned cards and side-by-side eligibility summary.

Quick Entry uses compact labels, native selects and the same applicable dates as Guided. The advanced calculation date follows date of birth. Guided uses Yes and No buttons for the enforcement-contact follow-up. The browser accepts Tab from the Quick Entry credential selection to its newly revealed issue date.

Current loss records carry an effective start and a projected reinstatement date. Previous periods carry an effective start and an actual reinstatement date. Initial periods carry forward into Driving History. Additional periods use stable editor identifiers and share the authoritative `drivingLossPeriods` adapter. The engine checks duplicates and chronology and routes periods into the existing transaction and permit-holding calculations. Chemical refusal uses the reported effective start for alcohol evidence. Credential validity and exceptional transaction evidence can still require confirmation.

### R2 acceptance checklist

- [x] Recovery preserved the original UX01 candidate and retained a local recovery reference.
- [x] Guided screens, progressive applicant information, Standard Mode Quick Entry and the Focus Mode workspace have been implemented.
- [x] Initial history carry-forward, repeatable historical entry, duplicate detection and overlap calculation have been implemented.
- [x] Automated scenarios exercise dates, later Full License issuance and unresolved earlier standard revocation.
- [ ] Confirm all applicable public evidence combinations, especially older mandatory permit reissues and same-day issuance sequencing.
- [ ] Complete manual keyboard and assistive-technology acceptance of the shared workspaces.
- [ ] Complete manual owner acceptance.

### R2 regression commands

The Windows checkout ran the package test equivalent, `node --test gdl-engine/tests/*.test.js`, with the file list expanded in PowerShell and VS Code's Electron configured as Node. All 248 tests passed in America/Chicago, UTC and America/Los_Angeles, up from 245 at recovery. The ignored local reapplication runner passed all seven checks. The local build ran `node gdl-engine/build-browser-bundle.js` and `python gdl-engine/build-deployment.py` twice and produced identical deployment output.

Authorized for development on `phase-3-design` under draft PR #6. The starting checkpoint is `b4af64f8c1ad119c39b39531fa84aa10f26f475a`. The published Phase 2.5 baseline is `4121766f4e44f264f5e20a36e193b4908623ab97`.

The [Phase 3A hash inventory](PHASE_3A_FUNCTIONAL_PREVIEW.md#protected-calculation-hashes) anchors the calculation files at the protected baseline. Changes to input validation, normalized applicant facts, the calculation engine and its structured adapter are restricted to the documented projection and intake evidence paths.

## Evidence classification

| Area | Primary and conditional public facts | Derived, advanced, unverified or deferred |
|---|---|---|
| Personal and planning | Date of birth | The calculation date is editable in Overview. Licensing anniversaries, current age and age-eligible credential choices use the engine. Intended credential and issuance date remain available through structured inputs. |
| Record | Two history questions, latest overall conviction, applicable classification and earlier nonalcoholic conviction, latest qualifying alcohol date, and confirmation of previously reported qualifying actions | Confirmed qualifying conviction and administrative effective dates can supply the alcohol gate. Public intake collects a single additional date when needed. Structured multiple actions and per-action dispositions remain supported internally. |
| Privilege | No, Suspended or Revoked, applicable effective and reinstatement dates, previous periods and chemical refusal classification | The chronological evidence supports independent revocation obligations. Dedicated restricted-privilege intake remains internal. |
| Credential | Current and materially relevant prior identity and printed dates, validity and application evidence where necessary, confirmed transfer and qualifying out-of-state evidence | The engine determines expiration, timely renewal, current validity and actual issuance where supported. A printed expiration date alone cannot establish validity. |
| Permit | Original qualifying issue date or accepted credit, applicable loss periods and material reissue dates | Holding completion and issuance order derive from evidence. Self-reported holding completion is internal evidence. The 40/10 thresholds appear as unverified prerequisites in the projected path. |
| Examinations | Applicable factual reapplication evidence | Routine completion and dates, early retest dates, independent orders and all order components, scope, dispositions and acceptance dates are supported internally. The public roadmap explains unverified examinations. |

This classification supersedes the Phase 3A requirement to expose all 66 facts. Older browser fixtures describe the Phase 3A intake. The unchanged full-evidence engine suites and scenario catalog continue to cover structured evidence.

## Authoritative contract

`projectionMode: true` lets the existing engine project issuance when date gates are established and training is unverified. It preserves explicit No and the original full-evidence validator and calculation. The engine neither writes Yes nor constructs an exam result. Public issuance dates use a conditional state, and training requirements stay pending. Confirmed existing validity and documented renewal or return remain separate.

In projection mode, the engine also validates the selected Full License age band against the actual issue date, accepts materially relevant historical Intermediate evidence for an applicant who already holds Full before 18, and keeps uncertain suspension classification from establishing return or interrupted holding credit. A reported restricted privilege in lieu of suspension follows the expected full reinstatement timeline without qualifying as ordinary credential validity or a confirmed return.

## Local owner review

Open the standalone HTML from this branch, or run `npm run build` and open `deployment/index.html` to review the generated CSP artifact. Run `python gdl-engine/tests/ux01-browser.py` to replay synthetic visible journeys with Playwright. Set `GDL_UX01_SCREENSHOTS` to a local ignored output directory for captures. The 22 full-evidence cases remain selectable with `node gdl-engine/tests/phase3a-scenarios.cjs --list`.

Review date of birth, current credential, privilege and history, then the combined record screen when applicable. Compare the same answers in Overview, the milestone cards and print. Use the Phase 3A visual suites from the protected development checkout for historical coverage of the now-hidden public controls.

## Verification and limitations

- All 245 automated regressions passed in America/Chicago, UTC and America/Los_Angeles. The seven private reapplication checks and 22 published synthetic scenarios passed. The 44,400-case legacy audit passed calculation and presentation parity with no exceptions. The full-evidence baseline stays in the suite.
- Chromium covers the four-screen journey, skipped record step at age 21, age filtering, projected training, confirmed alcohol-date reuse, atomic cancellation, and retained loss evidence after Skip. The reproducible build, development notice, PDF output, keyboard focus and tested privacy boundaries are covered by the UX01 browser and preview-notice suites.
- The public interface uses confirmed qualifying dates supplied by the applicant. It has no live DOR verification. A usable projection can remain conditional for missing credential validity, actual reinstatement or additional evidence. The complete owner acceptance matrix still needs a separate manual pass across all listed combinations.
