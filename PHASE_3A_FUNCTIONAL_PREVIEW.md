# RC1 Phase 3A functional preview

Phase 3A starts from the final Phase 2.5 tag, `rc1-phase2-5-final` at `4121766f4e44f264f5e20a36e193b4908623ab97`. The preview uses the same authoritative CommonJS engine and the existing standalone build. The feature branch has a separate publication boundary. The previous public Phase 2.5 checkpoint remains the owner-verified reference. [Phase 2 accuracy report](PHASE_2_ACCURACY_REPORT.md)

## Visible input traceability

The wizard and Applicant Overview use the same applicant controls. The Overview holds edits that introduce required follow-ups as a transaction, retains the last committed result, and restores all associated evidence on Escape or cancellation. The applicability helper reuses the engine decision plus the browser's optional structured-list and historical permit completion controls.

| Controlling evidence | Visible entry and scope | Validation or expected behavior | Browser coverage |
|---|---|---|---|
| Birth date and calculation date | About you. Advanced calculation date. All transactions. | Date-only parsing, chronology and P08 licensing anniversaries. | Existing acceptance, leap-day and edit flows in `phase25-browser.py`. |
| Active loss, type and classification, expected reinstatement, restricted privilege | Driving privilege. Suspension/revocation follow-ups and current restricted status. | Definitive applicable loss answers. Expected reinstatement stays conditional, restricted privilege stays separate from unrestricted restoration. | Existing Phase 2.5 return, reinstatement and reapplication flows. |
| Actual reinstatement, reason, overlapping nonchemical revocation | Driving privilege and Overview. Restoration date and type appear where applicable. | Actual evidence remains independent of projected restoration. Chronology and applicable overlapping-action answers use shared validation. | Existing historical and active-loss edits. |
| Current credential identity, printed issue and expiry, actual validity, applicable retesting/reapplication, ordinary renewal confirmation | Credential history and Overview. Applies to current, expired, returnable and renewable documents. | Validity and driving status remain separate from dates and transactions. Credential edits obtain reconfirmation before committing. | Existing acceptance plus Phase 3A atomic expiry and rollback fixture. |
| Prior credential type, issue and expiration; nondriver ID during loss; concurrent permit | Credential history when ID and prior credential are reported. | Shared chronology and distinct return, concurrent permit and reapplication paths. | Existing Phase 2.5 ID and chemical/nonchemical journeys. |
| Same-day actual issuance ordering, satisfied historical reapplication, DOR-confirmed out-of-state Full transfer | Conditional credential history controls, also in Overview. | Engine controls applicability. Completed examinations and projected dates remain separate from actual issuance. | Existing Phase 2.5 reapplication and same-day timeline, independent P06 fixtures. |
| Original qualifying permit date, permit history basis, established completion, supervised 40/10 hours | Permit history and Overview. Completion evidence is available when a prior Full License is known. | Validate qualifying dates, evidence basis and both training thresholds. Preserve independently supported adult routes. | Existing original-date edits, Phase 2.5 adult and expired-permit journeys. |
| Historical losses, actual and expected reinstatement, existing permit restoration, actual mandatory issuance date, expected reissuance | Conditional permit evidence. Historical loss editor distinguishes a restored permit from new issuance. | Validate applicable chronology, prevent stale loss dates and preserve interval treatment in the engine. | Existing historical loss editor applies, cancellation, and calendar/print checks. |
| Overall point-assessed traffic date and classification, separate nonalcoholic evidence | Driving record and Overview. Conditional nonalcoholic follow-ups. | Latest overall and nonalcoholic facts remain independent. Missing evidence scopes review to affected paths. | Existing P07 classification journey and Phase 3A renewal without changing the Full gate. |
| Latest alcohol controlling date or individually typed actions | Driving record offers a single date or optional action list. The Overview offers both routes after an applicable answer. | Qualifying actions use typed dates or DOR-recognized effective administrative dates. Disposition is per action. The engine selects the latest qualifying date. | Phase 3A visible three-action fixture and prior Phase 2.5 single-date edit. |
| Independent examination orders, affected transaction and credential, scope confirmation, components, component acceptance dates, overall acceptance, deadline and disposition | Optional examination-order editor in credential history and Overview. Supports multiple orders, including issuance and reapplication. | Uses the existing structured order schema. Unconfirmed scope or disposition remains applicant-specific review. General exam results and actual credential validity stay separate. | Phase 3A multiple orders, per-component dates, pending order, edit and cancellation; existing renewal, return and withdrawal regressions. |
| General written and skills results, earlier retest dates, intended credential and date | Additional exam evidence where applicable. | The engine evaluates the exam clock on the intended credential's issuance date. | Existing written/skills and intended-date edit paths. |

