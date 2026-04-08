// Simple SmartPOS demo
// "Backend" is simulated with localStorage

const STORAGE_KEY = 'smartpos_demo_v1';

let db = {
  stores: [],
  products: [],
  customers: [],
  sales: [],
  pendingBills: [],
  cashSessions: [],
  settings: {}
};

let currentStoreId = null;
let currentCart = {
  items: [],
  billDiscount: 0,
  customerId: null
};

// ------- persistence --------
function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      db = JSON.parse(raw);
    }
  } catch (e) {
    console.error('Failed to load db', e);
  }
}

function saveDb() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

// Utility to generate id
function uid(prefix) {
  return prefix + '_' + Math.random().toString(36).slice(2, 9);
}

function formatMoney(v) {
  return (v || 0).toFixed(2);
}

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

// ------- stores --------
function ensureStore() {
  if (!db.stores || db.stores.length === 0) {
    const id = uid('store');
    db.stores.push({ id, name: 'Main Store' });
    currentStoreId = id;
    saveDb();
  } else if (!currentStoreId) {
    currentStoreId = db.stores[0].id;
  }
}

function renderStores() {
  const sel = document.getElementById('storeSelect');
  sel.innerHTML = '';
  db.stores.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.name;
    if (s.id === currentStoreId) opt.selected = true;
    sel.appendChild(opt);
  });
}

function handleNewStore() {
  openModal('New Store', (body) => {
    body.innerHTML = `
      <div class="field">
        <label>Store Name</label>
        <input id="storeNameInput" />
      </div>
    `;
  }, () => {
    const name = document.getElementById('storeNameInput').value.trim() || 'Store';
    const id = uid('store');
    db.stores.push({ id, name });
    currentStoreId = id;
    saveDb();
    renderStores();
    refreshAllViews();
  });
}

// ------- products --------
function addOrEditProduct(existing) {
  openModal(existing ? 'Edit Product' : 'New Product', (body) => {
    const p = existing || { name: '', barcode: '', category: '', price: 0, stock: 0 };
    body.innerHTML = `
      <div class="field">
        <label>Name</label>
        <input id="prodNameInput" value="${p.name}" />
      </div>
      <div class="field">
        <label>Barcode</label>
        <input id="prodBarcodeInput" value="${p.barcode || ''}" />
      </div>
      <div class="field">
        <label>Category</label>
        <input id="prodCategoryInput" value="${p.category || ''}" />
      </div>
      <div class="field">
        <label>Price</label>
        <input id="prodPriceInput" type="number" step="0.01" value="${p.price || 0}" />
      </div>
      <div class="field">
        <label>Stock</label>
        <input id="prodStockInput" type="number" step="1" value="${p.stock || 0}" />
      </div>
    `;
  }, () => {
    const name = document.getElementById('prodNameInput').value.trim();
    if (!name) return;
    const barcode = document.getElementById('prodBarcodeInput').value.trim();
    const category = document.getElementById('prodCategoryInput').value.trim();
    const price = parseFloat(document.getElementById('prodPriceInput').value) || 0;
    const stock = parseInt(document.getElementById('prodStockInput').value) || 0;

    if (existing) {
      existing.name = name;
      existing.barcode = barcode;
      existing.category = category;
      existing.price = price;
      existing.stock = stock;
    } else {
      db.products.push({
        id: uid('prod'),
        storeId: currentStoreId,
        name,
        barcode,
        category,
        price,
        stock
      });
    }
    saveDb();
    renderProducts();
    renderProductTiles();
  });
}

