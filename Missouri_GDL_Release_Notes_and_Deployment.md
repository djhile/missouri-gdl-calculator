# Missouri GDL Eligibility Calculator — Release Candidate 2

**Build:** 2026-12-08 • **Status:** Ready for controlled user acceptance testing; not approved for unrestricted public deployment.

## Release summary

- Responsive milestone cards and editable Applicant Overview; explicit applicable answers; inline traffic/alcohol follow-ups.
- Print/Save PDF report uses current answers, includes applicable credential history, projections, timing gates, examinations, and official references. Incomplete records print an incomplete-answer report without stale milestones.
- Requirement sources are linked to the catalog and distinguish statute, regulation, published DOR guidance, project-owner-reported DOR interpretation, and product guardrails.
- Future timing requirements are labeled as expected by the projected date rather than already complete. Conditional Intermediate dates are preserved; the Full License classification is based on the projected issuance date.
- Stale non-applicable credential history, expiration dates, reinstatement dates, permit progress, and reported event dates are excluded at the engine boundary. ISO date strings are normalized for the structured engine. Explicit credential selection applies at every age, including Nondriver ID holders under 15.
- Permit holding and supervised driving hours are requirements for Intermediate graduation, not initial Permit issuance. Full License age checklist aligns to the baseline 30-day graduation window.
- Both adult-pathway policy questions were resolved by the project owner on December 8, 2026 and implemented in the engine, intake, checklist and print report. The two confirmations are recorded as project-owner-confirmed interpretations, not newly discovered statutory text.
- Added deterministic browser bundle build and portable test paths.

## Validation performed

- 52 automated Node tests; 52 passing. Tests include preserved DOR-confirmed examples, conditional hours, overlapping gates, chemical and nonchemical revocation, expiration, irrelevant data isolation and valid rule reference IDs.
- Chromium browser smoke checks at 1200px and 390px and release workflow at 390px. Complex nonchemical revocation projection, inline question follow-ups, clearing stale dates, print summary, source links, and no uncaught browser errors tested. The dedicated adult-exemption browser suite also verifies both policy cases, exemption labels, intake skipping and print content.
- One complex synthetic applicant report rendered to PDF and verified to contain one Letter-size page and expected extracted text. Not a guarantee for every browser, paper size or unusually long combination of facts.
- These tests verify implemented assumptions, not independent legal correctness. No formal WCAG audit, Safari/Firefox/Edge coverage, or physical-device testing yet.

## Policy confirmations — resolved December 8, 2026

1. **Age 18–20 direct Full License:** The project owner confirmed that an otherwise qualified first-time adult applicant with clear applicable lookbacks need not first obtain an Instruction Permit or Intermediate License. The calculator marks unnecessary stages not applicable, preserves the required examinations and ordinary licensing requirements, and retains the 18–20 Intermediate pathway where applicable lookbacks remain outstanding.
2. **Age 21 exemption:** The project owner confirmed that all GDL requirements, including both traffic and alcohol lookbacks, cease on the 21st birthday. For the example DOB 2006-06-21 and alcohol event 2026-11-02, the Full License date is 2027-06-21 (assuming all non-GDL requirements are satisfied). The combined GDL gate is capped at age 21, never the reinstatement date. Separate reinstatement, testing, documentation, fees and independent record restrictions still apply.
3. **Intake application:** If the applicant is already 21 on the calculation date, GDL event history is not required and stale event fields are ignored, not interpreted as No. A permit holder who qualifies for the direct adult pathway is not required to answer supervised-hour questions. Under-21 applicants continue to answer history questions to assess the applicable pathways and lookbacks. Existing valid credential history remains available.

The two specific policy gates in RC1 are closed based on the owner's answers. This is not an independent DOR signoff of the entire application.

Official references reviewed December 8, 2026:
- https://revisor.mo.gov/main/OneSection.aspx?section=302.178 — current text and subsections (6)–(8).
- https://revisor.mo.gov/main/OneSection.aspx?section=302.177 — six-year-license route.
- https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html — published requirements.
- https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html — age-21 FAQ.
- https://dor.mo.gov/driver-license/revocation-reinstatement/reinstatement-requirements.html — reinstatement requirements.

Other release limitations: project scope is ordinary Missouri noncommercial GDL applicants and reported Missouri credential histories; uncommon record classifications and out-of-state credential exceptions are not fully modeled. Confirm current law and exact DOR operational requirements before public reliance. The project does not query the DOR record or establish actual driving privileges. The 184-day expiration implementation and regulation details should receive final policy signoff. This build is not an official government service.

## Run locally

Open `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html` in a modern browser. The calculator's engine, styles and markup are embedded; no server/API credentials are needed. Official source links require Internet access. Do not enter real applicant details into test logs, screenshots or shared bug reports.

## Rebuild and test

From the extracted project root, using Node.js 18+:

```sh
node gdl-engine/build-browser-bundle.js
node --test gdl-engine/tests/*.test.js
```