The examination editor also accepts a report that an independent order exists while its details are unavailable. It uses that aggregate answer when there is no structured order list or explicitly reported complete reapplication retest. An additional unidentified order alongside identified orders or a confirmed complete retest still requires confirmation of its transaction. The interface derives raw privilege status and the applicable permit issue date from the relevant visible facts. The alcohol editor omits incident identifiers because the controlling date does not depend on grouping. The order editor uses a generic reason required by the structured schema. Applicants can record actual disposition and acceptance without entering notice numbers or personal identifiers.

### Field count

The inventory counts 66 applicant-facing facts with 66 visible controls, including equivalent controls in repeatable editors. A logical fact counts once across wizard and Overview, and once per row type regardless of the number of rows. Different date controls for different alcohol action types represent one controlling-date fact. The count excludes manufactured reason text, incident identifiers, derived status and legacy input aliases.

| Category | Count | Input keys and structured facts |
|---|---:|---|
| Personal and planning | 4 | `dob`, `asof`, `intendedCredential`, `intendedIssuanceDate` |
| Record | 10 | `trafficHistory`, `trafficDate`, `trafficClassification`, `nonalcoholicTrafficHistory`, `nonalcoholicTrafficDate`, `alcoholHistory`, `alcoholDate`, and action type, disposition and controlling date |
| Privilege | 9 | `activeLoss`, `lossStatus`, `chemicalRefusal`, `independentNonchemicalRevocation`, `restoreDate`, `restorationReported`, `actualReinstatementDate`, `reinstatementFrom`, `restrictedPrivilegeCurrent` |
| Credential and application | 16 | `credential`, `credentialIssue`, `credentialExpiry`, `credentialValidity`, `credentialIssuedAfterReinstatement`, `ordinaryRenewalConfirmed`, `outstandingRetest`, `reapplicationRequired`, `reapplicationSatisfied`, `priorHeld`, `priorCredentialType`, `priorCredentialIssue`, `priorLicenseExpiry`, `nondriverIdDuringLoss`, `concurrentPermitValid`, `outOfStateFullConfirmed` |
| Permit and training | 14 | `permitHistoryBasis`, `originalPermitIssue`, `permitCompletion`, `permitCreditInterruption`, `permitActiveLossStart`, `permitActualLossStart`, `permitExpectedReissueDate`, `hours40`, `night10`, and historical loss type, start, actual restoration, reissue requirement and actual reissue date |
| Examinations | 13 | `writtenExamCompletedDate`, `writtenExamRetestOn`, `skillsExamCompletedDate`, `skillsExamRetestOn`, `independentExaminationOrder`, and order transaction, credential, scope confirmation, required components, component acceptance dates, overall acceptance date, deadline and disposition |

Historical interruption entry probes the engine's applicability with interruption set to Yes. This exposes the existing supported field when historical loss proof could matter without inventing a current loss or requiring duplicate restoration entry. Its requirements and holding date still come from the engine. Browser acceptance covers suspension restoration, overlapping mandatory reissuance, removing an order or loss row and cancelling a loss edit.

## Build and owner review

