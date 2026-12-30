# Defects and Findings

This file separates three different things that are easy to mix up:

1. **Application findings in upstream ParaBank.** These are genuine observations about the real product. Each one states *how* it was found.
2. **Framework defects.** These were mistakes in our own test code, found while executing or reviewing. They were fixed and are not product bugs.
3. **Local test bank.** No defects were found by the suite (see the honest caveat below).

> **Evidence levels used below**
> - **Observed (live, read-only):** an HTTP GET was sent to the public demo on 2026-11-30 from a normal browser. No login, no data changed.
> - **Static review:** read in the upstream source code (`github.com/parasoft/parabank`, `master` branch, 2026-11-30). This was **not** confirmed by running a test, because the public demo could not be reached from the automation sandbox. Writing to a shared public system was also avoided.
>
> Nothing below was invented. If you re-test against a live ParaBank and the behaviour differs, the live behaviour wins and this file should be updated.

---

## 1. Findings in upstream ParaBank

### F-01 – Transfers and bill payments allow overdraft (no insufficient-funds check)

| | |
|---|---|
| Evidence level | Static review + supporting live observation |
| Severity (if this were a real bank) | Critical |
| Related | R6 · TC-20 · API-07 · UI-10 |

- **Source:** `BankManagerImpl.transfer()` calls `withdraw()` and then `deposit()`. `withdraw()` calls `Account.debit()`, which is just `balance = balance.subtract(amount)`. There is no balance check anywhere on that path. `ParaBankServiceImpl.billPay()` uses the same `withdraw()`.
- **Supporting observation:** `GET /parabank/services/bank/accounts/13344` returned `"type":"SAVINGS","balance":-1998866.90`. This is consistent with F-01, but other demo users could have produced it in other ways, so it is supporting evidence only.
- **Why the local bank differs:** requirement R6 adds the missing rule. The tests for it are tagged `@local-only`.

### F-02 – No validation that the transfer amount is positive

| | |
|---|---|
| Evidence level | Static review only (not executed) |
| Severity (if real) | Critical |
| Related | R4 · TC-15, TC-16 · API-06 |

- **Source:** `ParaBankServiceImpl.transfer()` passes the `BigDecimal amount` straight to `bankManager.transfer()`. Neither `Account.debit()` nor `Account.credit()` checks the sign. Following that code, a negative amount would move money from the *destination* to the *source*.
- **Not verified:** we did not send a negative transfer to the public demo. Validation could exist in a layer we did not review (for example, a request filter). Confirm with: `POST /services/bank/transfer?fromAccountId=A&toAccountId=B&amount=-1` on a private ParaBank instance (per the upstream README: `mvn clean install`, then deploy `target/parabank.war` to Apache Tomcat).

### F-03 – Client-side amount validation on *Transfer Funds* never runs

| | |
|---|---|
| Evidence level | Static review only |
| Severity | Low (the server is the real control) |
| Related | TC-19 · UI-11 |

- **Source (`transfer.jsp`):** two `<p>` elements share the id `amount.errors`, which is invalid HTML. Both are `display:none`, and no script ever shows them. `resetErrors()` calls `$('#amount.errors')`. jQuery reads that as *id = "amount" AND class = "errors"*, which matches nothing, because the dot in the id is not escaped.
- **Expected effect:** an empty or invalid amount is sent to the server instead of being caught in the browser. This was not observed live.
- **Lesson for selectors:** this is why our Page Objects use `[id="amount.errors"]` instead of `#amount.errors`.

### F-04 – Customer and account data is readable through the REST API without authentication

| | |
|---|---|
| Evidence level | **Observed (live, read-only)** |
| Severity (if real) | Critical (in a demo app this is likely by design) |
| Related | R3 · TC-12 · API-03 |

- **Observed:** with no session, `GET /parabank/services/bank/customers/12212/accounts` returned HTTP 200 and the account list with balances. `GET /parabank/services/bank/accounts/13344` also returned HTTP 200 with data.
- **Related design issue (from the published OpenAPI):** login is `GET /login/{username}/{password}`. Credentials sent in the URL path end up in server logs, proxies and browser history.
- **Local bank:** keeps the open `/services/bank` API for compatibility. It adds a session-protected `/services_proxy/bank` with ownership checks (401/403), which the UI uses and API-03 tests.

### Environment observation (not a defect) – shared public demo data

The public demo is shared and reset at unpredictable times. Balances like the one in F-01 make it unsuitable as a deterministic test oracle. This is why the project uses a local test bank.

---

## 2. Framework defects found and fixed (our own test code)

| ID | How found | Problem | Fix |
|---|---|---|---|
| FW-01 | **Failing run** (API-03 returned 200, expected 401) | The test assumed the fixture's request context had no session. Registering a customer also logs them in, so a session cookie was already present. | The anonymous check now uses a brand-new request context. |
| FW-02 | Code review before the first full run | `extraHTTPHeaders: { Accept: 'application/json' }` was set globally, so it would also apply to browser page loads. A Java/Spring app such as ParaBank could then answer HTML pages with 406. | The JSON `Accept` header moved into `BankApiClient`, so only REST calls send it. |
| FW-03 | Code review | UI-04 asserted a redirect URL after logout. That is implementation-specific: ParaBank may show an error page on the same URL instead. | Asserts on content instead: no account table, login form visible. |

## 3. Local test bank

The full suite found **no defects** in the local bank.

**Honest caveat:** the local bank was written together with the tests, so a green run is expected and proves less than a green run against an independent product. To show that the tests *can* catch real bugs, we used **mutation checks**: we deliberately broke the app and confirmed the suite fails. The results are in `test-execution-report.md` §3.