The build regenerates the browser module from CommonJS source and replaces the previous embedded bundle in the HTML. Keep both synchronized. Browser smoke checks require Python, Playwright, Chromium and (for the print check) Poppler's `pdfinfo` and `pdftotext`. Set `CHROMIUM_PATH` to the actual executable if needed:

```sh
python gdl-engine/tests/browser-smoke.py
python gdl-engine/tests/release-browser.py
python gdl-engine/tests/adult-exemptions-browser.py
```

## Deployment preparation

1. Review the recorded policy confirmations and the new regression suite; the two RC1 policy questions are resolved.
2. Re-run the unit and browser suite and review the release notes. Perform physical iOS/Android tests and modern Safari/Firefox/Edge tests. Test keyboard-only and screen reader operation, focus order, zoom at 200%, contrast, errors and print layout.
3. For controlled acceptance testing, copy the self-contained HTML to an HTTPS static hosting location as `index.html` (for example a staging site); keep the ZIP and backups separately. No external account has been connected and no site has been deployed.
4. Verify that the host does not inject tracking scripts or capture applicant data. Establish a privacy notice appropriate to the actual hosting environment, a maintainer contact, accessibility statement, policy update ownership, and official DOR links. Avoid government-affiliation claims.
5. Obtain project-owner/DOR policy review, accessibility/QA signoff, and approval of the target domain before opening public access.
6. Retain the prior HTML as rollback. Version releases and record source review dates and regression test outcomes.

## Next milestone

Controlled acceptance testing and release signoff. Both adult-policy questions are resolved and tested. Physical iOS/Android testing, non-Chromium cross-browser testing, full accessibility review and approval of the production hosting target remain. The runtime has Chromium only. No production deployment or approval has been represented as complete.

## RC3 — Missouri GDL visual overhaul
New branding and DOR-focused guidance, visible dashboard, dated timeline and calendar with navigation, responsive credential selector, Focus Mode, and dark/light theme. Official resources: https://dor.mo.gov/driver-license/issuance/graduated-driver-license/details.html and https://dor.mo.gov/faq/driver-license/graduated-driver-license-law.html . No eligibility engine changes. The calendar is a planning visualization, not a reservation or official issuance date. Local storage is optional for theme preference; no applicant information is stored by this feature. Chromium acceptance checks passed; physical device and cross-browser review remain outstanding. Rollback: Missouri_GDL_Pre_Visual_Overhaul_Backup.html.

## Release Candidate 4 — December 8, 2026

- Owner-confirmed timing correction: all applicable six- and twelve-month GDL lookbacks use calendar-month addition (clamped at month end), then one additional calendar day. The engine, strict validation, structured requirements, calendar and print outputs share this rule. Age-21 exemption, birthday gates, reinstatement dates and 182-day permit holding period remain unchanged.
- Removed hamburger menu and separate appearance toolbar. Compact Focus and sun/moon theme switches are in a persistent top navigation, including mobile and Focus Mode. Changed shell overflow from hidden to clip to preserve sticky positioning.
- Stage-first timeline displays completed, current, projected, exempt and blocked milestones. Known current credential issue dates are used; missing historical dates are explicitly identified, not invented. Additional controlling dates remain available below the stages and in the calendar.
- Updated expected regression dates and added explicit month-end/leap-year test. 53/53 Node tests and all four Chromium suites passed; one-page Letter print confirmed. Physical-device, Firefox/Safari/Edge, formal accessibility review and production hosting remain outstanding.
- Next milestone: consolidate redundant dashboard and legacy results presentation, refine calendar interactions and mobile spacing, complete accessibility and cross-browser acceptance before deployment.

## Release Candidate 5 — dashboard cohesion and accessible planning interactions

- Applicant Overview retains the reported age and privilege status; dashboard metrics now focus on next credential and projected date. Added direct section navigation.
- Calendar event days are keyboard-operable buttons with selection state, day-specific event details, same-day event grouping, and a return to month summary. Timeline stage links and calendar stage events open the corresponding existing credential details. Calendar browsing state is preserved across equivalent valid recalculations; incomplete inputs clear stale projections.
- Added a skip-to-calculator link, corrected hidden backing-select tab order (editable overview clones remain accessible), improved dark focus contrast and calendar controls, and tightened mobile dashboard spacing. Corrected a legacy global button selector that conflicted with new link styles and the compact theme switch.
- Calculation module is byte-for-byte identical to RC4; 53/53 Node tests pass. Five Chromium suites pass, including new planning/accessibility interaction regression at 320, 390, 768 and 1200 CSS pixels. This is not a full accessibility audit or physical-device test.
- Run the added test with `python gdl-engine/tests/planning-accessibility-browser.py`; visual dashboard suite: `python gdl-engine/tests/visual-dashboard-browser.py`. Rollback: `Missouri_GDL_Pre_RC5_Backup.html`.
- Remaining work: targeted legacy CSS/markup consolidation and final UI consistency review; formal contrast/assistive technology checks, non-Chromium and physical-device acceptance, policy/QA signoff, approved hosting and deployment. No public deployment performed.

