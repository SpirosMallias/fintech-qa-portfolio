# Manual Test Cases (25)

**Environment:** local test bank `http://localhost:3000/parabank/index.htm` (`npm run start:bank`). Most cases also apply to the public ParaBank demo. Cases marked ✱ describe requirements that upstream ParaBank does not implement (see `defects-and-findings.md`).

**Test data:** create a fresh customer for each session through **Register**. Use fake data only: SSN `000-00-xxxx`, phone `555-01xx`, and a password you choose. A new customer starts with one CHECKING account of **$1,000.00**. To open a second account for transfers, call `POST /services/bank/createAccount?customerId={id}&newAccountType=1&fromAccountId={checkingId}`. This moves $100.00, leaving CHECKING at $900.00 and SAVINGS at $100.00.

**About the "Status" column (to avoid overstating results):**

- *Automated – Pass* means the linked automated test ran and passed (see `test-execution-report.md`). It does not mean a person clicked through the case by hand.
- *HTTP check – Pass* means the expected server response was checked with a scripted HTTP request on 2026-11-30, not through the browser UI.
- Nothing in this file is reported as manually executed by a person.

## Summary

| ID | Title | Area | Type | Priority | Automated by | Status |
|---|---|---|---|---|---|---|
| TC-01 | Login with valid credentials | Auth | Positive | High | UI-01, API-01 | Automated – Pass |
| TC-02 | Login with wrong password | Auth | Negative | High | UI-02, API-02 | Automated – Pass |
| TC-03 | Login with empty fields | Auth | Negative | Medium | UI-03 | Automated – Pass |
| TC-04 | Unknown username gives the same error as a wrong password | Auth | Security | Medium | API-02 | Automated – Pass |
| TC-05 | Logout, then Back button / direct URL | Auth | Security | High | UI-04 | Automated – Pass |
| TC-06 | SQL-injection-like text in login is handled safely | Auth | Security | High | – | HTTP check – Pass |
| TC-07 | Register a new customer | Registration | Positive | High | UI-05 | Automated – Pass |
| TC-08 | Register with an existing username | Registration | Negative | Medium | UI-06 | Automated – Pass |
| TC-09 | Register with mismatched password confirmation | Registration | Negative | Medium | UI-07 | Automated – Pass |
| TC-10 | Register with all fields empty | Registration | Negative | Low | – | HTTP check – Pass |
| TC-11 | Accounts Overview total equals the sum of balances | Accounts | Positive | High | UI-08 | Automated – Pass |
| TC-12 | Cannot open another customer's account by editing the URL ✱ | Accounts | Security | Critical | API-03 (API level) | HTTP check – Pass |
| TC-13 | Successful transfer between own accounts | Transfer | Positive | Critical | UI-09, API-05 | Automated – Pass |
| TC-14 | Transfer the minimum amount $0.01 ✱ | Transfer | BVA | Medium | API-06 | Automated – Pass |
| TC-15 | Transfer $0.00 ✱ | Transfer | BVA / Negative | High | UI-12, API-06 | Automated – Pass |
| TC-16 | Transfer a negative amount ✱ | Transfer | BVA / Negative | Critical | API-06 | Automated – Pass |
| TC-17 | Transfer $10,000.00 and $10,000.01 ✱ | Transfer | BVA | High | API-06 | Automated – Pass |
| TC-18 | Transfer with invalid formats (letters, 3 decimals) ✱ | Transfer | Negative | Medium | API-06 | Automated – Pass |
| TC-19 | Transfer with an empty amount ✱ | Transfer | Negative | Medium | UI-11 | Automated – Pass |
| TC-20 | Insufficient funds (balance + $0.01) ✱ | Transfer | BVA / Negative | Critical | UI-10, API-07 | Automated – Pass |
| TC-21 | Transfer exactly the full balance ✱ | Transfer | BVA | High | API-07 | Automated – Pass |
| TC-22 | Source and destination are the same account ✱ | Transfer | Negative | Medium | API-07 | Automated – Pass |
| TC-23 | Transfer appears in both accounts' activity and total is unchanged | Transfer | Consistency | Critical | UI-13, API-05, API-08 | Automated – Pass |
| TC-24 | Successful bill payment | Bill Pay | Positive | High | UI-14, API-09 | Automated – Pass |
| TC-25 | Double-click "Send Payment" charges only once ✱ | Bill Pay | Negative / Duplicate | Critical | UI-15, API-10 | Automated – Pass |

