const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const defaultState = {
  roommates: ['You', 'Roommate 1', 'Roommate 2', 'Roommate 3'],
  expenses: [
    { id: crypto.randomUUID(), name: 'Welcome groceries', amount: 64.8, paidBy: 'You', receipt: '', createdAt: new Date().toISOString() },
  ],
};

let state = loadState();

const expenseForm = document.querySelector('#expenseForm');
const roommateForm = document.querySelector('#roommateForm');
const clearData = document.querySelector('#clearData');

function loadState() {
  const saved = localStorage.getItem('roomieSplitState');
  return saved ? JSON.parse(saved) : defaultState;
}

function saveState() {
  localStorage.setItem('roomieSplitState', JSON.stringify(state));
}

function initials(name) {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

function render() {
  const total = state.expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const perPerson = state.roommates.length ? total / state.roommates.length : 0;

  document.querySelector('#totalSpent').textContent = currency.format(total);
  document.querySelector('#perPerson').textContent = `${currency.format(perPerson)} each`;

  renderRoommates(total, perPerson);
  renderPayerOptions();
  renderExpenses();
  renderSettlements(perPerson);
}

function renderRoommates(total, perPerson) {
  const list = document.querySelector('#roommateList');
  list.innerHTML = state.roommates.map((name) => {
    const paid = paidBy(name);
    const balance = paid - perPerson;
    return `<li>
      <div><span class="avatar">${escapeHtml(initials(name))}</span><strong>${escapeHtml(name)}</strong><p class="meta">Paid ${currency.format(paid)} of ${currency.format(total)}</p></div>
      <strong>${balance >= 0 ? 'Gets back' : 'Owes'} ${currency.format(Math.abs(balance))}</strong>
    </li>`;
  }).join('');
}

function renderPayerOptions() {
  document.querySelector('#paidBy').innerHTML = state.roommates
    .map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
}

function renderExpenses() {
  const list = document.querySelector('#expenseList');
  if (!state.expenses.length) {
    list.innerHTML = '<div class="empty">No expenses yet. Add the first bill with a receipt picture.</div>';
    return;
  }

  list.innerHTML = state.expenses.map((expense) => `<article class="expense-item">
    <div class="expense-main">
      ${expense.receipt ? `<img class="receipt-thumb" alt="Receipt for ${escapeHtml(expense.name)}" src="${expense.receipt}" />` : '<span class="receipt-thumb avatar">🧾</span>'}
      <div><strong>${escapeHtml(expense.name)}</strong><p class="meta">Paid by ${escapeHtml(expense.paidBy)} • ${new Date(expense.createdAt).toLocaleDateString()}</p></div>
    </div>
    <div><span class="amount">${currency.format(expense.amount)}</span><button class="danger" type="button" data-delete="${expense.id}">Delete</button></div>
  </article>`).join('');
}

function renderSettlements(perPerson) {
  const balances = state.roommates.map((name) => ({ name, balance: paidBy(name) - perPerson }));
  const debtors = balances.filter((person) => person.balance < -0.01).sort((a, b) => a.balance - b.balance);
  const creditors = balances.filter((person) => person.balance > 0.01).sort((a, b) => b.balance - a.balance);
  const settlements = [];

  debtors.forEach((debtor) => {
    creditors.forEach((creditor) => {
      if (debtor.balance >= -0.01 || creditor.balance <= 0.01) return;
      const amount = Math.min(Math.abs(debtor.balance), creditor.balance);
      debtor.balance += amount;
      creditor.balance -= amount;
      settlements.push(`${escapeHtml(debtor.name)} pays ${escapeHtml(creditor.name)} ${currency.format(amount)}`);
    });
  });

  document.querySelector('#settlementList').innerHTML = settlements.length
    ? settlements.map((text) => `<div class="settlement">${text}</div>`).join('')
    : '<div class="empty">Everyone is settled up.</div>';
}

function paidBy(name) {
  return state.expenses.filter((expense) => expense.paidBy === name).reduce((sum, expense) => sum + expense.amount, 0);
}

expenseForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const receiptFile = document.querySelector('#receiptInput').files[0];
  const receipt = receiptFile ? await fileToDataUrl(receiptFile) : '';
  state.expenses.unshift({
    id: crypto.randomUUID(),
    name: document.querySelector('#expenseName').value.trim(),
    amount: Number(document.querySelector('#expenseAmount').value),
    paidBy: document.querySelector('#paidBy').value,
    receipt,
    createdAt: new Date().toISOString(),
  });
  expenseForm.reset();
  saveState();
  render();
});

roommateForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = document.querySelector('#roommateName').value.trim();
  if (name && !state.roommates.includes(name)) {
    state.roommates.push(name);
    document.querySelector('#roommateName').value = '';
    saveState();
    render();
  }
});

document.querySelector('#expenseList').addEventListener('click', (event) => {
  const id = event.target.dataset.delete;
  if (!id) return;
  state.expenses = state.expenses.filter((expense) => expense.id !== id);
  saveState();
  render();
});

clearData.addEventListener('click', () => {
  state = defaultState;
  saveState();
  render();
});

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(reader.result));
    reader.readAsDataURL(file);
  });
}

render();