## Release Candidate 6 — targeted cleanup and acceptance preparation
- Retired the hidden duplicate results renderer and 43 obsolete CSS rules. Useful conditional explanations are visible on the dashboard; incomplete applicant fields remain unanswered instead of displaying defaults.
- Added inline questionnaire validation, input/error focus and next/back heading focus. Improved legacy light/dark control and resource colors, calendar events and required-field styling.
- Embedded eligibility engine unchanged from RC5. 53/53 Node tests and seven Chromium browser suites passed, including targeted contrast and questionnaire focus tests. The contrast sample excludes gradients, transparent surfaces and disabled controls; it is not a full accessibility audit.
- Rollback: Missouri_GDL_Pre_RC6_Backup.html. Acceptance gates: Missouri_GDL_Production_Acceptance_Checklist.md. Non-Chromium browsers, physical devices, formal accessibility and owner/hosting signoff remain outstanding. No public deployment performed.

## Release Candidate 7 — final acceptance and deployment preparation (December 8, 2026)

- Added strict calendar-date parsing at both engine input boundaries. Invalid dates such as February 30 now return validation errors rather than rolling into March. Established eligibility rules and lookback calculations are unchanged.
- Corrected Applicant Overview edit visibility, validation and reset behavior discovered during an actual questionnaire workflow. Start Over clears edit state and previous results; new applicable fields must be completed before a new projection is shown.
- 59/59 portable Node tests passed, including exact six- and twelve-month lookback boundaries, age 15, 184/185-day expiration threshold, age-21 reinstatement independence, and invalid dates. Seven existing Chromium suites and the new actual-questionnaire suite passed. Targeted offline CSP/storage-blocked checks passed. No network requests or uncaught errors were observed during the tested questionnaire flows. These tests are not a comprehensive security or accessibility audit.
- Added an independent-resource privacy notice: answers are processed locally in the calculator; only the optional appearance preference is persisted by the application. Hosting logs and third-party resource links are governed by the selected host and external sites.
- `deployment/index.html` is the exact release HTML. `deployment/security-headers.json` documents a proposed restrictive HTTP response-header policy, and `deployment/_headers` is a compatible-static-host configuration example. Configure these on the selected host; do not assume a host will apply `_headers`. The application uses two exact script hashes and permits its existing inline styles. Rebuild after any HTML edit with `python gdl-engine/build-deployment.py` (after rebuilding the embedded engine, if changed). Never upload the source/backup/test ZIP as the public site.
- Local HTTP navigation is blocked in this environment; full HTTP header verification is therefore pending. The offline test applies the supported meta-CSP subset, not HTTP headers or frame-ancestor enforcement. On an authorized staging site verify actual headers, HTTPS, permissions, caching, external links, no tracking injection, and applicant workflows. Run `python gdl-engine/tests/deployment-security-browser.py` in a local environment allowing HTTP navigation or `--offline` for the limited check.
- Rollback: `Missouri_GDL_Pre_RC7_Backup.html`. Retain source, test evidence, versioned deployment artifacts and hashes outside the public web root. The acceptance checklist remains the release gate. No public site has been deployed and no new policy interpretation has been introduced.

## RC7.1 — Static reset and print actions
- Owner-requested presentation adjustment: Start Over and Print / Save PDF remain in normal document flow immediately below the credential roadmap. Removed sticky positioning, bottom offsets, backdrop blur and floating shadow. The top navigation remains sticky, including on mobile. Both embedded scripts are unchanged from RC7.
- All 59 automated engine tests passed. New Chromium layout test passed at 320, 390, 768 and 1200 px: actions scroll with the document, remain below the roadmap, and retain enabled controls. Existing screenshots are RC7 references, not newly captured RC7.1 previews. Rebuilt deployment package. Remaining RC7 acceptance gates are unchanged.

## RC7.2 — Prior Full License reapplication correction (2026-12-08)

- A former Full License is no longer treated as permanently satisfying the Intermediate milestone when a new license application and retesting are required. Reevaluate the applicable six-month traffic and twelve-month alcohol lookbacks, including the next-day rule, while preserving completed permit history.
- Covers the reported Nondriver ID replacement pathway, nonchemical revocation, and the existing more-than-184-days expiration retest trigger. Nondriver ID issuance does not itself indicate privilege loss. A valid current Full License and chemical revocation without a separate retest trigger retain prior completion status. Adult exemptions remain unchanged.
The regression covers established permit completion, a former Full License, a later Nondriver ID and a point-assessed conviction. The public fixture uses synthetic dates. The original audit remains local.
- Both Lite and full HTML embed the identical regenerated engine. 66/66 automated tests passed; targeted Chromium card/timeline/print checks passed for both editions. Browser checks populate applicant fields programmatically; not a new full end-to-end or cross-browser acceptance audit. Remaining production acceptance gates unchanged.
