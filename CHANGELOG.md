# Changelog

## Phase 2 development branch

- Added a normalized applicant facts contract that separates privilege, document validity, permit history, and reported retest obligations. Four new checks cover independent evidence, unknown and invalid answers, and Node/browser consistency. The RC1 projection continues to use its existing rules.

## RC1

- Imported the locally verified Phase 1 baseline as `rc1-baseline`, with a synthetic public reapplication fixture and the exact applicant scenario retained locally.
- Added the RC1 development-preview notice, reproducible Pages build, and GitHub Actions verification for the HTTPS preview. The workflow publishes only the standalone calculator entry point after regression, build and browser checks.
- No eligibility rules changed for the GitHub integration. See [PLANS.md](PLANS.md) for calculations, test results and policy questions.
