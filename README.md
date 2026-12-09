# Missouri GDL Calculator RC1

Independent Missouri GDL eligibility calculator. Release Candidate 1 continues development from the audited Full RC7.2 baseline. Production release and major visual changes remain on hold. See the [milestone log](PLANS.md) and [eligibility decision table](ELIGIBILITY_DECISIONS.md).

## Getting started (Windows or other local desktop)

1. Extract this archive to a project folder. Install Git, Node.js 22+ and Python 3 (Python is needed for the build/deployment and browser/oracle tests). On Windows ensure `python` resolves to Python 3; use `py -3` manually if needed or configure the command in your environment.
2. Open this folder in Codex or your editor. The original ZIP is the audited baseline for comparison.
3. Run `npm test`. The original handoff contains 66 tests and RC1 contains 77. Use `node gdl-engine/build-browser-bundle.js` to regenerate the standalone HTML and browser bundle.
4. For browser tests: `python -m pip install -r requirements-dev.txt` and `python -m playwright install chromium`. Use a virtual environment if preferred. Optionally set `CHROMIUM_PATH` to an existing Chromium binary. `npm run test:browser:john` and `npm run test:browser:acceptance` exercise the current full application. Other browser tests are in `gdl-engine/tests/` and can be invoked with Python. The deployment security test normally serves local HTTP; `--offline` checks only a subset of CSP. Neither establishes staging security. Some historic suites may require further environment setup. Inspect any failures rather than weakening tests.
5. Run `npm run audit:matrix` (JSON output), `npm run audit:calendar`, and `npm run audit:ui`. The audit probes intentionally expose known issues; a flag is not necessarily a confirmed legal defect. Archived evidence lives in `evidence/`.
6. Open `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html` in a browser for a local preview.

## Code map
- `AGENTS.md`: durable coding instructions and owner-confirmed policy guardrails.
- `PLANS.md`: phased corrective plan and progress log.
- `Missouri_GDL_RC72_Accuracy_and_UX_Audit.md`: current prioritized audit (read first).
- `gdl-engine/`: authoritative modular calculation engine, input validation, provenance catalog, generated browser bundle, build scripts and tests.
- `evidence/`: frozen audit results plus fresh handoff checks.
- `Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html`: full standalone HTML, including the generated engine and presentation logic.
- `ELIGIBILITY_DECISIONS.md`: sourced rules, expected outcomes, fixture references and open policy questions.
- Root blueprint, release notes, acceptance checklist: historical development context; latest audit and `PLANS.md` take precedence on schedule.

## Archived RC7.2 baseline integrity
The Full RC7.2 HTML in `Missouri_GDL_Codex_Handoff.zip` has SHA-256 `99b44938bc0a89dc3dcd3bef49ef5145d0222de00e81aee36777258beff7ddda`. Archived audit evidence describes that baseline. Current RC1 verification is recorded in `PLANS.md`.