- `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html` contains the responsive shell, shared input adapters, local draft handling and result views.
- `gdl-engine/` contains the authoritative eligibility logic. `npm run build` synchronizes its embedded browser bundle and generates the CSP deployment artifact. Detailed styles remain in the HTML so the preview is portable.
- Run `python gdl-engine/tests/phase3a-browser.py` after installing `requirements-dev.txt` and Playwright Chromium. Set `GDL_TEST_HTML=deployment/index.html` to test the generated CSP artifact and `GDL_PHASE3_SCREENSHOTS` to an output directory to save synthetic desktop and mobile views. The fixture uses a controlled browser clock and fills visible controls. Its assertions inspect normalized facts and expected eligibility without loading applicant data into the public app.
- Open the standalone HTML from the working tree in your browser for manual review, or run `npm run build` and open `deployment/index.html` to review the CSP build. Run `node gdl-engine/tests/phase3a-scenarios.cjs --list` to see the 22 local synthetic cases. Pass an identifier such as `mandatory-reissue` to view the normalized facts, requirements, ordered transactions, validation, and expected/actual comparison. Pass `--all` to run all comparisons. The utility supplies a controlled clock only in its Node process.
- Representative results include an August 31, 2026 Intermediate date after restoration of the original permit, October 1 after mandatory new issuance on July 1, January 11, 2027 Full graduation through the adjusted deadline, and December 10, 2026 ordinary renewal while the independent Full traffic gate remains through September 4, 2027.
- Recommended detailed review order is questionnaire and Overview, milestone states and requirement panels, then timeline, calendar, print and visual polish.

D01–D10 are owner-approved for this initial preview. The palette, compact introduction, desktop workspace, credential rows, milestone cards, atomic edits, optional calendar, structured evidence, print and existing vanilla architecture are represented. Formal accessibility conformance, other browsers and physical-device acceptance remain for later verification.

## Verification

- 240 regression tests passed in each of America/Chicago, UTC and America/Los_Angeles. All seven exact private reapplication checks passed locally.
- The 44,400-scenario audit found zero calculation or presentation parity mismatches and zero exceptions. The engine and generated browser bundle match the protected Phase 2.5 baseline.
- The standalone build and CSP deployment output reproduced across successive builds. Chromium passed the Phase 3A structured-evidence, atomic-edit, one-page ordinary PDF, multi-page complex PDF and responsive journeys. The retained Phase 2.5 acceptance suite passed theme, Focus Mode and PDF checks. The Phase 3A fixture observed only the intercepted test navigation, no applicant storage and no session storage.

### Protected calculation hashes

SHA-256 values recorded on the clean `5c09711` development checkout before the follow-up. Git confirmed an exact match against `rc1-phase2-5-final` for the engine tree outside tests.

```text
08b6e836fe47e86a7cd23b0c3c026fbabb924dfd314aae2805ed302bc2414ea0  applicant-facts.js
9323602791ea8a0b48fc39fb49a8a1ad681b55b172f0553bba6ee01ea6353a39  applicant-status.js
95a3f128bcf06b9f2db671fdd33892d1fa30668de8556b9803478ea8ca8fd481  credential-return.js
a117a44db2f7e6e963cef1495811d2873bbff44631e0b7d99b414f1ace00a451  early-graduation.js
440277409bcab01ad0865926c0a72eab4cfe09039abd37cd8878e054de76df07  eligibility-presentation.js
30c59ae5981f674f654dca5e156b18f82e2eca00fe04f318fd607e2194a8ffd6  examination-results.js
c341471d039c353b127689243809e317c8544bf9116c420f6fe6071636d27c16  gdl-engine-v2.browser.js
48cf0a1c2c69466f9d6b89a4bb9191cbc4d18501dd5926402206289ee1331b34  gdl-engine-v2.js
b862c3f72784a31ab5702c05d99b9049684c46ef786fdfeb0a4799caed85fecd  gdl-engine.js
92a4d050a2a9ad460db1ae362f06b3a9f45775e9ceca55137d6618f70ed404fa  input-validation.js
f0ee62c2a4b9bc8e0c5d64b9a21f49ba528b272091825a127a31e2d6341dee62  ordinary-renewal.js
f89339ba31eca30d07c69a97dd91815bf0f9529e5e28ee6a0ad6828d93337677  record-evidence.js
abc56e015d226fa534f2dd8bd977d4636905a24c9707b3aa9e4762ad5f7cadbb  rule-catalog.js
```
