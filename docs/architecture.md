# Architecture & Design Decisions

This file explains every folder and file, and why it is built this way. It is written so you can walk an interviewer through the project.

## 1. The big picture

```mermaid
flowchart LR
  subgraph Tests["tests/ (what we check)"]
    U[unit/*.spec.js]
    A[api/*.spec.js]
    W[ui/*.spec.js]
  end
  subgraph Framework["src/ (how we check)"]
    F[fixtures/test-fixtures.js]
    P[pages/*Page.js]
    C[api/BankApiClient.js]
    D[data/testDataFactory.js]
    M[utils/money.js + contract.js]
  end
  subgraph SUT["app/ (system under test)"]
    S[server.js] --> R[api.js REST] --> ST[store.js] --> RU[rules.js]
    S --> V[views.js HTML]
  end
  A --> F
  W --> F
  F --> P
  F --> C
  F --> D
  U --> M
  U --> RU
  P -- browser --> S
  C -- HTTP --> R
```

There are three layers, and each one talks only to the one below it:

1. **Tests** say *what* should happen, in business language ("transfer above balance is refused").
2. **Framework** (`src/`) knows *how*: which selector, which URL, which JSON field.
3. **App** (`app/`) is the bank being tested.

If a selector changes, you fix one Page Object, not 10 tests. That is the main point of the Page Object Model.

## 2. File by file

### Root

| File | Purpose |
|---|---|
| `package.json` | Dependencies (only `express` and `@playwright/test`, with versions pinned) and npm scripts (`test`, `test:api`, `start:bank`, …). |
| `playwright.config.js` | One runner, three **projects** (`unit`, `api`, `ui`). It sets the reporters (list, HTML, JUnit) and keeps screenshot/trace/video **only on failure**. It starts the local bank automatically (`webServer`) and skips `@local-only` tests when `TARGET=parabank`. |
| `.env.example` | Documents the optional settings (`BASE_URL`, `TARGET`, `PORT`). The real `.env` is git-ignored. |
| `.github/workflows/ci.yml` | GitHub Actions: checkout → Node 22 → `npm ci` → install Chromium → `npm test` → upload `reports/` (always, even on failure). |
| `.github/ISSUE_TEMPLATE/bug_report.md` | Bug template that GitHub shows when someone opens an issue. |

### `app/` – the local ParaBank-compatible bank (system under test)

