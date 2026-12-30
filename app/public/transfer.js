// Transfer Funds page logic (same flow as ParaBank's transfer.jsp, plus working client-side validation).
(function () {
  const $ = (sel) => document.querySelector(sel);
  const errorBox = document.getElementById('amount.errors'); // id contains a dot, so getElementById is used

  function show(id) {
    for (const panel of ['showForm', 'showResult', 'showError']) {
      document.getElementById(panel).style.display = panel === id ? '' : 'none';
    }
  }

  function formatCurrency(amount) {
    const n = Number(amount);
    return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2);
  }

  async function loadAccounts() {
    const res = await fetch(`services_proxy/bank/customers/${window.CUSTOMER_ID}/accounts`);
    const accounts = await res.json();
    for (const select of [$('#fromAccountId'), $('#toAccountId')]) {
      for (const a of accounts) select.add(new Option(String(a.id), String(a.id)));
    }
    document.body.dataset.accountsLoaded = 'true';
  }

  $('#transferForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.style.display = 'none';
    const amount = $('#amount').value.trim();
    const from = $('#fromAccountId').value;
    const to = $('#toAccountId').value;

    if (amount === '') {
      errorBox.textContent = 'The amount cannot be empty.';
      errorBox.style.display = '';
      return;
    }
    const button = $('#transferForm input[type=submit]');
    button.disabled = true; // prevents accidental double submit
    try {
      const url = `services_proxy/bank/transfer?fromAccountId=${encodeURIComponent(from)}&toAccountId=${encodeURIComponent(to)}&amount=${encodeURIComponent(amount)}`;
      const res = await fetch(url, { method: 'POST' });
      const text = await res.text();
      if (!res.ok) {
        $('#showError .error').textContent = text;
        show('showError');
        return;
      }
      $('#amountResult').textContent = formatCurrency(amount);
      $('#fromAccountIdResult').textContent = from;
      $('#toAccountIdResult').textContent = to;
      show('showResult');
    } finally {
      button.disabled = false;
    }
  });

  loadAccounts();
})();
