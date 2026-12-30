# Test Execution Report

All numbers below come from real runs of this repository. No result was edited by hand.

| Item | Value |
|---|---|
| Date | 2026-11-30 |
| Environment | Local ParaBank-compatible test bank (`app/`), started by Playwright `webServer` |
| Runtime | Linux container, Node.js v22.23.5, Playwright 1.63.0, Chromium (headless), 2 CPU |
| Command | `npm ci && CI=1 npm test` (same as the GitHub Actions job) |
| Target | `http://localhost:3000/parabank/` |

## 1. Final run – summary

| Project | Tests | Passed | Failed | Flaky | Skipped |
|---|---|---|---|---|---|
| unit | 10 | 10 | 0 | 0 | 0 |
| api | 10 | 10 | 0 | 0 | 0 |
| ui | 15 | 15 | 0 | 0 | 0 |
| **Total** | **35** | **35** | **0** | **0** | **0** |

Duration: about 15–17 s per full run. JUnit (`reports/junit.xml`) reported `tests=35 failures=0 skipped=0 errors=0`.

![HTML report](images/html-report.png)

## 2. Stability check

`npx playwright test --repeat-each=3 --workers=4` ran **105 tests (35 × 3), and all 105 passed**, with 4 parallel workers. Because every test creates its own customer, tests do not interfere with each other even when they run at the same time.

## 3. Mutation checks – can the tests actually catch bugs?

The local bank was written alongside the tests, so a green run alone proves little. To check the tests themselves, we **deliberately broke the application** (one change at a time), ran the suite, and then restored the code.

| # | Mutation (deliberate bug) | Tests that failed | Verdict |
|---|---|---|---|
| M1 | `hasSufficientFunds()` always returns `true` (overdraft allowed) | UT-08, UT-09, API-07, API-08, UI-10 (5 failed, 30 passed) | ✅ Caught at unit, API and UI level |
| M2 | Server-side Idempotency-Key check disabled | API-10 (1 failed, 24 passed) | ✅ Caught |
| M3 | M2 **plus** the browser double-submit guard removed | UI-15 (1 failed, 14 passed) | ✅ Caught |
| M4 | Only the browser guard removed (server check still on) | UI-15 passed | ✅ Expected: the server layer alone still prevents the double charge (defence in depth) |

Example artefact from M1: Playwright automatically saved this screenshot, plus a trace and a video. The app showed "Transfer Complete!" for **$900.01** from an account that held **$900.00**, and the test failed as it should.

![Failure screenshot from mutation M1](images/failure-screenshot-mutation-M1.png)

## 4. Failures during development and their triage

| Run | Failure | Classification | Action |
|---|---|---|---|
| First API run | API-03 expected 401 and got 200 | **Framework defect (FW-01)**: the request context already had a session from registration | Test fixed (fresh anonymous context), see `defects-and-findings.md` |
| Unit, UI, other API tests | None on first execution | – | Mutation checks (§3) were added to show the passes are meaningful |

No failure was classified as a defect in the application under test.

## 5. What was NOT executed (limitations)

- **The public ParaBank demo was not tested by automation.** The sandbox's network allowlist blocked `parabank.parasoft.com` (proxy HTTP 403). The ParaBank selectors and REST contract were checked read-only from a normal browser instead, and the findings about ParaBank in `defects-and-findings.md` are marked *observed* or *static review*.
- **Running against ParaBank.** `TARGET=parabank BASE_URL=https://parabank.parasoft.com/parabank/ npm test` selects the 26 portable tests (`--list` was verified). That run itself has **not** been executed, so its results are unknown.
- **Concurrency.** API-08 sends 6 transfers at the same time, but the local server is single-threaded Node.js, so a true database race condition cannot occur there. The test is still useful against real multi-threaded backends and against check-then-act regressions.
- **Browsers.** Chromium only. Firefox and WebKit were not run.
- **Manual test cases.** No manual test cases were executed by a person. Their status column says which automated test or HTTP check covers them.