| File | Purpose |
|---|---|
| `server.js` | Express app: HTML pages (`index.htm`, `register.htm`, `overview.htm`, `transfer.htm`, `billpay.htm`, `activity.htm`), login/logout, and mounting of the REST API. |
| `api.js` | REST API with the same paths, parameters and JSON fields as ParaBank's `/services/bank`. It is mounted twice: open (like ParaBank) and session-protected (`services_proxy`, with 401/403 ownership checks). |
| `store.js` | In-memory data: customers, accounts, transactions, idempotency keys. Every balance change also writes a transaction (audit trail). Passwords are hashed with scrypt. **No seeded users.** |
| `rules.js` | Pure business rules: amount parsing, min/max limits, no-overdraft, transfer validation. Money is kept in **integer cents**. |
| `session.js` | Tiny cookie session (`JSESSIONID`, like ParaBank's Java server). |
| `views.js` | HTML templates. Ids, names and messages are copied from ParaBank's JSPs and `messages.properties`. |
| `public/transfer.js`, `public/billpay.js` | Browser scripts for the two AJAX pages. `billpay.js` sends one `Idempotency-Key` per form and disables the button after the first click. |

### `src/` – the test framework

| File | Purpose |
|---|---|
| `fixtures/test-fixtures.js` | **Reusable fixtures**: `api`, `bankCustomer` (new customer with 1 account), `customerWithTwoAccounts`, `loggedInPage` (logged in through an HTTP call, which is faster than typing), and one fixture per Page Object. Each test gets fresh ones. |
| `pages/BasePage.js` | Shared parts of every page: title, error area, welcome text, logout. |
| `pages/LoginPage.js`, `RegisterPage.js`, `OverviewPage.js`, `ActivityPage.js`, `TransferPage.js`, `BillPayPage.js` | One class per page: locators plus user actions (`login()`, `transfer()`, `fillPayment()`). **No assertions about business rules inside Page Objects.** They only wait for the page to be ready. |
| `api/BankApiClient.js` | Thin wrapper around Playwright's `request`. Methods return the raw response, so tests can assert on status, body and headers. |
| `api/schemas.js` | Response contracts, copied from ParaBank's published OpenAPI document. |
| `data/testDataFactory.js` | Generates unique, clearly fake customers and payees, with random passwords. |
| `utils/money.js` | `parseCurrency("$1,234.56") → 123456`, `toCents`, `formatCents`, `totalBalanceCents`. |
| `utils/contract.js` | Small (~45 lines) schema validator: missing fields, wrong types, enum values, unexpected fields. |

### `tests/`

| Folder | Count | Notes |
|---|---|---|
| `unit/` | 10 | No browser and no server needed. They test `src/utils`, `src/data` and `app/rules.js`. |
| `api/` | 10 | Auth, contracts, transfer (happy path, BVA, insufficient funds, concurrency/consistency), bill pay, duplicates. |
| `ui/` | 15 | Login/logout, registration, overview vs API, transfer (success, insufficient funds, empty, zero, activity), bill pay (success, double-click). |

Test ids (`UI-09`, `API-07`, …) match the *Automated by* column in `manual-test-cases.md`, so you can trace from requirement to manual case to automated test.

### `docs/`

`test-plan.md` · `manual-test-cases.md` · `bug-report-template.md` · `defects-and-findings.md` · `test-execution-report.md` · `architecture.md` (this file) · `images/`.

## 3. Key design decisions (and the trade-offs)

| Decision | Why | Trade-off |
|---|---|---|
| **Build a local ParaBank-compatible bank** | The public demo is shared, so balances change under you (a negative balance of about 1.99 M was observed). It could not be reached from the build sandbox, and writing junk data to a public system is not polite. | It is not the real product. Mitigation: we copied its selectors and contract from source, and the `TARGET=parabank` mode runs the portable tests. |
| **JavaScript, no TypeScript** | Requested. Also easier for a junior to explain. `// @ts-check` and JSDoc give editor hints without a build step. | Less compile-time safety. |
| **One runner for unit, API and UI** | One command, one HTML report, one CI step. | Playwright's runner is heavier than `node:test` for pure unit tests, but it is still fast (~1 s). |
| **Fixtures for setup, Page Objects for UI, API for data** | Tests read like specifications. Setting up data through the API is much faster and less fragile than clicking through the UI. | A beginner has to learn how Playwright fixtures work. |
| **Every test creates its own customer** | Full isolation: tests can run in parallel and in any order, with no cleanup. | Data piles up in a shared environment. Locally it disappears on restart. |
| **Money in integer cents** | `0.1 + 0.2 !== 0.3` in JavaScript. Financial assertions must be exact. | You have to convert at the edges (UI text and API numbers). |
| **Attribute selectors for ids with dots** | ParaBank uses ids like `customer.firstName`. In CSS, `#customer.firstName` means id "customer" plus class "firstName". (ParaBank's own transfer page has this exact bug, F-03.) | Slightly longer selector strings. |
| **No fixed waits (`waitForTimeout`)** | Web-first assertions such as `toBeVisible()` retry automatically. That is faster and less flaky. | – |
| **Artefacts only on failure** | Keeps CI fast and artifacts small. Failures still come with a screenshot, trace and video. | Passing runs have no trace. Use `--trace on` when you need one. |
| **`@local-only` tag** | Some rules (no overdraft, limits, idempotency) do not exist in upstream ParaBank. Running those tests there would just report known gaps. | Two "targets" to understand. |
| **Mutation checks documented** | Proves the tests can fail. This matters because the app and tests were written together. | Done manually, not automated in CI. |

## 4. Likely interview questions – short answers

- **Why Page Object Model?** It puts selectors and page actions in one place, so a UI change means one fix instead of many.
- **How do you avoid flaky tests?** Isolated data, no sleeps, web-first assertions, waiting for real conditions (for example, dropdown options loaded), and retries in CI only, where they are reported as *flaky*, never hidden.
- **What's the difference between API-08 and API-05?** API-05 checks one transfer exactly. API-08 checks invariants under concurrent load: total money is conserved, no balance goes negative, and the ledger reconciles (balance = sum of transactions).
- **How does duplicate payment prevention work?** The client sends an `Idempotency-Key`. The server remembers it and rejects a replay with 409 without debiting again. The UI also disables the button. Mutations M2–M4 show each layer is tested.
- **What would you add next?** Run against a private ParaBank instance, add Firefox/WebKit, run accessibility checks with axe, and generate contract tests directly from the OpenAPI file.
