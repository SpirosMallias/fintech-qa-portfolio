// Bill Pay page logic. Field names and validation messages follow ParaBank's billpay.jsp.
// Duplicate-payment protection: one Idempotency-Key per form instance + button disabled while sending.
(function () {
  const field = (name) => document.querySelector(`[name="${name}"]`);
  const byId = (id) => document.getElementById(id);
  const idempotencyKey = (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()) + Math.random();
  const button = document.querySelector('#billpayForm input[type=button]');
  let submitted = false;

  const required = {
    name: 'payee.name',
    address: 'payee.address.street',
    city: 'payee.address.city',
    state: 'payee.address.state',
    zipCode: 'payee.address.zipCode',
    phoneNumber: 'payee.phoneNumber',
  };

  function numberState(value) {
    if (value.trim() === '') return 'empty';
    if (Number.isNaN(Number(value))) return 'invalid';
    return null;
  }

  function validate() {
    document.querySelectorAll('[id^="validationModel-"]').forEach((el) => (el.style.display = 'none'));
    let valid = true;
    const flag = (id) => {
      byId(`validationModel-${id}`).style.display = '';
      valid = false;
    };
    for (const [id, name] of Object.entries(required)) if (field(name).value.trim() === '') flag(id);
    const account = field('payee.accountNumber').value;
    const verify = field('verifyAccount').value;
    const amount = field('amount').value;
    if (numberState(account)) flag(`account-${numberState(account)}`);
    if (numberState(verify)) flag(`verifyAccount-${numberState(verify)}`);
    else if (account !== verify) flag('verifyAccount-mismatch');
    if (numberState(amount)) flag(`amount-${numberState(amount)}`);
    return valid;
  }

  button.addEventListener('click', async () => {
    if (submitted || !validate()) return;
    submitted = true;
    button.disabled = true;
    const payee = {
      name: field('payee.name').value,
      address: {
        street: field('payee.address.street').value,
        city: field('payee.address.city').value,
        state: field('payee.address.state').value,
        zipCode: field('payee.address.zipCode').value,
      },
      phoneNumber: field('payee.phoneNumber').value,
      accountNumber: Number(field('payee.accountNumber').value),
    };
    const accountId = field('fromAccountId').value;
    const amount = field('amount').value.trim();
    const res = await fetch(`services_proxy/bank/billpay?accountId=${encodeURIComponent(accountId)}&amount=${encodeURIComponent(amount)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payee),
    });
    byId('billpayForm').style.display = 'none';
    if (!res.ok) {
      document.querySelector('#billpayError .error').textContent = await res.text();
      byId('billpayError').style.display = '';
      return;
    }
    const result = await res.json();
    byId('payeeName').textContent = result.payeeName;
    byId('amount').textContent = '$' + Number(result.amount).toFixed(2);
    byId('fromAccountId').textContent = result.accountId;
    byId('billpayResult').style.display = '';
  });
})();
