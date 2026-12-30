# Test Plan – ParaBank Online Banking (Funds Transfer, Bill Pay, Authentication)

| Item | Value |
|---|---|
| Document version | 1.0 |
| Application | ParaBank (Parasoft demo) and the local ParaBank-compatible test bank in `app/` |
| Prepared by | QA Engineer (portfolio project) |
| Status | Executed – see `test-execution-report.md` |

## 1. Purpose

This plan describes how we test the core money-moving features of an online banking app: logging in, viewing balances, moving money between your own accounts, and paying bills. The goal is to show that money is never lost, created, double-charged or moved without permission.

## 2. Scope

**In scope**

| Area | Features |
|---|---|
| Authentication | Login, logout, session protection, registration |
| Accounts | Accounts overview, account activity, REST account/transaction contract |
| Funds transfer | Happy path, amount validation (boundaries), insufficient funds, same-account, consistency |
| Bill pay | Happy path, field validation, duplicate payment prevention |
| API | `/services/bank` REST endpoints used by the above |

**Out of scope** (and why)

| Area | Reason |
|---|---|
| Loans, stock positions, "Find Transactions", contact update | Not related to the transfer/payment risk this project focuses on |
| Performance / load testing | Needs a dedicated environment; a basic concurrency check is included instead (API-08) |
| Penetration testing | Only basic access-control checks (API-03); a real pen test is a specialist activity |
| Cross-browser, mobile | Chromium only, to keep CI fast; Firefox/WebKit can be enabled with one line in `playwright.config.js` |
| Accessibility audit | Not covered in this iteration |

## 3. Test environment

| Environment | Use | Notes |
|---|---|---|
| **Local test bank** (`npm run start:bank`, port 3000) | **Primary**: all automated runs and CI | Copies ParaBank's page ids, form names, messages and REST contract. In-memory data, so every run starts clean. No real money or personal data. |
| Public ParaBank demo `https://parabank.parasoft.com/parabank/` | Secondary: contract reference, manual exploration | Shared by everyone on the internet, so balances are unpredictable (a read-only check on 2026-11-30 returned account 13344 with balance **-1,998,866.90**). The network allowlist blocked it from the CI sandbox used to build this project. |

Why a local copy: tests that move money need **known starting balances**. On a shared public demo another person can change your data mid-test, which makes failures impossible to tell apart from real bugs.

**Tooling:** Node.js 22, Playwright 1.63 (JavaScript), Chromium, GitHub Actions.

## 4. Requirements under test

The local bank implements these rules. Upstream ParaBank does **not** implement the ones marked ✱, so the matching tests are tagged `@local-only` (see `defects-and-findings.md`).

| ID | Requirement |
|---|---|
| R1 | Only registered customers can log in. Wrong or empty credentials show an error. |
| R2 | After logout, account pages and the session-protected API are not accessible. |
| R3 | A customer can only see and move money from their own accounts. ✱ |
| R4 | Transfer amount must be a number with at most 2 decimals, minimum $0.01. ✱ |
| R5 | A single transfer or payment cannot exceed $10,000.00. ✱ |
| R6 | CHECKING/SAVINGS balances cannot go below $0.00 (no overdraft). Transferring the exact balance is allowed. ✱ |
| R7 | Source and destination accounts must be different. ✱ |
| R8 | A transfer debits the source and credits the destination by exactly the same amount, and writes both transactions. |
| R9 | The total balance across a customer's accounts never changes because of an internal transfer. |
| R10 | A payment repeated with the same `Idempotency-Key`, or a double-clicked "Send Payment", is charged only once. ✱ |
| R11 | API responses follow ParaBank's published OpenAPI contract (field names and types). |

## 5. Test approach

| Level | Tool | Count | What it proves |
|---|---|---|---|
| Unit | Playwright test runner (no browser) | 10 | Money maths, amount rules, contract validator and data factory are correct in isolation |
| API | Playwright `request` | 10 | Business rules and contracts at the service layer: fast and precise |
| UI (end-to-end) | Playwright + Chromium | 15 | Real user journeys work and the UI shows the same numbers as the backend |
| Manual | `manual-test-cases.md` | 25 | Exploratory and visual checks; also the source for the automated cases |

**Test design techniques used**

- **Boundary value analysis (BVA):** amounts -0.01 / 0.00 / 0.01 / 10,000.00 / 10,000.01, and balance vs. balance + 0.01.
- **Equivalence partitioning:** valid amounts, invalid formats (letters, 3 decimals, exponent), empty.
- **Positive / negative testing:** every feature has success and failure cases.
- **State-based testing:** before/after balances, logout → protected page.
- **Consistency checks:** money conservation and ledger reconciliation (balance = sum of transactions).

**Test data strategy**

- Every test creates its own customer through the fixtures (`src/fixtures/test-fixtures.js`). Tests never share accounts, so they can run in parallel and in any order.
- The data factory generates fake data: SSN `000-00-xxxx` (area 000 is never issued), phone numbers in the fictional `555-01xx` range, and a random password on every run. No credentials are committed.

## 6. Entry and exit criteria

**Entry:** the app starts and `GET /health` returns 200. `npm ci` succeeds.

**Exit (release recommendation):**

- 100% of unit and API tests pass.
- At least 95% of UI tests pass. Any failure is triaged as a product defect, a test defect or an environment issue.
- No open Critical/High defect on money movement (R4–R10).
- The HTML report and traces are archived by CI.

## 7. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Local bank differs from real ParaBank | Tests pass locally but miss real behaviour | Selectors and contract copied from ParaBank sources; `TARGET=parabank` mode runs the portable subset; differences documented |
| Flaky UI tests | Lost trust in CI | No fixed sleeps, web-first assertions, isolated data, 1 retry in CI (retried passes are reported as *flaky*, not hidden) |
| Floating-point money errors in tests | False passes/failures | All comparisons in integer cents (`src/utils/money.js`) |
| Single-threaded Node server | The concurrency test cannot reveal true race conditions | Documented limitation; the test still guards against check-then-act regressions |

## 8. Defect management

- Defects are logged with `bug-report-template.md` (also available as a GitHub issue template).
- **Severity:** Critical = money lost/created or unauthorized access · High = core flow blocked · Medium = wrong message/validation with a workaround · Low = cosmetic.
- **Priority** is set with the product owner. Severity describes impact; priority describes order of fixing.

## 9. Deliverables

Test plan (this file), manual test cases, bug report template, automated suites, CI pipeline, HTML/JUnit reports, `test-execution-report.md`, `defects-and-findings.md`.
