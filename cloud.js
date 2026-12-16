import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://ztgcpqmdsymcijusgvkj.supabase.co';
const SUPABASE_KEY = 'sb_publishable_RDfpwxqPJzjo0GOW_EOl5g_lGHhXPr3';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

let cloudLoggedIn = false;
const QUEUE_KEY = 'fanoos_cloud_queue_v1';
const STATE_KEY = 'fanoos_hyper_v1';

function getQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch (e) {
    return [];
  }
}

function setQueue(queue) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  if (typeof updatePendingBanner === 'function') {
    updatePendingBanner();
  }
}

function replaceLoginForm() {
  const box = document.querySelector('.loginBox');
  if (!box) return;

  box.innerHTML = `
    <div class="logo">🏮</div>
    <h1>هایپر مارکت فانوس</h1>
    <p>ورود به نسخه مشترک ابری</p>

    <label>ایمیل</label>
    <input id="loginEmail" type="email" inputmode="email"
      placeholder="name@example.com" autocomplete="username">

    <label>رمز عبور</label>
    <input id="loginPass" type="password"
      placeholder="رمز عبور" autocomplete="current-password">

    <button class="btn primary" onclick="doLogin()">ورود به برنامه</button>

    <div class="hint">
      <b>ورود با ایمیل و رمز Supabase</b><br>
      مالک: owner@example.com<br>
      خریدار: buyer@example.com<br>
      فروشنده‌ها: seller1@example.com تا seller5@example.com
    </div>
  `;
}

async function loadCloudState() {
  const { data, error } = await supabase
    .from('app_state')
    .select('data')
    .eq('id', 1)
    .single();

  if (error) throw error;

  if (data && data.data) {
    window.state = data.data;
    localStorage.setItem(STATE_KEY, JSON.stringify(window.state));
  }
}

async function doLogin() {
  const emailEl = document.getElementById('loginEmail');
  const passEl = document.getElementById('loginPass');

  const email = emailEl ? emailEl.value.trim() : '';
  const password = passEl ? passEl.value : '';

  if (!email || !password) {
    toast('ایمیل و رمز عبور را وارد کن');
    return;
  }

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) throw error;

    cloudLoggedIn = true;
    await loadCloudState();

    const user = window.state.users.find(function (u) {
      return u.id === email || u.email === email;
    });

    if (!user) throw new Error('USER_NOT_IN_STATE');

    window.currentUser = user;

    document.getElementById('login').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('headerUserInfo').textContent = user.name;

    document.getElementById('btnShowAddProduct').classList.toggle(
      'hidden',
      user.role !== 'owner'
    );

    buildNav();
    updateNetStatus();
    updatePendingBanner();

    if (user.role === 'owner') switchTab('dashboard');
    else if (user.role === 'buyer') switchTab('purchase');
    else switchTab('sale');

    await processQueue();
  } catch (e) {
    toast('ورود ناموفق: ' + (e.message || 'خطا'));
  }
}

window.doLogin = doLogin;
// ===== تکمیل اتصال ابری هایپر مارکت فانوس =====

const originalUpdatePendingBanner = window.updatePendingBanner;
const originalSimulateSync = window.simulateSync;
const originalDoLogin = window.doLogin;
const originalDoLogout = window.doLogout;
const originalSubmitSale = window.submitSale;
const originalSubmitPurchase = window.submitPurchase;
const originalAddProduct = window.addProduct;

function getUserQueueKey() {
  const user = window.currentUser;
  const id = user ? (user.email || user.id || 'guest') : 'guest';
  return 'fanoos_cloud_queue_' + id;
}

function getUserQueue() {
  try {
    return JSON.parse(localStorage.getItem(getUserQueueKey()) || '[]');
  } catch (e) {
    return [];
  }
}

function setUserQueue(queue) {
  localStorage.setItem(getUserQueueKey(), JSON.stringify(queue));
  if (typeof window.updatePendingBanner === 'function') {
    window.updatePendingBanner();
  }
}

