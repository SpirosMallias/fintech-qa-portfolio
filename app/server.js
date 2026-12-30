'use strict';
/**
 * Local ParaBank-compatible test bank.
 *
 *   npm run start:bank      -> http://localhost:3000/parabank/index.htm
 *
 * Why it exists: the public ParaBank demo is shared by everyone (balances are polluted, data
 * is reset at random) and could not be reached from the CI sandbox used to build this project.
 * A local copy gives deterministic, isolated test data while keeping ParaBank's selectors and API.
 */
const path = require('node:path');
const express = require('express');
const store = require('./store');
const session = require('./session');
const views = require('./views');
const { createApiRouter } = require('./api');

const PORT = Number(process.env.PORT || 3000);

function requireLogin(req, res, next) {
  const customer = store.getCustomer(session.getCustomerId(req));
  if (!customer) return res.redirect('/parabank/index.htm');
  req.customer = customer;
  next();
}

function validateRegistration(body) {
  const errors = {};
  const requiredMessages = {
    'customer.firstName': 'First name is required.',
    'customer.lastName': 'Last name is required.',
    'customer.address.street': 'Address is required.',
    'customer.address.city': 'City is required.',
    'customer.address.state': 'State is required.',
    'customer.address.zipCode': 'Zip Code is required.',
    'customer.ssn': 'Social Security Number is required.',
    'customer.username': 'Username is required.',
    'customer.password': 'Password is required.',
    repeatedPassword: 'Password confirmation is required.',
  };
  for (const [name, message] of Object.entries(requiredMessages)) {
    if (!String(body[name] || '').trim()) errors[name] = message;
  }
  if (!errors.repeatedPassword && !errors['customer.password'] && body['customer.password'] !== body.repeatedPassword) {
    errors.repeatedPassword = 'Passwords did not match.';
  }
  if (!errors['customer.username'] && store.findCustomerByUsername(body['customer.username'])) {
    errors['customer.username'] = 'This username already exists.';
  }
  return errors;
}

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use('/parabank', express.urlencoded({ extended: false }));
  app.use('/parabank/static', express.static(path.join(__dirname, 'public')));

  // REST API (open, like ParaBank) and session-protected proxy used by the UI pages.
  app.use('/parabank/services/bank', createApiRouter({ requireSession: false }));
  app.use('/parabank/services_proxy/bank', createApiRouter({ requireSession: true }));

  app.get(['/', '/parabank', '/parabank/'], (req, res) => res.redirect('/parabank/index.htm'));
  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  app.get('/parabank/index.htm', (req, res) => {
    if (store.getCustomer(session.getCustomerId(req))) return res.redirect('/parabank/overview.htm');
    res.send(views.homePage());
  });

  app.post('/parabank/login.htm', (req, res) => {
    const { username = '', password = '' } = req.body || {};
    if (!username.trim() || !password.trim()) {
      return res.send(views.homePage({ error: 'Please enter a username and password.' }));
    }
    const customer = store.authenticate(username, password);
    if (!customer) return res.send(views.homePage({ error: 'The username and password could not be verified.' }));
    session.start(res, customer.id);
    res.redirect('/parabank/overview.htm');
  });

  app.get('/parabank/logout.htm', (req, res) => {
    session.end(req, res);
    res.redirect('/parabank/index.htm');
  });

  app.get('/parabank/register.htm', (req, res) => res.send(views.registerPage()));

  app.post('/parabank/register.htm', (req, res) => {
    const body = req.body || {};
    const errors = validateRegistration(body);
    if (Object.keys(errors).length) return res.send(views.registerPage({ values: body, errors }));
    const customer = store.createCustomer({
      firstName: body['customer.firstName'],
      lastName: body['customer.lastName'],
      street: body['customer.address.street'],
      city: body['customer.address.city'],
      state: body['customer.address.state'],
      zipCode: body['customer.address.zipCode'],
      phoneNumber: body['customer.phoneNumber'],
      ssn: body['customer.ssn'],
      username: body['customer.username'],
      password: body['customer.password'],
    });
    session.start(res, customer.id);
    res.send(views.registeredPage(customer));
  });

  app.get('/parabank/overview.htm', requireLogin, (req, res) => {
    res.send(views.overviewPage(req.customer, store.getAccountsForCustomer(req.customer.id)));
  });

  app.get('/parabank/activity.htm', requireLogin, (req, res) => {
    const account = store.getAccount(req.query.id);
    if (!account || account.customerId !== req.customer.id) {
      return res.status(404).send(views.homePage({ error: `Could not find account # ${req.query.id}` }));
    }
    res.send(views.activityPage(req.customer, account, store.getTransactions(account.id)));
  });

  app.get('/parabank/transfer.htm', requireLogin, (req, res) => res.send(views.transferPage(req.customer)));

  app.get('/parabank/billpay.htm', requireLogin, (req, res) => {
    const ids = store.getAccountsForCustomer(req.customer.id).map((a) => ({ id: a.id }));
    res.send(views.billPayPage(req.customer, ids));
  });

  return app;
}

if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`Local ParaBank test bank running at http://localhost:${PORT}/parabank/index.htm`);
  });
}

module.exports = { createApp };