function renderProducts() {
  const body = document.getElementById('productsTableBody');
  body.innerHTML = '';
  db.products
    .filter((p) => p.storeId === currentStoreId)
    .forEach((p) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.name}</td>
        <td>${p.barcode || '-'}</td>
        <td>${p.category || '-'}</td>
        <td>${formatMoney(p.price)}</td>
        <td>${p.stock}</td>
        <td><button class="btn sm secondary" data-id="${p.id}">Edit</button></td>
      `;
      body.appendChild(tr);
    });

  body.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const prod = db.products.find((p) => p.id === id);
      if (prod) addOrEditProduct(prod);
    });
  });
}

function renderProductTiles() {
  const list = document.getElementById('productList');
  const search = document.getElementById('productSearch').value.toLowerCase();
  list.innerHTML = '';
  db.products
    .filter((p) => p.storeId === currentStoreId)
    .filter((p) => {
      if (!search) return true;
      return (
        p.name.toLowerCase().includes(search) ||
        (p.barcode && p.barcode.toLowerCase().includes(search)) ||
        (p.category && p.category.toLowerCase().includes(search))
      );
    })
    .forEach((p) => {
      const div = document.createElement('div');
      div.className = 'product-tile';
      div.innerHTML = `
        <div class="product-name">${p.name}</div>
        <div class="product-meta">₹${formatMoney(p.price)} · Stock: ${p.stock}</div>
        <div class="product-meta">${p.category || ''}</div>
      `;
      div.addEventListener('click', () => addProductToCart(p));
      list.appendChild(div);
    });
}

// ------- customers --------
function addOrEditCustomer(existing) {
  openModal(existing ? 'Edit Customer' : 'New Customer', (body) => {
    const c = existing || { name: '', phone: '', email: '' };
    body.innerHTML = `
      <div class="field">
        <label>Name</label>
        <input id="custNameInput" value="${c.name}" />
      </div>
      <div class="field">
        <label>Phone</label>
        <input id="custPhoneInput" value="${c.phone || ''}" />
      </div>
      <div class="field">
        <label>Email</label>
        <input id="custEmailInput" value="${c.email || ''}" />
      </div>
    `;
  }, () => {
    const name = document.getElementById('custNameInput').value.trim();
    if (!name) return;
    const phone = document.getElementById('custPhoneInput').value.trim();
    const email = document.getElementById('custEmailInput').value.trim();

    if (existing) {
      existing.name = name;
      existing.phone = phone;
      existing.email = email;
    } else {
      db.customers.push({
        id: uid('cust'),
        storeId: currentStoreId,
        name,
        phone,
        email
      });
    }
    saveDb();
    renderCustomers();
    renderCustomerSelect();
  });
}

function renderCustomers() {
  const body = document.getElementById('customersTableBody');
  body.innerHTML = '';
  db.customers
    .filter((c) => c.storeId === currentStoreId)
    .forEach((c) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${c.name}</td>
        <td>${c.phone || '-'}</td>
        <td>${c.email || '-'}</td>
        <td><button class="btn sm secondary" data-id="${c.id}">Edit</button></td>
      `;
      body.appendChild(tr);
    });

  body.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const cust = db.customers.find((c) => c.id === id);
      if (cust) addOrEditCustomer(cust);
    });
  });
}

function renderCustomerSelect() {
  const sel = document.getElementById('customerSelect');
  const current = sel.value;
  sel.innerHTML = '<option value="">Walk-in Customer</option>';
  db.customers
    .filter((c) => c.storeId === currentStoreId)
    .forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      sel.appendChild(opt);
    });
  if (current) sel.value = current;
}

// ------- cart & sales --------
function addProductToCart(product) {
  const existing = currentCart.items.find((i) => i.productId === product.id);
  if (existing) {
    existing.qty += 1;
  } else {
    currentCart.items.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      qty: 1,
      discountPercent: 0
    });
  }
  renderCart();
}

function updateCartFromInputs() {
  const rows = document.querySelectorAll('#cartBody tr');
  rows.forEach((tr) => {
    const id = tr.getAttribute('data-id');
    const qtyInput = tr.querySelector('.cart-qty');
    const discInput = tr.querySelector('.cart-disc');
    const item = currentCart.items.find((i) => i.productId === id);
    if (item) {
      item.qty = parseFloat(qtyInput.value) || 1;
      item.discountPercent = parseFloat(discInput.value) || 0;
    }
  });
}

function renderCart() {
  const body = document.getElementById('cartBody');
  body.innerHTML = '';
  currentCart.items.forEach((item) => {
    const lineTotal = item.price * item.qty * (1 - (item.discountPercent || 0) / 100);
    const tr = document.createElement('tr');
    tr.setAttribute('data-id', item.productId);
    tr.innerHTML = `
      <td>${item.name}</td>
      <td><input class="cart-qty" type="number" min="1" step="1" value="${item.qty}" /></td>
      <td>${formatMoney(item.price)}</td>
      <td><input class="cart-disc" type="number" min="0" max="100" step="1" value="${item.discountPercent || 0}" /></td>
      <td>${formatMoney(lineTotal)}</td>
      <td><button class="btn sm secondary remove-line">✕</button></td>
    `;
    body.appendChild(tr);
  });

  body.querySelectorAll('.cart-qty, .cart-disc').forEach((input) => {
    input.addEventListener('change', () => {
      updateCartFromInputs();
      updateCartTotals();
    });
  });

  body.querySelectorAll('.remove-line').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tr = btn.closest('tr');
      const id = tr.getAttribute('data-id');
      currentCart.items = currentCart.items.filter((i) => i.productId !== id);
      renderCart();
    });
  });

  updateCartTotals();
}

