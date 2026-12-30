'use strict';
/**
 * Server-rendered HTML pages. The element ids, form names and messages are copied from
 * upstream ParaBank (JSP sources + messages.properties) so the same Page Objects work on both.
 */
const { formatCents } = require('./rules');

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

const STYLE = `
  body{font-family:Arial,Helvetica,sans-serif;margin:0;background:#f4f6f8;color:#222}
  #topPanel{background:#0b4f6c;color:#fff;padding:14px 24px}
  #topPanel .logo{font-size:22px;font-weight:bold}
  #topPanel .caption{font-size:12px;opacity:.8}
  #bodyPanel{display:flex;gap:24px;padding:24px;max-width:1100px}
  #leftPanel{width:240px;background:#fff;padding:16px;border-radius:6px}
  #rightPanel{flex:1;background:#fff;padding:16px 24px;border-radius:6px}
  .title{color:#0b4f6c;font-size:20px}
  .error{color:#b00020}
  .input{padding:4px;margin:2px 0}
  .button{background:#0b4f6c;color:#fff;border:0;padding:6px 14px;border-radius:4px;cursor:pointer}
  .button:disabled{opacity:.5}
  table{border-collapse:collapse} td,th{padding:4px 10px;text-align:left}
  #accountTable td,#accountTable th,#transactionTable td,#transactionTable th{border-bottom:1px solid #ddd}
  #footerPanel{font-size:11px;color:#777;padding:0 24px 24px}
`;

function layout({ title, customer, body, scripts = '' }) {
  const left = customer
    ? `<p class="smallText"><b>Welcome</b> ${esc(customer.firstName)} ${esc(customer.lastName)}</p>
       <h2>Account Services</h2>
       <ul>
         <li><a href="overview.htm">Accounts Overview</a></li>
         <li><a href="transfer.htm">Transfer Funds</a></li>
         <li><a href="billpay.htm">Bill Pay</a></li>
         <li><a href="logout.htm">Log Out</a></li>
       </ul>`
    : `<div id="loginPanel">
         <h2>Customer Login</h2>
         <form method="post" action="login.htm" name="login">
           <div class="login"><p><b>Username</b></p><input type="text" class="input" name="username"></div>
           <div class="login"><p><b>Password</b></p><input type="password" class="input" name="password"></div>
           <div class="login"><input type="submit" class="button" value="Log In"></div>
         </form>
         <p><a href="register.htm">Register</a></p>
       </div>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>ParaBank | ${esc(title)}</title><style>${STYLE}</style></head>
<body><div id="mainPanel">
  <div id="topPanel"><div class="logo">ParaBank <small>(local test environment)</small></div>
    <div class="caption">Demo banking app for QA practice. No real money or personal data.</div></div>
  <div id="bodyPanel">
    <div id="leftPanel">${left}</div>
    <div id="rightPanel">${body}</div>
  </div>
  <div id="footerPanel">Reproducible local stand-in for the Parasoft ParaBank demo.</div>
</div>${scripts}</body></html>`;
}

function homePage({ error } = {}) {
  const body = error
    ? `<h1 class="title">Error!</h1><p class="error">${esc(error)}</p>`
    : `<h1 class="title">Welcome to ParaBank</h1><p>Log in or register to manage your test accounts.</p>`;
  return layout({ title: 'Welcome | Online Banking', body });
}

const REGISTER_FIELDS = [
  ['customer.firstName', 'First Name:'],
  ['customer.lastName', 'Last Name:'],
  ['customer.address.street', 'Address:'],
  ['customer.address.city', 'City:'],
  ['customer.address.state', 'State:'],
  ['customer.address.zipCode', 'Zip Code:'],
  ['customer.phoneNumber', 'Phone #:'],
  ['customer.ssn', 'SSN:'],
  ['customer.username', 'Username:'],
  ['customer.password', 'Password:'],
  ['repeatedPassword', 'Confirm:'],
];

function registerPage({ values = {}, errors = {} } = {}) {
  const rows = REGISTER_FIELDS.map(([name, label]) => {
    const type = /password/i.test(name) ? 'password' : 'text';
    const value = type === 'password' ? '' : esc(values[name]);
    const err = errors[name] ? `<span id="${name}.errors" class="error">${esc(errors[name])}</span>` : '';
    return `<tr><td align="right">${label}</td>
      <td><input id="${name}" name="${name}" class="input" type="${type}" value="${value}"></td><td>${err}</td></tr>`;
  }).join('\n');
  const body = `<h1 class="title">Signing up is easy!</h1>
    <p>If you have an account with us you can sign-up for free instant online access.</p>
    <form id="customerForm" method="post" action="register.htm"><table class="form2">${rows}
      <tr><td></td><td><input type="submit" class="button" value="Register"></td></tr></table></form>`;
  return layout({ title: 'Register for Free Online Account Access', body });
}

function registeredPage(customer) {
  const body = `<h1 class="title">Welcome ${esc(customer.username)}</h1>
    <p>Your account was created successfully. You are now logged in.</p>`;
  return layout({ title: 'Customer Created', customer, body });
}

function overviewPage(customer, accounts) {
  const total = accounts.reduce((sum, a) => sum + a.balanceCents, 0);
  const rows = accounts
    .map(
      (a) => `<tr><td><a href="activity.htm?id=${a.id}">${a.id}</a></td>
        <td>${formatCents(a.balanceCents)}</td><td>${formatCents(Math.max(a.balanceCents, 0))}</td></tr>`
    )
    .join('\n');
  const body = `<div id="showOverview"><h1 class="title">Accounts Overview</h1>
    <table id="accountTable" class="gridtable">
      <thead><tr><th>Account</th><th>Balance*</th><th>Available Amount</th></tr></thead>
      <tbody>${rows}
        <tr><td align="right"><b>Total</b></td><td><b>${formatCents(total)}</b></td><td></td></tr>
      </tbody></table>
    <p class="smallText">*Balance includes deposits that may be subject to holds</p></div>`;
  return layout({ title: 'Accounts Overview', customer, body });
}