window.updatePendingBanner = function () {
  const banner = document.getElementById('pendingBanner');
  const text = document.getElementById('pendingText');
  if (!banner || !text) return;

  const localSales = (window.state && window.state.sales ? window.state.sales : [])
    .filter(function (s) { return !s.synced; }).length;

  const localBuys = (window.state && window.state.purchases ? window.state.purchases : [])
    .filter(function (p) { return !p.synced; }).length;

  const cloudQueue = getUserQueue().length;
  const total = localSales + localBuys + cloudQueue;

  if (total > 0) {
    banner.classList.remove('hidden');
    text.textContent = fmt(total) + ' ثبت در انتظار ارسال به سرور';
  } else {
    banner.classList.add('hidden');
  }
};

window.simulateSync = async function () {
  if (!navigator.onLine) {
    toast('اینترنت قطع است؛ ثبت‌ها در گوشی می‌مانند.');
    return;
  }

  await processQueue();

  if (getUserQueue().length === 0) {
    toast('همه ثبت‌ها همگام‌سازی شدند.');
  }
};

async function enqueueOrSend(operation) {
  const queue = getUserQueue();
  queue.push(operation);
  setUserQueue(queue);

  if (navigator.onLine && cloudLoggedIn) {
    await processQueue();
  }
}

async function processQueue() {
  if (!cloudLoggedIn || !navigator.onLine) return;

  const queue = getUserQueue();
  if (!queue.length) return;

  const operation = queue[0];

  try {
    const { error } = await supabase.rpc('fanoos_operation', {
      p_op: operation
    });

    if (error) throw error;

    queue.shift();
    setUserQueue(queue);
    // ===== تکمیل اتصال ابری هایپر مارکت فانوس =====

const originalUpdatePendingBanner = window.updatePendingBanner;
const originalSimulateSync = window.simulateSync;
const originalDoLogin = window.doLogin;
const originalDoLogout = window.doLogout;
const originalSubmitSale = window.submitSale;
const originalSubmitPurchase = window.submitPurchase;
const originalAddProduct = window.addProduct;

function getUserQueueKey() {
  const user = window.currentUser;
  const id = user ? (user.email || user.id || 'guest') : 'guest';
  return 'fanoos_cloud_queue_' + id;
}

function getUserQueue() {
  try {
    return JSON.parse(localStorage.getItem(getUserQueueKey()) || '[]');
  } catch (e) {
    return [];
  }
}

function setUserQueue(queue) {
  localStorage.setItem(getUserQueueKey(), JSON.stringify(queue));
  if (typeof window.updatePendingBanner === 'function') {
    window.updatePendingBanner();
  }
}

window.updatePendingBanner = function () {
  const banner = document.getElementById('pendingBanner');
  const text = document.getElementById('pendingText');
  if (!banner || !text) return;

  const localSales = (window.state && window.state.sales ? window.state.sales : [])
    .filter(function (s) { return !s.synced; }).length;

  const localBuys = (window.state && window.state.purchases ? window.state.purchases : [])
    .filter(function (p) { return !p.synced; }).length;

  const cloudQueue = getUserQueue().length;
  const total = localSales + localBuys + cloudQueue;

  if (total > 0) {
    banner.classList.remove('hidden');
    text.textContent = fmt(total) + ' ثبت در انتظار ارسال به سرور';
  } else {
    banner.classList.add('hidden');
  }
};

window.simulateSync = async function () {
  if (!navigator.onLine) {
    toast('اینترنت قطع است؛ ثبت‌ها در گوشی می‌مانند.');
    return;
  }

  await processQueue();

  if (getUserQueue().length === 0) {
    toast('همه ثبت‌ها همگام‌سازی شدند.');
  }
};

async function enqueueOrSend(operation) {
  const queue = getUserQueue();
  queue.push(operation);
  setUserQueue(queue);

  if (navigator.onLine && cloudLoggedIn) {
    await processQueue();
  }
}

async function processQueue() {
  if (!cloudLoggedIn || !navigator.onLine) return;

  const queue = getUserQueue();
  if (!queue.length) return;

  const operation = queue[0];

  try {
    const { error } = await supabase.rpc('fanoos_operation', {
      p_op: operation
    });

    if (error) throw error;

    queue.shift();
    setUserQueue(queue);

    await loadCloudState();
    renderCurrentTab();

    if (queue.length) {
      await processQueue();
    }
  } catch (e) {
    console.error('Cloud sync error:', e);
    toast('ارسال به سرور ناموفق؛ ثبت‌ها در صف باقی ماند.');
  }
}

// ===== ارسال ابری ثبت فروش =====
window.submitSale = async function () {
  if (!cloudLoggedIn) {
    return originalSubmitSale.apply(this, arguments);
  }

  const beforeCount = window.state.sales.length;
  originalSubmitSale.apply(this, arguments);

  if (window.state.sales.length === beforeCount) return;

  const sale = window.state.sales[window.state.sales.length - 1];
  sale.synced = false;
  window.saveState();

  await enqueueOrSend({
    id: sale.id,
    type: 'sale',
    date: sale.date,
    items: sale.items.map(function (item) {
      return {
        productId: item.productId,
        name: item.name,
        qty: item.qty,
        price: item.price
      };
    }),
    total: sale.total
  });
};

// ===== ارسال ابری ثبت ورودی =====
window.submitPurchase = async function () {
  if (!cloudLoggedIn) {
    return originalSubmitPurchase.apply(this, arguments);
  }

  const beforeCount = window.state.purchases.length;
  originalSubmitPurchase.apply(this, arguments);

  if (window.state.purchases.length === beforeCount) return;

  const purchase = window.state.purchases[window.state.purchases.length - 1];
  purchase.synced = false;
  window.saveState();

  await enqueueOrSend({
    id: purchase.id,
    type: 'purchase',
    date: purchase.date,
    productId: purchase.productId,
    qty: purchase.qty,
    buyPrice: purchase.buyPrice,
    note: purchase.note || ''
  });
};

// ===== ارسال ابری کالای جدید =====
window.addProduct = async function () {
  if (!cloudLoggedIn) {
    return originalAddProduct.apply(this, arguments);
  }

  const beforeCount = window.state.products.length;
  originalAddProduct.apply(this, arguments);

  if (window.state.products.length === beforeCount) return;

  const product = window.state.products[0];

  await enqueueOrSend({
    type: 'product',
    product: {
      id: product.id,
      name: product.name,
      cat: product.cat,
      stock: product.stock,
      min: product.min,
      buy: product.buy,
      sell: product.sell
    }
  });
};

function renderCurrentTab() {
  if (!window.currentUser) return;

  const active = document.querySelector('.tab:not(.hidden)');
  const id = active ? active.id.replace('tab-', '') : '';

  if (id === 'dashboard' && typeof window.renderDashboard === 'function') {
    window.renderDashboard();
  } else if (id === 'inventory' && typeof window.renderInventory === 'function') {
    window.renderInventory();
  } else if (id === 'sale' && typeof window.renderSaleTab === 'function') {
    window.renderSaleTab();
  } else if (id === 'purchase' && typeof window.renderPurchaseTab === 'function') {
    window.renderPurchaseTab();
  } else if (id === 'reports' && typeof window.renderReports === 'function') {
    window.renderReports();
  }
}

let cloudPolling = null;

function startCloudPolling() {
  if (cloudPolling) clearInterval(cloudPolling);

  cloudPolling = setInterval(async function () {
    if (!cloudLoggedIn || !navigator.onLine) return;
    if (getUserQueue().length > 0) return;

    try {
      const before = JSON.stringify(window.state);
      await loadCloudState();
      const after = JSON.stringify(window.state);

      if (before !== after) {
        renderCurrentTab();
      }
    } catch (e) {
      // خطای شبکه نادیده گرفته می‌شود؛ دفعه بعد دوباره تلاش می‌شود.
    }
  }, 10000);
}

function stopCloudPolling() {
  if (cloudPolling) {
    clearInterval(cloudPolling);
    cloudPolling = null;
  }
}

// ===== ورود و خروج ابری =====
window.doLogin = async function () {
  await originalDoLogin.apply(this, arguments);

  if (cloudLoggedIn) {
    startCloudPolling();
    window.updatePendingBanner();
  }
};

window.doLogout = async function () {
  stopCloudPolling();
  cloudLoggedIn = false;

  try {
    await supabase.auth.signOut();
  } catch (e) {}

  originalDoLogout.apply(this, arguments);
};

// ارسال خودکار صف بعد از وصل شدن اینترنت
window.addEventListener('online', async function () {
  updateNetStatus();

  if (cloudLoggedIn) {
    await processQueue();
  }
});

window.addEventListener('offline', function () {
  updateNetStatus();
});

// نمایش فرم ورود ابری
replaceLoginForm();
updateNetStatus();

    