---

## Detailed cases

### TC-01 – Login with valid credentials

- **Preconditions:** A registered customer exists. You are logged out.
- **Steps:** 1. Open `index.htm`. 2. Enter the username and password in *Customer Login*. 3. Click **Log In**.
- **Expected:** The *Accounts Overview* page opens. The left panel shows "Welcome {first} {last}" and a **Log Out** link.

### TC-02 – Login with wrong password

- **Preconditions:** A registered customer exists.
- **Steps:** 1. Enter a valid username and a wrong password. 2. Click **Log In**.
- **Expected:** The page shows "Error!" and "The username and password could not be verified." The user is not logged in (no **Log Out** link).

### TC-03 – Login with empty fields

- **Steps:** 1. Leave both fields empty. 2. Click **Log In**.
- **Expected:** "Please enter a username and password." No session is created.

### TC-04 – Unknown username gives the same error as a wrong password

- **Steps:** 1. Log in with a username that does not exist. 2. Compare the message with TC-02. 3. API: `GET /services/bank/login/{unknown}/{any}`.
- **Expected:** The message is identical to TC-02, and the API returns HTTP 400 "Invalid username and/or password". An attacker cannot tell which usernames exist.

### TC-05 – Logout, then Back button / direct URL

- **Steps:** 1. Log in. 2. Click **Log Out**. 3. Press the browser **Back** button. 4. Type `overview.htm` in the address bar.
- **Expected:** The login form is shown. No account numbers or balances are visible.

### TC-06 – SQL-injection-like text in login is handled safely

- **Steps:** 1. Enter `' OR '1'='1` as both username and password. 2. Click **Log In**.
- **Expected:** The normal "could not be verified" error appears. No login, no stack trace or database error, no HTTP 500.
- **Result (HTTP check, local env, 2026-11-30):** The normal error message was returned.

### TC-07 – Register a new customer

- **Steps:** 1. Click **Register**. 2. Fill every field with fake data, using a unique username. 3. Click **Register**.
- **Expected:** "Welcome {username}" and "Your account was created successfully. You are now logged in." The overview shows exactly one account.

### TC-08 – Register with an existing username

- **Steps:** Repeat TC-07 using a username that is already registered.
- **Expected:** "This username already exists." appears next to *Username*. No second customer is created.

### TC-09 – Register with mismatched password confirmation

- **Steps:** Fill the form, but type a different value in *Confirm*.
- **Expected:** "Passwords did not match." The form keeps the non-password values.

### TC-10 – Register with all fields empty

- **Steps:** Click **Register** with every field empty.
- **Expected:** A required-field message appears for First name, Last name, Address, City, State, Zip Code, SSN, Username, Password and Confirm. (Phone is optional.)
- **Result (HTTP check, local env, 2026-11-30):** All 10 messages were returned.

### TC-11 – Accounts Overview total equals the sum of balances

- **Preconditions:** The customer has 2 accounts.
- **Steps:** 1. Open *Accounts Overview*. 2. Add up the *Balance* column by hand. 3. Compare with the *Total* row and with `GET /services/bank/customers/{id}/accounts`.
- **Expected:** The manual sum, the Total row and the API balances all match to the cent.

### TC-12 – Cannot open another customer's account by editing the URL ✱

- **Preconditions:** Customers A and B exist. Note B's account number.
- **Steps:** 1. Log in as A. 2. Open `activity.htm?id={B's account}`.
- **Expected:** An error ("Could not find account # …", HTTP 404). B's balance and transactions are never shown.
- **Result (HTTP check, local env, 2026-11-30):** HTTP 404 with the expected message.
- **Note:** The public ParaBank REST API returns account data **without any login** (see finding F-04).