function activityPage(customer, account, transactions) {
  const rows = transactions
    .map(
      (t) => `<tr><td>${esc(t.date.slice(0, 10))}</td><td><a href="#">${esc(t.description)}</a></td>
        <td>${t.type === 'Debit' ? formatCents(t.amountCents) : ''}</td>
        <td>${t.type === 'Credit' ? formatCents(t.amountCents) : ''}</td></tr>`
    )
    .join('\n');
  const body = `<div id="accountDetails"><h1 class="title">Account Details</h1>
      <table><tr><td align="right">Account Number:</td><td id="accountId">${account.id}</td></tr>
        <tr><td align="right">Account Type:</td><td id="accountType">${account.type}</td></tr>
        <tr><td align="right">Balance:</td><td id="balance">${formatCents(account.balanceCents)}</td></tr>
        <tr><td align="right">Available:</td><td id="availableBalance">${formatCents(Math.max(account.balanceCents, 0))}</td></tr></table></div>
    <div id="accountActivity"><h1 class="title">Account Activity</h1>
      <table id="transactionTable" class="gridtable">
        <thead><tr><th>Date</th><th>Transaction</th><th>Debit (-)</th><th>Credit (+)</th></tr></thead>
        <tbody>${rows}</tbody></table>
      ${transactions.length === 0 ? '<p id="noTransactions">No transactions found.</p>' : ''}</div>`;
  return layout({ title: 'Account Activity', customer, body });
}

function transferPage(customer) {
  const body = `<div id="transferApp">
    <div id="showForm"><h1 class="title">Transfer Funds</h1>
      <p id="amount.errors" class="error" style="display:none"></p>
      <form id="transferForm">
        <p><b>Amount:</b> $<input id="amount" type="text" name="input"></p>
        <div>From account # <select id="fromAccountId" class="input"></select>
             to account # <select id="toAccountId" class="input"></select></div><br>
        <div><input type="submit" class="button" value="Transfer"></div>
      </form></div>
    <div id="showResult" style="display:none"><h1 class="title">Transfer Complete!</h1>
      <p><span id="amountResult"></span> has been transferred from account #<span id="fromAccountIdResult"></span>
         to account #<span id="toAccountIdResult"></span>.</p>
      <p>See Account Activity for more details.</p></div>
    <div id="showError" style="display:none"><h1 class="title">Error!</h1><p class="error"></p></div>
  </div>`;
  const scripts = `<script>window.CUSTOMER_ID=${Number(customer.id)};</script><script src="static/transfer.js"></script>`;
  return layout({ title: 'Transfer Funds', customer, body, scripts });
}

function billPayPage(customer, accounts) {
  const field = (name, label, errors) => `<tr><td align="right"><b>${label}:</b></td>
      <td><input class="input" name="${name}"></td><td>${errors}</td></tr>`;
  const req = (id, msg) => `<span style="display:none" id="validationModel-${id}" class="error">${msg}</span>`;
  const options = accounts.map((a) => `<option value="${a.id}">${a.id}</option>`).join('');
  const body = `<div id="billpayForm"><h1 class="title">Bill Payment Service</h1>
      <p>Enter payee information</p>
      <form><table class="form2">
        ${field('payee.name', 'Payee Name', req('name', 'Payee name is required.'))}
        ${field('payee.address.street', 'Address', req('address', 'Address is required.'))}
        ${field('payee.address.city', 'City', req('city', 'City is required.'))}
        ${field('payee.address.state', 'State', req('state', 'State is required.'))}
        ${field('payee.address.zipCode', 'Zip Code', req('zipCode', 'Zip Code is required.'))}
        ${field('payee.phoneNumber', 'Phone #', req('phoneNumber', 'Phone number is required.'))}
        ${field('payee.accountNumber', 'Account #', req('account-empty', 'Account number is required.') + req('account-invalid', 'Please enter a valid number.'))}
        ${field('verifyAccount', 'Verify Account #', req('verifyAccount-empty', 'Account number is required.') + req('verifyAccount-invalid', 'Please enter a valid number.') + req('verifyAccount-mismatch', 'The account numbers do not match.'))}
        ${field('amount', 'Amount: $', req('amount-empty', 'The amount cannot be empty.') + req('amount-invalid', 'Please enter a valid amount.'))}
        <tr><td align="right"><b>From account #:</b></td><td><select name="fromAccountId" class="input">${options}</select></td></tr>
        <tr><td></td><td><input type="button" class="button" value="Send Payment"></td></tr>
      </table></form></div>
    <div id="billpayResult" style="display:none"><h1 class="title">Bill Payment Complete</h1>
      <p>Bill Payment to <span id="payeeName"></span> in the amount of <span id="amount"></span>
         from account <span id="fromAccountId"></span> was successful.</p>
      <p>See Account Activity for more details.</p></div>
    <div id="billpayError" style="display:none"><h1 class="title">Error!</h1><p class="error"></p></div>`;
  return layout({ title: 'Bill Pay', customer, body, scripts: '<script src="static/billpay.js"></script>' });
}

module.exports = { homePage, registerPage, registeredPage, overviewPage, activityPage, transferPage, billPayPage };
