# FinTech QA Automation Portfolio – ParaBank (Playwright + JavaScript)

![CI](https://github.com/SpirosMallias/fintech-qa-portfolio/actions/workflows/ci.yml/badge.svg)
![Playwright](https://img.shields.io/badge/Playwright-1.63-2EAD33)
![Node](https://img.shields.io/badge/Node.js-22-339933)
![Tests](https://img.shields.io/badge/tests-35%20automated%20%2B%2025%20manual-blue)

An end-to-end QA project for an online banking app. It covers **authentication, money transfers, bill payments and transaction consistency**, tested at three levels (unit, API, UI). It also includes a test plan, manual test cases, a bug report template, and a CI pipeline that publishes HTML reports with screenshots and traces of every failure.

> Built with **JavaScript (no TypeScript), Node.js and Playwright**. The structure is kept simple enough to explain in an interview.

---

## Highlights

| | |
|---|---|
| **35 automated tests** | 10 unit · 10 API · 15 UI, all passing (see [execution report](docs/test-execution-report.md)) |
| **Page Object Model** | 7 page classes in `src/pages/` |
| **Reusable fixtures** | Every test gets its own new customer and accounts, so tests run in parallel with no shared state |
| **FinTech risk focus** | Boundary values, insufficient funds, duplicate payment prevention, concurrent transfers, ledger reconciliation, access control |
| **Contract testing** | API responses validated against ParaBank's published OpenAPI schemas |
| **Honest reporting** | Real results only. Mutation checks prove the tests can fail. Product findings are kept separate from framework fixes. |
| **CI/CD** | GitHub Actions on every push/PR, with the HTML report, JUnit, screenshots, traces and videos uploaded as artifacts |

## About the application under test

[ParaBank](https://parabank.parasoft.com/parabank/index.htm) is Parasoft's public demo bank. Testing money movement against it directly is unreliable:

- It is **shared by everyone**. A read-only check found a savings account with a balance of **-1,998,866.90**, so you cannot predict starting balances.
- It was **not reachable** from the sandbox where this project was built and executed.

The project therefore includes a **small, reproducible local bank (`app/`)** that copies ParaBank's real page ids, form names, messages and REST contract. These were checked against ParaBank's live OpenAPI document and its source code. The local bank adds explicit business rules (no overdraft, amount limits, duplicate-payment protection), so those risks can be tested deterministically.

The framework is target-agnostic. Point `BASE_URL` at a real ParaBank, and `TARGET=parabank` runs the 26 portable tests. See [limitations](#limitations).

## Quick start

```bash
# Requirements: Node.js 20+ (22 recommended)
npm ci
npx playwright install chromium

npm test              # all 35 tests; the local bank starts automatically
npm run report        # open the HTML report
```

Other commands:

```bash
npm run test:unit     # 10 unit tests (no browser)
npm run test:api      # 10 API tests
npm run test:ui       # 15 UI tests (headless Chromium)
npm run test:headed   # watch the UI tests in a real browser
npm run start:bank    # run the bank yourself: http://localhost:3000/parabank/index.htm
npx playwright test --grep @local-only     # only tests for rules ParaBank lacks
npx playwright show-trace reports/test-results/<test>/trace.zip   # debug a failure
```

Run against the public ParaBank demo (not executed by the author; see limitations):

```bash
TARGET=parabank BASE_URL=https://parabank.parasoft.com/parabank/ npm test
```

No credentials are needed. Tests register their own throwaway customers with random passwords.

## Project structure

```
app/                     Local ParaBank-compatible bank (system under test)
  server.js              HTML pages, login/logout, mounts the REST API
  api.js                 /services/bank REST API (ParaBank contract)
  store.js               In-memory customers, accounts, transactions
  rules.js               Pure business rules (amount limits, no overdraft)
  views.js, public/      Pages with ParaBank's ids and messages
src/                     Test framework
  fixtures/              Reusable fixtures (fresh customer per test, logged-in page)
  pages/                 Page Objects
  api/                   API client + response schemas
  data/                  Test data factory (fake, unique data)
  utils/                 Money (cents) and contract-validation helpers
tests/
  unit/  api/  ui/       10 + 10 + 15 tests
docs/                    Test plan, manual cases, bug template, findings, reports
.github/                 CI workflow and bug-report issue template
playwright.config.js     Projects, reporters, artifacts-on-failure, auto-start server
```

Every file and design decision is explained in **[docs/architecture.md](docs/architecture.md)**.

## Test coverage

| Area | Unit | API | UI | Manual |
|---|---|---|---|---|
| Authentication & session | – | API-01, 02, 03 | UI-01–04 | TC-01–06 |
| Registration | UT-10 | – | UI-05–07 | TC-07–10 |
| Accounts & contracts | UT-05, 06 | API-04 | UI-08 | TC-11, 12 |
| Transfer – happy path | UT-09 | API-05 | UI-09, 13 | TC-13, 23 |
| Boundary value analysis | UT-07 | API-06 | UI-11, 12 | TC-14–19 |
| Insufficient funds | UT-08, 09 | API-07 | UI-10 | TC-20–22 |
| Consistency / concurrency | UT-03, 04 | API-08 | UI-08 | TC-23 |
| Bill pay & duplicate prevention | – | API-09, 10 | UI-14, 15 | TC-24, 25 |
| Money maths | UT-01–04 | – | – | – |

**Boundary values tested for transfers:** `-0.01` ✗ · `0.00` ✗ · `0.01` ✓ · `10000.00` ✓ · `10000.01` ✗ · `1.001` ✗ · `abc` ✗ · balance ✓ · balance + 0.01 ✗

## Results (real, 2026-11-30)

- **35 / 35 passed**, with 0 flaky and 0 skipped, in about 15 s (`CI=1 npm test`)
- **105 / 105 passed** with `--repeat-each=3 --workers=4` (isolation holds under parallelism)
- **Mutation checks:** we broke the app on purpose to confirm the tests catch it. Disabling the overdraft rule failed 5 tests across all three levels. Disabling idempotency failed the API duplicate test.

![HTML report](docs/images/html-report.png)

Full details: [docs/test-execution-report.md](docs/test-execution-report.md)

## Findings

Product findings are kept separate from fixes to our own test code. See [docs/defects-and-findings.md](docs/defects-and-findings.md).

| ID | Finding in upstream ParaBank | How found |
|---|---|---|
| F-01 | Transfers/bill pay allow overdraft (no balance check) | Source review, plus a negative balance observed live |
| F-02 | No check that the transfer amount is positive | Source review (not executed) |
| F-03 | Transfer page client validation never runs (`#amount.errors` selector bug) | Source review |
| F-04 | Account data readable via REST without login; login credentials in URL path | **Observed live** (read-only GET) |

Three framework defects (FW-01 to FW-03) were found and fixed during development. They are documented there too.

## Documentation

- [Test plan](docs/test-plan.md): scope, approach, environments, requirements R1–R11, entry/exit criteria, risks
- [25 manual test cases](docs/manual-test-cases.md): traceable to the automated tests
- [Bug report template](docs/bug-report-template.md): with a FinTech severity guide (also a [GitHub issue template](.github/ISSUE_TEMPLATE/bug_report.md))
- [Defects & findings](docs/defects-and-findings.md)
- [Test execution report](docs/test-execution-report.md)
- [Architecture & design decisions](docs/architecture.md): includes interview Q&A

## CI/CD

`.github/workflows/ci.yml` runs on every push to `main`, on pull requests, and on manual dispatch:

1. Install Node 22 and dependencies (`npm ci`, cached)
2. Install Chromium
3. `npm test`, which starts the local bank and runs unit → API → UI
4. Upload `reports/` (HTML report, JUnit XML, and screenshots/traces/videos of failures), even when tests fail

In CI, `retries: 1` is on, and a test that passes on retry is shown as **flaky**, not hidden. `forbidOnly` fails the build if a `test.only` is committed.

## Test data & security

- No hardcoded credentials and no seeded users. Passwords are random per test (`crypto`).
- No real personal or financial data: SSNs use area `000` (never issued), and phone numbers use the fictional `555-01xx` range.
- The local bank hashes passwords (scrypt) and never returns them in API responses (asserted in API-01).

## Limitations

- **The public ParaBank demo was not executed against.** It was blocked from the build sandbox. Its selectors and API contract were verified read-only, and findings F-01 to F-03 come from source review, not from running tests.
- **The local bank is a stand-in.** It copies ParaBank's interface, but its business rules are this project's documented requirements, not ParaBank's actual behaviour.
- **The concurrency test runs against a single-threaded Node.js server**, so it cannot expose real database race conditions.
- **Chromium only**, and no accessibility or performance testing.
- The 25 manual cases have **not been executed by a person**. Their status shows the automated test or HTTP check that covers them.

## Next steps

Run against a private ParaBank instance (Maven build plus Tomcat, per upstream README) · add Firefox/WebKit projects · add accessibility checks with `@axe-core/playwright` · generate contract schemas automatically from the OpenAPI file · add a nightly scheduled CI run.


## Development & Verification

This educational QA portfolio was developed with AI assistance as part of my practical learning in software testing and test automation.

### Verified Local Test Run — December 30, 2026

- Automated tests: 35/35 passed
- Unit tests: 10
- API tests: 10
- UI tests: 15
- Execution time: 19.5 seconds
- Failed tests: 0
- Browser: Chromium

The project uses a simulated banking application for educational purposes, without real financial transactions.