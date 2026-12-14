# Missouri GDL Calculator RC1

[UX01 local preview and acceptance instructions](UX01_ACCEPTANCE.md) are available on `phase-3-design`.

Independent Missouri GDL eligibility calculator. Release Candidate 1 continues development from the audited Full RC7.2 baseline. Production release remains on hold. See the [milestone log](PLANS.md) and [eligibility decision table](ELIGIBILITY_DECISIONS.md).

For Phase 3A owner review on `phase-3-design`, open the standalone HTML file locally and use the [functional preview and synthetic scenario guide](PHASE_3A_FUNCTIONAL_PREVIEW.md). The public RC1 preview serves the protected Phase 2.5 checkpoint. Phase 2.5 owner acceptance remains pending.

## Development preview

- [Public repository](https://github.com/djhile/missouri-gdl-calculator) and [Pages preview](https://djhile.github.io/missouri-gdl-calculator/).
- The Phase 2.5 development preview identifies RC1 on screen, in Focus Mode, and in printed reports. It includes the confirmed functional integration and retains explicit review states for unresolved policy.
- The build records its Git commit in the generated page. The Pages workflow compares the live HTTPS document hash with the verified artifact, including the embedded engine. The [previous public RC1 checkpoint](https://github.com/djhile/missouri-gdl-calculator/tree/rc1-preview-before-phase25) is tagged for rollback through the normal reviewed release workflow.
- Pushes and pull requests run tests and validate the reproducible build. A successful push to `main` deploys only `index.html`, followed by an HTTPS browser smoke test. See [workflow status](https://github.com/djhile/missouri-gdl-calculator/actions/workflows/preview.yml).
- `npm run build` produces `deployment/index.html` with a script-hash Content Security Policy and a no-referrer policy in HTML. The workflow uploads only that entry point. GitHub Pages does not apply the generated custom response-header manifests. In particular, the HTML policy cannot enforce `frame-ancestors` or replace response headers such as `Permissions-Policy`.
- The calculator requires no server for applicant inputs. The only persistent setting in the application is the theme preference. Raw records and audit captures remain local. Public fixtures use synthetic dates. The browser smoke test checks for unexpected requests through its questionnaire and edit flows.

Use a feature branch and open a pull request. Check the regression suite, bundle regeneration and browser results before merging. To roll back a preview change, revert it on a branch and merge after the same checks. `rc1-baseline` identifies the reviewed source import.

## Getting started (Windows or other local desktop)

1. Extract this archive to a project folder. Install Git, Node.js 22+ and Python 3 (Python is needed for the build/deployment and browser/oracle tests). On Windows ensure `python` resolves to Python 3; use `py -3` manually if needed or configure the command in your environment.
2. Open this folder in Codex or your editor. The original ZIP is the audited baseline for comparison.
3. Run `npm test`. The original handoff contains 66 tests and RC1 contains 77. Use `node gdl-engine/build-browser-bundle.js` to regenerate the standalone HTML and browser bundle.
4. For browser tests: `python -m pip install -r requirements-dev.txt` and `python -m playwright install chromium`. Use a virtual environment if preferred. Optionally set `CHROMIUM_PATH` to an existing Chromium binary. `npm run test:browser:reapplication` and `npm run test:browser:acceptance` exercise the current full application. Other browser tests are in `gdl-engine/tests/` and can be invoked with Python. The deployment security test normally serves local HTTP; `--offline` checks only a subset of CSP. Neither establishes staging security. Some historic suites may require further environment setup. Inspect any failures rather than weakening tests.
5. Run `npm run audit:matrix` (JSON output), `npm run audit:calendar`, and `npm run audit:ui`. The audit probes intentionally expose known issues; a flag is not necessarily a confirmed legal defect. Archived evidence lives in `evidence/`.
6. Open `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html` in a browser for a local preview.

## Code map

- P08 applies the owner-confirmed February 29 and March 1 licensing anniversary convention to age thresholds, exemptions and early Full graduation. [Decision register](ELIGIBILITY_DECISIONS.md#p08-resolved-by-project-owner-confirmation) · [Birthday regression fixtures](gdl-engine/tests/p08-licensing-birthday.test.js)

- The owner resolved P01 through P08 within the confirmed project scope. See the [final accuracy report and regression matrix](PHASE_2_ACCURACY_REPORT.md). The live preview remains on the separately authorized P06 checkpoint.
- P07 uses established administrative effective dates, conviction dates and DOR-confirmed controlling dates. It preserves independent eligibility while material record questions remain in review. [Decision register](ELIGIBILITY_DECISIONS.md#p07-substantially-resolved-by-project-owner-confirmation) · [P07 regression fixtures](gdl-engine/tests/p07-record-lookbacks.test.js)

- P06 supports early Full graduation from a valid or ordinarily renewable Intermediate and confirmed same-day issuance, reapplication and return sequences. Direct graduation is available through the inclusive adjusted renewal deadline. [Decision register](ELIGIBILITY_DECISIONS.md#p06-resolved-within-the-confirmed-scope) · [Independent regression fixtures](gdl-engine/tests/p06-early-graduation.test.js)

- The Phase 2.5 continuation branch applies all ten original P04 decisions. Holding credit is cumulative and overlapping suspension and revocation days count once as excluded days. Review stays open for material restoration or resumption timing and direct graduation when holding completes during expiration without reissuance. [Decision register](ELIGIBILITY_DECISIONS.md) · [P04 regressions](gdl-engine/tests/p04-privilege-loss.test.js)
- The Phase 2.5 continuation branch implements owner-confirmed P03. Intermediate issuance at ages 18–20 does not require prior permit issuance, the 182-day hold, or the 40/10-hour training thresholds. The engine compares prospective issuance pathways using each candidate date and retains applicable record, examination and reinstatement gates. See the [decision register](ELIGIBILITY_DECISIONS.md) and [question applicability matrix](QUESTION_APPLICABILITY.md).
- [Phase 2.5 question applicability](QUESTION_APPLICABILITY.md) and [integration plan](PHASE_2_PLAN.md) describe the functional integration in the draft branch. The live development preview continues to serve main.
- With Python Playwright and Chromium available, run `python gdl-engine/tests/phase25-browser.py` for visible-control transaction journeys, responsive checks, and the public synthetic reapplication. CI also runs the existing questionnaire and print tests.
- `AGENTS.md`: durable coding instructions and owner-confirmed policy guardrails.
- `PLANS.md`: phased corrective plan and progress log.
- `Missouri_GDL_RC72_Accuracy_and_UX_Audit.md`: current prioritized audit (read first).
- `gdl-engine/`: authoritative modular calculation engine, input validation, provenance catalog, generated browser bundle, build scripts and tests.
- The original archive and raw evidence are retained in the local workspace. The published audit and blueprint contain edited historical summaries.
- `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html`: full standalone HTML, including the generated engine and presentation logic.
- `ELIGIBILITY_DECISIONS.md`: sourced rules, expected outcomes, fixture references and open policy questions.
- Root blueprint, release notes, acceptance checklist: historical development context; latest audit and `PLANS.md` take precedence on schedule.

## Archived RC7.2 baseline integrity
The Full RC7.2 HTML in `Missouri_GDL_Codex_Handoff.zip` has SHA-256 `99b44938bc0a89dc3dcd3bef49ef5145d0222de00e81aee36777258beff7ddda`. Archived audit evidence describes that baseline. Current RC1 verification is recorded in `PLANS.md`.
