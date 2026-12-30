# Bug Report Template

Copy this template for every defect. The same template is available as a GitHub issue form in `.github/ISSUE_TEMPLATE/bug_report.md`.

```markdown
**Bug ID:** BUG-___                     **Date found:** YYYY-MM-DD
**Reporter:**                            **Assigned to:**
**Environment:** local test bank / ParaBank demo · URL · browser + version · OS · build/commit
**Severity:** Critical | High | Medium | Low      **Priority:** P1 | P2 | P3 | P4
**Status:** New | Open | In Progress | Fixed | Verified | Closed | Rejected
**Related test case / requirement:** TC-__ / R__ / automated test UI-__ or API-__

### Title
<What is wrong> when <action> in <area>
(e.g. "Negative transfer amount moves money in reverse direction on Transfer Funds")

### Preconditions
- Customer with CHECKING #____ ($900.00) and SAVINGS #____ ($100.00)

### Steps to reproduce
1.
2.
3.

### Test data
(Fake data only. Never paste real card numbers, SSNs or production passwords.)

### Expected result
(Quote the requirement or test case.)

### Actual result
(Exact message, HTTP status, balances before/after.)

### Evidence
- Screenshot / Playwright trace (`npx playwright show-trace <trace.zip>`)
- API request + response (curl or Playwright log)
- Console / network errors

### Reproducibility
Always | Intermittent (x out of y attempts) | Once

### Impact / notes
(Who is affected, financial risk, workaround if any.)
```

## Severity guide (FinTech)

| Severity | Meaning | Example |
|---|---|---|
| **Critical** | Money is lost, created or moved without authorization; security breach | Overdraft allowed; negative transfer reverses money; another customer's account readable |
| **High** | A core banking flow is blocked or gives wrong results, with no workaround | Transfer confirmation shown but balance not updated |
| **Medium** | Wrong validation or message, but a workaround exists | Wrong error text for an empty amount |
| **Low** | Cosmetic / typo | Misaligned table column |

## Writing good bug reports – checklist

- [ ] One bug per report
- [ ] Title says *what* and *where*
- [ ] Steps can be followed by someone who has never seen the app
- [ ] Expected result refers to a requirement, not an opinion
- [ ] Balances before/after are included for any money-related bug
- [ ] Evidence is attached (trace/screenshot/API response)
- [ ] No real personal or financial data