### TC-13 – Successful transfer between own accounts

- **Preconditions:** CHECKING $900.00, SAVINGS $100.00.
- **Steps:** 1. Open **Transfer Funds**. 2. Amount `75.50`, From = CHECKING, To = SAVINGS. 3. Click **Transfer**.
- **Expected:** "Transfer Complete!" and "$75.50 has been transferred from account #A to account #B." The overview then shows CHECKING $824.50 and SAVINGS $175.50.

### TC-14 – Transfer the minimum amount $0.01 ✱

- **Steps:** Transfer `0.01`.
- **Expected:** Success. The source drops by exactly $0.01 and the destination rises by exactly $0.01.

### TC-15 – Transfer $0.00 ✱

- **Steps:** Transfer `0.00` (also try `0`).
- **Expected:** "The amount must be at least $0.01." No balance changes and no transaction is recorded.

### TC-16 – Transfer a negative amount ✱

- **Steps:** Transfer `-10.00`. API: `POST /services/bank/transfer?fromAccountId=A&toAccountId=B&amount=-10`.
- **Expected:** Rejected ("Please enter a valid amount.", HTTP 400). Money must **not** move from B to A.

### TC-17 – Transfer $10,000.00 and $10,000.01 ✱

- **Preconditions:** Deposit funds so the balance is above $10,000.01 (`POST /services/bank/deposit`).
- **Steps:** 1. Transfer `10000.00`. 2. Transfer `10000.01`.
- **Expected:** Step 1 succeeds. Step 2 is rejected with "The amount exceeds the $10,000.00 transaction limit." and nothing changes.

### TC-18 – Transfer with invalid formats ✱

- **Steps:** Try `abc`, `1.001`, `1e3`, `12,50`.
- **Expected:** Each is rejected with "Please enter a valid amount." No balance changes.

### TC-19 – Transfer with an empty amount ✱

- **Steps:** Leave *Amount* empty and click **Transfer**.
- **Expected:** "The amount cannot be empty." appears above the form. No request changes balances.

### TC-20 – Insufficient funds ✱

- **Preconditions:** Note the CHECKING balance (e.g. $900.00).
- **Steps:** Transfer balance + $0.01 (e.g. `900.01`).
- **Expected:** "Error!" and "Insufficient funds." (API: HTTP 422). Both balances stay unchanged.

### TC-21 – Transfer exactly the full balance ✱

- **Steps:** Transfer exactly the current balance (e.g. `900.00`).
- **Expected:** Success. The source balance becomes **$0.00**, not negative.

### TC-22 – Source and destination are the same account ✱

- **Steps:** Choose the same account in *From* and *To*, amount `1.00`.
- **Expected:** "Source and destination accounts must be different." No transactions are created.

### TC-23 – Transfer appears in both accounts' activity and total is unchanged

- **Steps:** 1. Note the overview Total. 2. Transfer `12.34`. 3. Open the activity of both accounts. 4. Check the Total again.
- **Expected:** The source shows "Funds Transfer Sent" with $12.34 in Debit. The destination shows "Funds Transfer Received" with $12.34 in Credit. The Total is unchanged.

### TC-24 – Successful bill payment

- **Steps:** 1. Open **Bill Pay**. 2. Fill in the payee details and the account number twice (matching), amount `64.99`, and choose a From account. 3. Click **Send Payment**.
- **Expected:** "Bill Payment Complete" and "Bill Payment to {payee} in the amount of $64.99 from account {id} was successful." The account is debited $64.99, and the activity shows "Bill Payment to {payee}".

### TC-25 – Double-click "Send Payment" charges only once ✱

- **Steps:** Fill in a valid payment (amount `30.00`) and **double-click** **Send Payment** quickly.
- **Expected:** One confirmation. The account is debited **once** ($30.00), and the activity has exactly one matching row. API: replaying the same request with the same `Idempotency-Key` returns HTTP 409 "Duplicate payment detected".