function updateCartTotals() {
  const subtotal = currentCart.items.reduce((sum, item) => {
    return sum + item.price * item.qty * (1 - (item.discountPercent || 0) / 100);
  }, 0);
  const billDiscPercent = parseFloat(document.getElementById('billDiscountInput').value) || 0;
  currentCart.billDiscount = billDiscPercent;
  const discountAmount = subtotal * (billDiscPercent / 100);
  const grandTotal = subtotal - discountAmount;
  document.getElementById('subtotalSpan').textContent = formatMoney(subtotal);
  document.getElementById('discountSpan').textContent = formatMoney(discountAmount);
  document.getElementById('grandTotalSpan').textContent = formatMoney(grandTotal);
}

function clearCart() {
  currentCart.items = [];
  currentCart.billDiscount = 0;
  currentCart.customerId = null;
  document.getElementById('billDiscountInput').value = 0;
  renderCart();
}

function completeSale(method) {
  if (!currentCart.items.length) return;
  updateCartFromInputs();
  updateCartTotals();
  const total = parseFloat(document.getElementById('grandTotalSpan').textContent) || 0;
  const saleId = uid('sale');
  const sale = {
    id: saleId,
    storeId: currentStoreId,
    date: todayISO(),
    ts: Date.now(),
    items: JSON.parse(JSON.stringify(currentCart.items)),
    billDiscount: currentCart.billDiscount,
    paymentMethod: method,
    total,
    customerId: document.getElementById('customerSelect').value || null,
    type: 'sale'
  };
  db.sales.push(sale);
  // reduce stock
  sale.items.forEach((item) => {
    const prod = db.products.find((p) => p.id === item.productId);
    if (prod) prod.stock -= item.qty;
  });
  saveDb();
  clearCart();
  renderProducts();
  renderDashboard();
  alert('Sale completed. ID: ' + saleId);
}

function savePendingBill() {
  if (!currentCart.items.length) return;
  updateCartFromInputs();
  const total = currentCart.items.reduce((sum, item) => {
    return sum + item.price * item.qty * (1 - (item.discountPercent || 0) / 100);
  }, 0);
  const id = uid('pending');
  db.pendingBills.push({
    id,
    storeId: currentStoreId,
    created: new Date().toLocaleString(),
    note: document.getElementById('pendingNoteInput').value.trim(),
    items: JSON.parse(JSON.stringify(currentCart.items)),
    billDiscount: currentCart.billDiscount,
    customerId: document.getElementById('customerSelect').value || null,
    total
  });
  saveDb();
  clearCart();
  document.getElementById('pendingNoteInput').value = '';
  renderPendingBills();
  alert('Pending bill saved.');
}

function renderPendingBills() {
  const body = document.getElementById('pendingTableBody');
  body.innerHTML = '';
  db.pendingBills
    .filter((b) => b.storeId === currentStoreId)
    .forEach((b) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${b.id}</td>
        <td>${b.note || '-'}</td>
        <td>${b.items.length}</td>
        <td>${formatMoney(b.total)}</td>
        <td>${b.created}</td>
        <td>
          <button class="btn sm secondary" data-id="${b.id}" data-action="load">Load</button>
          <button class="btn sm secondary" data-id="${b.id}" data-action="delete">Delete</button>
        </td>
      `;
      body.appendChild(tr);
    });

  body.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const action = btn.getAttribute('data-action');
      const bill = db.pendingBills.find((b) => b.id === id);
      if (!bill) return;
      if (action === 'load') {
        currentCart.items = JSON.parse(JSON.stringify(bill.items));
        currentCart.billDiscount = bill.billDiscount;
        document.getElementById('billDiscountInput').value = bill.billDiscount || 0;
        document.getElementById('customerSelect').value = bill.customerId || '';
        renderCart();
      } else if (action === 'delete') {
        db.pendingBills = db.pendingBills.filter((b) => b.id !== id);
        saveDb();
        renderPendingBills();
      }
    });
  });
}

// ------- refunds --------
function createRefund() {
  const saleId = document.getElementById('refundSaleIdInput').value.trim();
  if (!saleId) return;
  const sale = db.sales.find((s) => s.id === saleId);
  if (!sale) {
    alert('Sale not found');
    return;
  }
  const refundId = uid('refund');
  const refund = {
    id: refundId,
    storeId: currentStoreId,
    date: todayISO(),
    ts: Date.now(),
    items: sale.items.map((it) => ({
      ...it,
      qty: -Math.abs(it.qty)
    })),
    billDiscount: sale.billDiscount,
    paymentMethod: sale.paymentMethod,
    total: -Math.abs(sale.total),
    customerId: sale.customerId || null,
    type: 'refund',
    originalSaleId: sale.id
  };
  db.sales.push(refund);
  // increase stock back
  refund.items.forEach((item) => {
    const prod = db.products.find((p) => p.id === item.productId);
    if (prod) prod.stock -= item.qty; // qty is negative
  });
  saveDb();
  renderProducts();
  renderDashboard();
  alert('Refund created: ' + refundId);
}

// ------- cash sessions --------
function getCurrentCashSession() {
  return db.cashSessions.find((s) => s.storeId === currentStoreId && !s.closedAt);
}

function toggleCashSession() {
  const now = new Date();
  const current = getCurrentCashSession();
  if (current) {
    current.closedAt = now.toISOString();
    saveDb();
  } else {
    const id = uid('shift');
    db.cashSessions.push({
      id,
      storeId: currentStoreId,
      openedAt: now.toISOString(),
      openedFloat: 0,
      movements: [],
      closedAt: null
    });
    saveDb();
  }
  renderCash();
}

function addCashMovement() {
  const s = getCurrentCashSession();
  if (!s) {
    alert('Open a shift first.');
    return;
  }
  const dir = document.getElementById('cashDirectionSelect').value;
  const amount = parseFloat(document.getElementById('cashAmountInput').value) || 0;
  const reason = document.getElementById('cashReasonInput').value.trim();
  if (!amount) return;
  s.movements.push({
    id: uid('mov'),
    ts: new Date().toISOString(),
    direction: dir,
    amount,
    reason
  });
  saveDb();
  document.getElementById('cashAmountInput').value = '';
  document.getElementById('cashReasonInput').value = '';
  renderCash();
}

function renderCash() {
  const statusSpan = document.getElementById('cashSessionStatus');
  const toggleBtn = document.getElementById('toggleCashSessionBtn');
  const info = document.getElementById('cashCurrentInfo');
  const movList = document.getElementById('cashMovementsList');
  const sessionsList = document.getElementById('cashSessionsList');

  const current = getCurrentCashSession();
  if (current) {
    statusSpan.textContent = 'Shift Open';
    statusSpan.style.background = '#16a34a';
    toggleBtn.textContent = 'Close Shift';
  } else {
    statusSpan.textContent = 'No Open Shift';
    statusSpan.style.background = '#6b7280';
    toggleBtn.textContent = 'Open Shift';
  }

  movList.innerHTML = '';
  info.innerHTML = '';
  sessionsList.innerHTML = '';

  if (current) {
    let totalIn = 0;
    let totalOut = 0;
    current.movements.forEach((m) => {
      if (m.direction === 'in') totalIn += m.amount;
      else totalOut += m.amount;
      const li = document.createElement('li');
      li.textContent = `${m.ts.slice(0, 19).replace('T', ' ')} · ${m.direction.toUpperCase()} · ₹${formatMoney(m.amount)} · ${m.reason}`;
      movList.appendChild(li);
    });

    info.innerHTML = `
      <div>Shift ID: ${current.id}</div>
      <div>Opened: ${current.openedAt.slice(0, 19).replace('T', ' ')}</div>
      <div>Cash In: ₹${formatMoney(totalIn)}</div>
      <div>Cash Out: ₹${formatMoney(totalOut)}</div>
    `;
  }

  db.cashSessions
    .filter((s) => s.storeId === currentStoreId)
    .slice()
    .sort((a, b) => (b.openedAt || '').localeCompare(a.openedAt || ''))
    .forEach((s) => {
      const li = document.createElement('li');
      li.textContent = `${s.id} · Opened: ${s.openedAt.slice(0, 19).replace('T', ' ')} · Closed: ${
        s.closedAt ? s.closedAt.slice(0, 19).replace('T', ' ') : 'Open'
      }`;
      sessionsList.appendChild(li);
    });
}

// ------- dashboard --------
function renderDashboard() {
  const today = todayISO();
  const salesToday = db.sales.filter((s) => s.date === today);
  let totalSales = 0;
  let billCount = 0;
  let refunds = 0;
  salesToday.forEach((s) => {
    if (s.type === 'sale') {
      totalSales += s.total;
      billCount += 1;
    } else if (s.type === 'refund') {
      refunds += Math.abs(s.total);
    }
  });

  const stockValue = db.products
    .filter((p) => p.storeId === currentStoreId)
    .reduce((sum, p) => sum + p.price * p.stock, 0);

  document.getElementById('statTodaySales').textContent = formatMoney(totalSales);
  document.getElementById('statTodayBills').textContent = billCount;
  document.getElementById('statStockValue').textContent = formatMoney(stockValue);
  document.getElementById('statRefunds').textContent = formatMoney(refunds);
}

// ------- settings / demo data --------
function seedDemoData() {
  if (db.products.length || db.customers.length || db.sales.length) {
    if (!confirm('This will add demo data on top of existing data. Continue?')) return;
  }
  const storeId = currentStoreId;
  const prods = [
    { name: 'Cola 500ml', price: 40, category: 'Beverages' },
    { name: 'Chips 50g', price: 20, category: 'Snacks' },
    { name: 'Chocolate Bar', price: 30, category: 'Snacks' },
    { name: 'Rice 1kg', price: 70, category: 'Grocery' },
    { name: 'Shampoo 200ml', price: 120, category: 'Personal Care' }
  ];
  prods.forEach((p, i) => {
    db.products.push({
      id: uid('prod'),
      storeId,
      name: p.name,
      barcode: 'SKU' + (i + 1),
      category: p.category,
      price: p.price,
      stock: 50
    });
  });

  const custs = [
    { name: 'Rohan', phone: '9999990001' },
    { name: 'Sneha', phone: '9999990002' }
  ];
  custs.forEach((c) => {
    db.customers.push({
      id: uid('cust'),
      storeId,
      name: c.name,
      phone: c.phone,
      email: ''
    });
  });

  saveDb();
  renderProducts();
  renderProductTiles();
  renderCustomers();
  renderCustomerSelect();
  renderDashboard();
  alert('Demo data added.');
}

function clearAllData() {
  if (!confirm('Clear all SmartPOS data from this browser?')) return;
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}

// ------- modal helper --------
let modalSaveHandler = null;

function openModal(title, renderBody, onSave) {
  modalSaveHandler = onSave;
  document.getElementById('modalTitle').textContent = title;
  const body = document.getElementById('modalBody');
  body.innerHTML = '';
  renderBody(body);
  document.getElementById('modalBackdrop').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modalBackdrop').classList.add('hidden');
  modalSaveHandler = null;
}

// ------- navigation --------
function setupNav() {
  const buttons = document.querySelectorAll('.nav-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const viewId = btn.getAttribute('data-view');
      document.querySelectorAll('.view').forEach((v) => {
        v.classList.remove('active');
      });
      document.getElementById(viewId).classList.add('active');
    });
  });
}

// ------- main init --------
function refreshAllViews() {
  renderProducts();
  renderProductTiles();
  renderCustomers();
  renderCustomerSelect();
  renderPendingBills();
  renderCash();
  renderDashboard();
}

window.addEventListener('DOMContentLoaded', () => {
  loadDb();
  ensureStore();
  renderStores();
  setupNav();

  document.getElementById('storeSelect').addEventListener('change', (e) => {
    currentStoreId = e.target.value;
    refreshAllViews();
  });

  document.getElementById('newStoreBtn').addEventListener('click', handleNewStore);
  document.getElementById('newProductBtn').addEventListener('click', () => addOrEditProduct(null));
  document.getElementById('newCustomerBtn').addEventListener('click', () => addOrEditCustomer(null));

  document.getElementById('productSearch').addEventListener('input', renderProductTiles);

  document.getElementById('newBillBtn').addEventListener('click', clearCart);
  document.getElementById('billDiscountInput').addEventListener('change', updateCartTotals);

  document.getElementById('payCashBtn').addEventListener('click', () => completeSale('cash'));
  document.getElementById('payCardBtn').addEventListener('click', () => completeSale('card'));
  document.getElementById('pendingBillBtn').addEventListener('click', savePendingBill);

  document.getElementById('refundBtn').addEventListener('click', createRefund);

  document.getElementById('toggleCashSessionBtn').addEventListener('click', toggleCashSession);
  document.getElementById('cashAddMovementBtn').addEventListener('click', addCashMovement);

  document.getElementById('seedDemoDataBtn').addEventListener('click', seedDemoData);
  document.getElementById('clearAllDataBtn').addEventListener('click', clearAllData);

  document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
  document.getElementById('modalCancelBtn').addEventListener('click', closeModal);
  document.getElementById('modalSaveBtn').addEventListener('click', () => {
    if (typeof modalSaveHandler === 'function') {
      modalSaveHandler();
    }
    closeModal();
  });

  refreshAllViews();
});
