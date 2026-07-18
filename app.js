/* Kalkulator HPP UMKM — functional browser MVP (localStorage, no backend) */

const KEYS = {
  users: 'hpp_mvp_users_v1',
  session: 'hpp_mvp_session_v1',
  businesses: 'hpp_mvp_businesses_v1',
  calculations: 'hpp_mvp_calculations_v1',
  drafts: 'hpp_mvp_drafts_v1'
};

const PAGE_META = {
  dashboard: ['Dashboard', 'Ringkasan perhitungan dan kondisi usaha.'],
  calculator: ['Kalkulator HPP', 'Hitung biaya, harga jual, margin, dan titik impas.'],
  products: ['Produk & Layanan', 'Kelola seluruh perhitungan produk dan layanan.'],
  history: ['Riwayat Perhitungan', 'Lihat perubahan HPP dan harga jual dari waktu ke waktu.'],
  reports: ['Laporan', 'Cetak laporan A4 atau ekspor data ke Excel.'],
  business: ['Profil Usaha', 'Identitas usaha yang ditampilkan pada laporan.'],
  guide: ['Panduan', 'Penjelasan singkat mengenai komponen biaya dan rumus.'],
  admin: ['Admin Dasar', 'Statistik dan pengelolaan data prototipe.']
};

const TYPE_LABELS = {
  manufacturing: 'Manufaktur / Produksi',
  retail: 'Perdagangan / Retail',
  service: 'Jasa / Servis'
};

let currentUser = null;
let currentBusiness = null;
let currentPage = 'dashboard';
let calculatorState = null;
let selectedReportId = null;
let toastTimer = null;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const readStore = (key, fallback = []) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const writeStore = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const esc = (value = '') => String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
const num = value => Number(String(value ?? '').replace(/[^0-9.-]/g, '')) || 0;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const todayISO = () => new Date().toISOString().slice(0, 10);
const formatDate = value => value ? new Intl.DateTimeFormat('id-ID', {day:'2-digit', month:'short', year:'numeric'}).format(new Date(value)) : '-';
const rupiah = value => new Intl.NumberFormat('id-ID', {style:'currency', currency:'IDR', maximumFractionDigits:0}).format(Number(value) || 0);
const percent = value => `${(Number(value) || 0).toLocaleString('id-ID', {maximumFractionDigits:1})}%`;

async function hashPassword(text) {
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(unescape(encodeURIComponent(text)));
}

function showToast(message, type = '') {
  const toast = $('#toast');
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.className = 'toast', 2800);
}

function seedDemoData() {
  const users = readStore(KEYS.users, []);
  if (!users.some(user => user.email === 'demo@umkm.id')) {
    users.push({
      id: 'demo-user', name: 'Rina Pratama', phone: '081234567890', email: 'demo@umkm.id',
      passwordHash: 'demo123', role: 'user', active: true, createdAt: new Date().toISOString()
    });
    writeStore(KEYS.users, users);
  }
  const businesses = readStore(KEYS.businesses, []);
  if (!businesses.some(b => b.userId === 'demo-user')) {
    businesses.push({
      id: 'demo-business', userId: 'demo-user', name: 'Pawon Sambal', owner: 'Rina Pratama',
      phone: '081234567890', email: 'demo@umkm.id', nib: '', address: 'Kota Palu, Sulawesi Tengah',
      province: 'Sulawesi Tengah', city: 'Kota Palu', district: 'Palu Barat', village: 'Kamonji',
      category: 'Makanan dan Minuman', founded: '2024', workers: 3, scale: 'Mikro', channels: 'Shopee, Instagram, Penjualan Langsung', currency: 'IDR', logo: ''
    });
    writeStore(KEYS.businesses, businesses);
  }
  const calcs = readStore(KEYS.calculations, []);
  if (!calcs.some(c => c.userId === 'demo-user')) {
    const sample = buildSampleCalculation();
    calcs.push(sample);
    writeStore(KEYS.calculations, calcs);
  }
}

function buildSampleCalculation() {
  const state = blankCalculation('manufacturing');
  state.id = 'sample-sambal';
  state.userId = 'demo-user';
  state.name = 'Sambal Ikan Roa 135 Gram';
  state.sku = 'SIR-135';
  state.category = 'Makanan dan Minuman';
  state.unit = 'Botol';
  state.quantity = 100;
  state.notes = 'Contoh data perhitungan MVP.';
  state.groups.raw = [
    item('Ikan roa asap', 4, 'kg', 150000, 'variable'),
    item('Cabai', 8, 'kg', 50000, 'variable'),
    item('Minyak', 10, 'liter', 20000, 'variable')
  ];
  state.groups.support = [item('Bumbu dan bahan pendukung', 1, 'paket', 350000, 'variable')];
  state.groups.packaging = [item('Botol, label, dan segel', 100, 'unit', 5000, 'variable')];
  state.groups.labor = [item('Produksi dan pengemasan', 1, 'borongan', 400000, 'variable')];
  state.groups.overhead = [item('Listrik, gas, dan transportasi', 1, 'produksi', 250000, 'fixed')];
  state.rate = 30;
  state.method = 'margin';
  state.rounding = 'thousand';
  Object.assign(state, computeCalculation(state));
  state.createdAt = '2026-07-10T08:00:00.000Z';
  state.updatedAt = '2026-07-16T09:00:00.000Z';
  state.version = 1;
  state.status = 'active';
  return state;
}

function item(name = '', qty = 1, unit = 'unit', unitPrice = 0, costType = 'variable') {
  return {id: uid('cost'), name, qty, unit, unitPrice, costType, mode: 'nominal', value: 0};
}

function blankCalculation(type) {
  return {
    id: '', userId: '', type, step: 0, name: '', sku: '', supplier: '', category: '', unit: type === 'service' ? 'Layanan' : 'Unit',
    quantity: 1, date: todayISO(), notes: '', status: 'draft', version: 1,
    groups: {raw: [item()], support: [], packaging: [], labor: [], overhead: [], procurement: [], marketplace: [], consumables: []},
    retail: {purchasePrice: 0, purchaseQty: 1, discount: 0, cashback: 0, tax: 0, admin: 0},
    method: 'margin', rate: 30, rounding: 'none', targetSales: 0,
    totalCost: 0, hpp: 0, price: 0, profit: 0, marginActual: 0, fixedCost: 0,
    variableTotal: 0, variablePerUnit: 0, contribution: 0, bepUnit: 0, bepSales: 0
  };
}

function getUserCalculations() {
  return readStore(KEYS.calculations, []).filter(calc => calc.userId === currentUser?.id);
}

function getUserDraft() {
  return readStore(KEYS.drafts, []).find(d => d.userId === currentUser?.id) || null;
}

function saveDraft() {
  if (!currentUser || !calculatorState) return;
  const drafts = readStore(KEYS.drafts, []).filter(d => d.userId !== currentUser.id);
  const draft = JSON.parse(JSON.stringify(calculatorState));
  draft.userId = currentUser.id;
  draft.savedAt = new Date().toISOString();
  drafts.push(draft);
  writeStore(KEYS.drafts, drafts);
}

function clearDraft() {
  writeStore(KEYS.drafts, readStore(KEYS.drafts, []).filter(d => d.userId !== currentUser?.id));
}

function computeCalculation(state) {
  const allItems = Object.values(state.groups || {}).flat();
  let costs = allItems.map(cost => {
    let total = num(cost.qty) * num(cost.unitPrice);
    if (cost.mode === 'percent') {
      const base = state.type === 'retail'
        ? Math.max(0, num(state.retail.purchasePrice) * num(state.retail.purchaseQty) - num(state.retail.discount) - num(state.retail.cashback) + num(state.retail.tax) + num(state.retail.admin))
        : allItems.filter(x => x.id !== cost.id).reduce((sum, x) => sum + num(x.qty) * num(x.unitPrice), 0);
      total = base * num(cost.value) / 100;
    }
    return {...cost, total};
  });

  let purchaseTotal = 0;
  if (state.type === 'retail') {
    const r = state.retail;
    purchaseTotal = Math.max(0, num(r.purchasePrice) * num(r.purchaseQty) - num(r.discount) - num(r.cashback) + num(r.tax) + num(r.admin));
  }
  const itemTotal = costs.reduce((sum, cost) => sum + cost.total, 0);
  const totalCost = purchaseTotal + itemTotal;
  const quantity = Math.max(1, num(state.type === 'retail' ? state.retail.purchaseQty : state.quantity));
  const hpp = totalCost / quantity;
  const rate = clamp(num(state.rate), 0, 99.9) / 100;
  let rawPrice = state.method === 'markup' ? hpp * (1 + rate) : hpp / (1 - rate || 1);
  let price = applyRounding(rawPrice, state.rounding);
  const profit = price - hpp;
  const marginActual = price > 0 ? profit / price * 100 : 0;

  const fixedCost = costs.filter(c => c.costType === 'fixed').reduce((sum, c) => sum + c.total, 0);
  const variableItemsTotal = costs.filter(c => c.costType !== 'fixed').reduce((sum, c) => sum + c.total, 0) + purchaseTotal;
  const variablePerUnit = variableItemsTotal / quantity;
  const contribution = price - variablePerUnit;
  const bepUnit = fixedCost > 0 && contribution > 0 ? Math.ceil(fixedCost / contribution) : 0;
  const bepSales = bepUnit * price;

  const categories = {};
  if (purchaseTotal) categories['Pembelian'] = purchaseTotal;
  const labels = {raw:'Bahan Baku',support:'Bahan Pendukung',packaging:'Kemasan',labor:'Tenaga Kerja',overhead:'Overhead',procurement:'Pengadaan',marketplace:'Marketplace',consumables:'Bahan Habis Pakai'};
  Object.entries(state.groups || {}).forEach(([key, group]) => {
    const total = costs.filter(c => group.some(g => g.id === c.id)).reduce((sum, c) => sum + c.total, 0);
    if (total > 0) categories[labels[key] || key] = total;
  });

  return {costs, categories, totalCost, hpp, rawPrice, price, profit, marginActual, fixedCost, variableTotal: variableItemsTotal, variablePerUnit, contribution, bepUnit, bepSales, quantity};
}

function applyRounding(value, method) {
  if (method === 'hundred') return Math.ceil(value / 100) * 100;
  if (method === 'thousand') return Math.ceil(value / 1000) * 1000;
  if (method === 'psychological') {
    const rounded = Math.ceil(value / 1000) * 1000;
    return Math.max(0, rounded - (rounded >= 100000 ? 1000 : 100));
  }
  return Math.round(value);
}

function syncComputed() {
  if (!calculatorState) return;
  Object.assign(calculatorState, computeCalculation(calculatorState));
}

function openApp(user) {
  currentUser = user;
  currentBusiness = readStore(KEYS.businesses, []).find(b => b.userId === user.id) || null;
  writeStore(KEYS.session, {userId: user.id});
  $('#auth-screen').classList.add('hidden');
  $('#app-shell').classList.remove('hidden');
  updateUserUI();
  navigate('dashboard');
}

function logout() {
  localStorage.removeItem(KEYS.session);
  currentUser = null; currentBusiness = null; calculatorState = null;
  $('#app-shell').classList.add('hidden');
  $('#auth-screen').classList.remove('hidden');
  $('#login-form').reset();
  showToast('Anda telah keluar.');
}

function updateUserUI() {
  const initial = (currentUser?.name || 'U').trim().charAt(0).toUpperCase();
  $('#sidebar-avatar').textContent = initial;
  $('#top-avatar').textContent = initial;
  $('#sidebar-user-name').textContent = currentUser?.name || 'Pengguna';
  $('#sidebar-business-name').textContent = currentBusiness?.name || 'Usaha belum diisi';
}

function navigate(page) {
  currentPage = page;
  const meta = PAGE_META[page] || PAGE_META.dashboard;
  $('#page-title').textContent = meta[0];
  $('#page-subtitle').textContent = meta[1];
  $$('.page').forEach(el => el.classList.remove('active'));
  $(`#page-${page}`).classList.add('active');
  $$('.nav-item[data-page]').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  $('#sidebar').classList.remove('open');
  renderPage(page);
}

function renderPage(page) {
  if (page === 'dashboard') renderDashboard();
  if (page === 'calculator') renderCalculator();
  if (page === 'products') renderProducts();
  if (page === 'history') renderHistory();
  if (page === 'reports') renderReports();
  if (page === 'business') renderBusiness();
  if (page === 'guide') renderGuide();
  if (page === 'admin') renderAdmin();
}

function renderDashboard() {
  const root = $('#page-dashboard');
  const calcs = getUserCalculations();
  const active = calcs.filter(c => c.status !== 'archive');
  const avgMargin = active.length ? active.reduce((sum, c) => sum + num(c.marginActual), 0) / active.length : 0;
  const avgHpp = active.length ? active.reduce((sum, c) => sum + num(c.hpp), 0) / active.length : 0;
  const totalPotential = active.reduce((sum, c) => sum + num(c.price) * num(c.quantity || c.retail?.purchaseQty), 0);
  const recent = [...calcs].sort((a,b) => new Date(b.updatedAt) - new Date(a.updatedAt)).slice(0, 5);
  const categories = aggregateCategories(active);
  const draft = getUserDraft();

  root.innerHTML = `
    ${!currentBusiness ? `<div class="notice warning"><b>Lengkapi profil usaha.</b><span>Identitas usaha diperlukan agar laporan dapat dicetak dengan lengkap.</span><button class="btn btn-warning btn-sm" data-action="open-business">Lengkapi</button></div>` : ''}
    ${draft ? `<div class="notice info section-gap"><b>Draft ditemukan.</b><span>${esc(draft.name || TYPE_LABELS[draft.type])} disimpan otomatis ${formatDate(draft.savedAt)}.</span><button class="btn btn-secondary btn-sm" data-action="resume-draft">Lanjutkan</button></div>` : ''}
    <div class="grid grid-4 section-gap">
      ${statCard('Produk/Layanan Aktif', active.length, 'Perhitungan tersimpan')}
      ${statCard('Rata-rata HPP', rupiah(avgHpp), 'Semua produk aktif')}
      ${statCard('Rata-rata Margin', percent(avgMargin), avgMargin >= 25 ? 'Margin cukup sehat' : 'Perlu evaluasi harga')}
      ${statCard('Potensi Pendapatan', rupiah(totalPotential), 'Berdasarkan jumlah produksi')}
    </div>
    <div class="grid dashboard-grid section-gap">
      <div class="card">
        <div class="card-header"><div><h2>Perhitungan Terbaru</h2><p>Produk dan layanan yang terakhir diperbarui.</p></div><button class="btn btn-secondary btn-sm" data-action="view-products">Lihat semua</button></div>
        ${recent.length ? calculationsTable(recent, true) : emptyState('▦','Belum ada perhitungan','Mulai dari kalkulator manufaktur, retail, atau jasa.','Mulai Hitung','new-calculation')}
      </div>
      <div class="card">
        <div class="card-header"><div><h2>Komposisi Biaya</h2><p>Gabungan biaya seluruh produk.</p></div></div>
        ${categories.total ? donutChart(categories.values, categories.total) : emptyState('◔','Belum ada data biaya','Komposisi biaya akan muncul setelah perhitungan disimpan.')}
      </div>
    </div>
    <div class="grid grid-2 section-gap">
      <div class="card"><div class="card-header"><div><h2>Mulai Perhitungan</h2><p>Pilih jenis usaha yang paling sesuai.</p></div></div>${businessTypeGrid(true)}</div>
      <div class="card"><div class="card-header"><div><h2>Catatan Sistem</h2><p>Peringatan sederhana berdasarkan data Anda.</p></div></div>${dashboardAlerts(active)}</div>
    </div>`;

  bindCommonActions(root);
}

function statCard(label, value, note) {
  return `<div class="card stat-card"><small>${label}</small><b>${value}</b><span>${note}</span></div>`;
}

function businessTypeGrid(compact = false) {
  const types = [
    ['manufacturing','⚙','Manufaktur / Produksi','Bahan baku, kemasan, tenaga kerja, dan overhead.'],
    ['retail','▣','Perdagangan / Retail','Harga beli, ongkir, pengadaan, dan marketplace.'],
    ['service','♙','Jasa / Servis','Waktu kerja, bahan habis pakai, dan operasional.']
  ];
  return `<div class="grid ${compact ? 'grid-3' : 'grid-3'}">${types.map(([type,icon,title,desc]) => `
    <button class="business-type-card" data-start-type="${type}" type="button">
      <div class="business-type-icon">${icon}</div><h3>${title}</h3><p>${desc}</p>
      <span class="btn btn-primary btn-sm">Mulai Hitung</span>
    </button>`).join('')}</div>`;
}

function aggregateCategories(calcs) {
  const values = {};
  calcs.forEach(calc => Object.entries(calc.categories || {}).forEach(([key,value]) => values[key] = (values[key] || 0) + num(value)));
  return {values, total:Object.values(values).reduce((a,b) => a+b,0)};
}

function dashboardAlerts(calcs) {
  if (!calcs.length) return `<div class="notice info">Belum ada data yang dapat dianalisis.</div>`;
  const alerts = [];
  calcs.filter(c => c.marginActual < 20).slice(0,2).forEach(c => alerts.push(`<div class="notice warning">Margin <b>${esc(c.name)}</b> masih ${percent(c.marginActual)}.</div>`));
  calcs.filter(c => (Date.now() - new Date(c.updatedAt).getTime()) > 1000*60*60*24*180).slice(0,1).forEach(c => alerts.push(`<div class="notice info">Perhitungan <b>${esc(c.name)}</b> belum diperbarui selama lebih dari enam bulan.</div>`));
  if (!alerts.length) alerts.push(`<div class="notice success">Data perhitungan saat ini terlihat baik. Tetap perbarui harga bahan secara berkala.</div>`);
  return `<div class="grid">${alerts.join('')}</div>`;
}

function startCalculator(type, existing = null) {
  calculatorState = existing ? JSON.parse(JSON.stringify(existing)) : blankCalculation(type);
  calculatorState.step = 0;
  calculatorState.userId = currentUser.id;
  navigate('calculator');
}

function renderCalculator() {
  const root = $('#page-calculator');
  if (!calculatorState) {
    const draft = getUserDraft();
    root.innerHTML = `
      ${draft ? `<div class="notice info"><b>Ada draft tersimpan.</b><span>${esc(draft.name || TYPE_LABELS[draft.type])}</span><button class="btn btn-secondary btn-sm" data-action="resume-draft">Lanjutkan draft</button></div>` : ''}
      <div class="card section-gap"><div class="card-header"><div><h2>Pilih Jenis Perhitungan</h2><p>Form akan disesuaikan dengan karakteristik usaha.</p></div></div>${businessTypeGrid()}</div>`;
    bindCommonActions(root);
    return;
  }

  syncComputed();
  const steps = ['Identitas','Biaya Utama','Tenaga Kerja','Overhead','Harga & BEP','Hasil'];
  root.innerHTML = `
    <div class="calculator-layout">
      <aside class="card step-nav">
        <div class="card-header"><div><h3>${TYPE_LABELS[calculatorState.type]}</h3><p>Langkah ${calculatorState.step + 1} dari 6</p></div></div>
        <div class="step-list">${steps.map((label,i) => `<button class="step-button ${i===calculatorState.step?'active':''} ${i<calculatorState.step?'done':''}" data-step="${i}"><span class="step-number">${i<calculatorState.step?'✓':i+1}</span><span>${label}</span></button>`).join('')}</div>
        <div class="progress-wrap"><div class="progress-label"><span>Kelengkapan</span><span>${Math.round((calculatorState.step+1)/6*100)}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${(calculatorState.step+1)/6*100}%"></div></div></div>
      </aside>
      <div class="calc-main">${renderCalcStep()}</div>
      <aside class="card calc-summary">${renderCalcSummary()}</aside>
    </div>`;

  bindCalculatorEvents(root);
}

function renderCalcStep() {
  const step = calculatorState.step;
  if (step === 0) return renderIdentityStep();
  if (step === 1) return renderMainCostStep();
  if (step === 2) return renderLaborStep();
  if (step === 3) return renderOverheadStep();
  if (step === 4) return renderPricingStep();
  return renderResultStep();
}

function calcCard(title, subtitle, body, prev = true, nextLabel = 'Simpan & Lanjutkan') {
  return `<div class="card"><div class="card-header"><div><h2>${title}</h2><p>${subtitle}</p></div><span class="pill draft">Tersimpan otomatis</span></div>${body}
    <div class="calc-footer">${prev ? '<button class="btn btn-secondary" data-action="prev-step">← Sebelumnya</button>' : '<span></span>'}<button class="btn btn-primary" data-action="next-step">${nextLabel} →</button></div></div>`;
}

function renderIdentityStep() {
  const s = calculatorState;
  const title = s.type === 'service' ? 'Identitas Layanan' : 'Identitas Produk';
  const labels = s.type === 'service' ? ['Nama layanan','Kode layanan','Jumlah layanan','Satuan layanan'] : ['Nama produk','SKU / kode produk', s.type === 'retail' ? 'Jumlah pembelian' : 'Jumlah produksi','Satuan produk'];
  return calcCard(title, 'Lengkapi informasi dasar sebelum memasukkan biaya.', `
    <div class="form-grid">
      <label>${labels[0]}<input data-field="name" value="${esc(s.name)}" placeholder="Contoh: Sambal Ikan Roa 135 Gram" required></label>
      <label>${labels[1]}<input data-field="sku" value="${esc(s.sku)}" placeholder="Contoh: SIR-135"></label>
      ${s.type === 'retail' ? `<label>Supplier<input data-field="supplier" value="${esc(s.supplier)}" placeholder="Nama pemasok"></label>` : ''}
      <label>Kategori<select data-field="category"><option value="">Pilih kategori</option>${categoryOptions(s.category,s.type)}</select></label>
      <label>${labels[2]}<input data-field="quantity" type="number" min="1" value="${num(s.type==='retail'?s.retail.purchaseQty:s.quantity)}" required></label>
      <label>${labels[3]}<input data-field="unit" value="${esc(s.unit)}" placeholder="Botol, unit, layanan"></label>
      <label>Tanggal perhitungan<input data-field="date" type="date" value="${esc(s.date)}"></label>
      <label class="full">Catatan<textarea data-field="notes" placeholder="Asumsi atau informasi tambahan">${esc(s.notes)}</textarea></label>
    </div>`, false);
}

function categoryOptions(selected, type) {
  const categories = type === 'service'
    ? ['Konsultan','Fotografi','Desain','Salon','Laundry','Bengkel','Pelatihan','Jasa Digital','Lainnya']
    : ['Makanan dan Minuman','Fashion','Kerajinan','Kosmetik','Pertanian','Perikanan','Peternakan','Furnitur','Rumah Tangga','Lainnya'];
  return categories.map(c => `<option ${c===selected?'selected':''}>${c}</option>`).join('');
}

function renderMainCostStep() {
  const type = calculatorState.type;
  if (type === 'manufacturing') return calcCard('Biaya Utama Produksi','Masukkan bahan utama, bahan pendukung, dan kemasan.', `
    ${costGroup('raw','Bahan Baku Utama','Contoh: cabai, ikan, kain, kayu.')}
    ${costGroup('support','Bahan Pendukung','Contoh: bumbu, perekat, aksesori.')}
    ${costGroup('packaging','Kemasan','Contoh: botol, label, kardus, segel.')}`);
  if (type === 'retail') {
    const r = calculatorState.retail;
    return calcCard('Biaya Pembelian & Pengadaan','Masukkan seluruh biaya memperoleh barang sampai siap dijual.', `
      <div class="sub-card"><div class="sub-card-header"><h3>Biaya Pembelian</h3></div>
        <div class="form-grid">
          <label>Harga beli satuan<input data-retail="purchasePrice" type="number" min="0" value="${num(r.purchasePrice)}"></label>
          <label>Jumlah pembelian<input data-retail="purchaseQty" type="number" min="1" value="${num(r.purchaseQty)}"></label>
          <label>Diskon total<input data-retail="discount" type="number" min="0" value="${num(r.discount)}"></label>
          <label>Cashback<input data-retail="cashback" type="number" min="0" value="${num(r.cashback)}"></label>
          <label>Pajak pembelian<input data-retail="tax" type="number" min="0" value="${num(r.tax)}"></label>
          <label>Biaya administrasi<input data-retail="admin" type="number" min="0" value="${num(r.admin)}"></label>
        </div>
      </div>
      ${costGroup('procurement','Biaya Pengadaan','Ongkir, transportasi, penyimpanan, sortir, dan pengemasan ulang.')}
      ${costGroup('marketplace','Biaya Penjualan Digital','Komisi marketplace, layanan, voucher, iklan, afiliasi, dan retur.', true)}`);
  }
  return calcCard('Bahan & Peralatan Habis Pakai','Masukkan bahan yang digunakan dalam satu layanan.', `${costGroup('consumables','Bahan Habis Pakai','Contoh: bahan salon, tinta, bahan pembersih, perlengkapan kerja.')}`);
}

function costGroup(key, title, subtitle, allowPercent = false) {
  const rows = calculatorState.groups[key] || [];
  return `<div class="sub-card"><div class="sub-card-header"><div><h3>${title}</h3><span class="small-note">${subtitle}</span></div><button class="btn btn-secondary btn-sm" data-add-group="${key}">＋ Tambah</button></div>
    <div data-group-container="${key}">${rows.length ? rows.map((row,index) => costRow(key,row,index,allowPercent)).join('') : `<div class="empty-state"><p>Belum ada komponen biaya.</p></div>`}</div></div>`;
}

function costRow(group, row, index, allowPercent = false) {
  return `<div class="dynamic-row ${group==='labor'?'labor':group==='overhead'?'overhead':''}" data-group="${group}" data-index="${index}">
    <label>Nama biaya<input data-cost-field="name" value="${esc(row.name)}" placeholder="Nama komponen"></label>
    ${allowPercent ? `<label>Metode<select data-cost-field="mode"><option value="nominal" ${row.mode!=='percent'?'selected':''}>Nominal</option><option value="percent" ${row.mode==='percent'?'selected':''}>Persentase</option></select></label>` : `<label>Jumlah<input data-cost-field="qty" type="number" min="0" step="any" value="${num(row.qty)}"></label>`}
    ${allowPercent && row.mode === 'percent' ? `<label>Persentase<input data-cost-field="value" type="number" min="0" max="100" step="any" value="${num(row.value)}"></label>` : `<label>Satuan<input data-cost-field="unit" value="${esc(row.unit)}"></label>`}
    <label>${allowPercent && row.mode==='percent' ? 'Dasar estimasi' : 'Harga satuan'}<input data-cost-field="unitPrice" type="number" min="0" value="${num(row.unitPrice)}" ${allowPercent && row.mode==='percent'?'disabled':''}></label>
    <label>Jenis biaya<select data-cost-field="costType"><option value="variable" ${row.costType!=='fixed'?'selected':''}>Variabel</option><option value="fixed" ${row.costType==='fixed'?'selected':''}>Tetap</option></select></label>
    <button class="remove-row" data-remove-row="${group}:${index}" title="Hapus" type="button">×</button>
  </div>`;
}

function renderLaborStep() {
  const title = calculatorState.type === 'service' ? 'Biaya Tenaga Kerja Jasa' : 'Tenaga Kerja Langsung';
  const sub = calculatorState.type === 'service' ? 'Hitung tarif berdasarkan durasi dan jumlah tenaga kerja.' : 'Masukkan aktivitas produksi, upah pekerja, dan upah pemilik.';
  return calcCard(title, sub, costGroup('labor','Aktivitas & Tenaga Kerja','Isi jumlah sebagai durasi/jumlah pekerjaan dan harga satuan sebagai tarif.'));
}

function renderOverheadStep() {
  return calcCard('Overhead & Operasional','Masukkan biaya listrik, sewa, internet, transportasi, administrasi, dan biaya lainnya.', `
    <div class="notice info"><b>Biaya tetap</b> relatif tidak berubah terhadap jumlah produksi. <b>Biaya variabel</b> berubah mengikuti jumlah produksi atau layanan.</div>
    <div class="section-gap">${costGroup('overhead','Biaya Overhead','Pilih jenis biaya agar perhitungan BEP lebih akurat.')}</div>`);
}

function renderPricingStep() {
  const s = calculatorState;
  return calcCard('Harga Jual, Margin, dan BEP','Pilih metode penentuan harga dan target keuntungan.', `
    <div class="grid grid-2">
      <div class="sub-card"><div class="sub-card-header"><h3>Metode Harga Jual</h3></div>
        <div class="inline-radio">
          <label class="radio-card"><input type="radio" name="pricing-method" value="margin" ${s.method==='margin'?'checked':''}> Margin</label>
          <label class="radio-card"><input type="radio" name="pricing-method" value="markup" ${s.method==='markup'?'checked':''}> Markup</label>
        </div>
        <div class="notice info section-gap">${s.method==='margin' ? 'Margin dihitung sebagai persentase keuntungan dari harga jual.' : 'Markup dihitung sebagai penambahan persentase dari HPP.'}</div>
        <div class="form-grid section-gap">
          <label>Target ${s.method === 'margin' ? 'margin' : 'markup'} (%)<input data-field="rate" type="number" min="0" max="99" value="${num(s.rate)}"></label>
          <label>Pembulatan<select data-field="rounding"><option value="none" ${s.rounding==='none'?'selected':''}>Tanpa pembulatan</option><option value="hundred" ${s.rounding==='hundred'?'selected':''}>Ke ratusan</option><option value="thousand" ${s.rounding==='thousand'?'selected':''}>Ke ribuan</option><option value="psychological" ${s.rounding==='psychological'?'selected':''}>Harga psikologis</option></select></label>
          <label>Target penjualan per bulan<input data-field="targetSales" type="number" min="0" value="${num(s.targetSales)}"></label>
        </div>
      </div>
      <div class="sub-card"><div class="sub-card-header"><h3>Ringkasan Harga</h3></div>
        <div class="summary-row"><span>HPP per unit</span><b>${rupiah(s.hpp)}</b></div>
        <div class="summary-row"><span>Harga sebelum pembulatan</span><b>${rupiah(s.rawPrice)}</b></div>
        <div class="summary-row"><span>Harga jual rekomendasi</span><b class="text-success">${rupiah(s.price)}</b></div>
        <div class="summary-row"><span>Keuntungan per unit</span><b>${rupiah(s.profit)}</b></div>
        <div class="summary-row"><span>Margin aktual</span><b>${percent(s.marginActual)}</b></div>
      </div>
    </div>
    <div class="sub-card section-gap"><div class="sub-card-header"><h3>Simulasi Margin Otomatis</h3></div><div class="price-options">${[10,20,30,40,50].map(rate => {const p=applyRounding(s.hpp/(1-rate/100),s.rounding);return `<div class="price-option ${num(s.rate)===rate&&s.method==='margin'?'active':''}"><small>Margin ${rate}%</small><b>${rupiah(p)}</b><span class="small-note">Untung ${rupiah(p-s.hpp)}</span></div>`}).join('')}</div></div>
    ${s.price <= s.variablePerUnit ? `<div class="notice danger section-gap">Harga jual belum dapat menutup biaya variabel per unit. Periksa biaya atau tingkatkan harga.</div>` : ''}`);
}

function renderResultStep() {
  const s = calculatorState;
  return `<div class="card result-hero"><div class="card-header"><div><h2>Hasil Perhitungan</h2><p>${esc(s.name || TYPE_LABELS[s.type])}</p></div><span class="pill success">Perhitungan selesai</span></div>
    <div class="result-grid">
      <div class="result-metric"><small>HPP per ${esc(s.unit)}</small><b>${rupiah(s.hpp)}</b><span>Total ${rupiah(s.totalCost)}</span></div>
      <div class="result-metric highlight"><small>Harga Jual Rekomendasi</small><b>${rupiah(s.price)}</b><span>${s.method==='margin'?'Margin':'Markup'} ${percent(s.rate)}</span></div>
      <div class="result-metric"><small>Keuntungan per ${esc(s.unit)}</small><b>${rupiah(s.profit)}</b><span>Margin aktual ${percent(s.marginActual)}</span></div>
      <div class="result-metric"><small>Titik Impas (BEP)</small><b>${s.bepUnit ? `${s.bepUnit} ${esc(s.unit)}` : 'Tidak ada'}</b><span>${rupiah(s.bepSales)}</span></div>
    </div>
  </div>
  <div class="grid grid-2 section-gap">
    <div class="card"><div class="card-header"><div><h2>Komposisi Biaya</h2><p>Komponen biaya terbesar dalam perhitungan.</p></div></div>${donutChart(s.categories,s.totalCost)}</div>
    <div class="card"><div class="card-header"><div><h2>Rincian & Rumus</h2><p>Ringkasan perhitungan yang digunakan.</p></div></div>
      <div class="summary-row"><span>Jumlah layak jual/layanan</span><b>${s.quantity} ${esc(s.unit)}</b></div>
      <div class="summary-row"><span>Biaya tetap</span><b>${rupiah(s.fixedCost)}</b></div>
      <div class="summary-row"><span>Biaya variabel per unit</span><b>${rupiah(s.variablePerUnit)}</b></div>
      <div class="summary-row"><span>Margin kontribusi</span><b>${rupiah(s.contribution)}</b></div>
      <div class="notice info section-gap">HPP = total biaya ÷ jumlah layak jual. BEP = biaya tetap ÷ margin kontribusi.</div>
    </div>
  </div>
  <div class="card section-gap"><div class="card-header"><div><h2>Simpan dan Gunakan Hasil</h2><p>Data dapat diedit kembali dan dicetak sebagai dokumen A4.</p></div></div>
    <div class="result-actions"><button class="btn btn-secondary" data-action="prev-step">← Ubah Data</button><button class="btn btn-primary" data-action="save-calculation">Simpan Perhitungan</button><button class="btn btn-secondary" data-action="print-current">Cetak / PDF</button><button class="btn btn-secondary" data-action="export-current">Ekspor Excel</button></div>
  </div>`;
}

function renderCalcSummary() {
  const s = calculatorState;
  return `<div class="card-header"><div><h3>Ringkasan Sementara</h3><p>Diperbarui otomatis</p></div></div>
    <div class="summary-number"><small>Total biaya</small><b>${rupiah(s.totalCost)}</b></div>
    <div class="summary-number"><small>HPP per ${esc(s.unit)}</small><b>${rupiah(s.hpp)}</b></div>
    <div class="summary-number"><small>Harga jual</small><b>${rupiah(s.price)}</b></div>
    <div class="summary-list">
      <div class="summary-row"><span>Jumlah</span><b>${s.quantity}</b></div>
      <div class="summary-row"><span>Biaya tetap</span><b>${rupiah(s.fixedCost)}</b></div>
      <div class="summary-row"><span>BEP</span><b>${s.bepUnit || 0} ${esc(s.unit)}</b></div>
    </div>`;
}

function donutChart(values = {}, total = 0) {
  const palette = ['#087F73','#F08B57','#F2B84B','#7E9FC5','#9A7AC5','#66A57A','#D8E2EC'];
  const entries = Object.entries(values).filter(([,v]) => num(v)>0).sort((a,b)=>b[1]-a[1]);
  if (!entries.length || !total) return `<div class="empty-state"><p>Belum ada data biaya.</p></div>`;
  let cursor = 0;
  const stops = entries.map(([,value],i) => { const start=cursor; cursor += num(value)/total*100; return `${palette[i%palette.length]} ${start}% ${cursor}%`; }).join(',');
  return `<div class="chart-row"><div class="donut" style="background:conic-gradient(${stops})"><div class="donut-center"><span>Total Biaya</span><b>${rupiah(total)}</b></div></div><div class="legend">${entries.map(([label,value],i)=>`<div class="legend-row"><span class="legend-dot" style="background:${palette[i%palette.length]}"></span><span>${esc(label)}</span><b>${percent(value/total*100)}</b></div>`).join('')}</div></div>`;
}

function bindCalculatorEvents(root) {
  root.onclick = event => {
    const stepButton = event.target.closest('[data-step]');
    if (stepButton) { calculatorState.step = num(stepButton.dataset.step); saveDraft(); renderCalculator(); return; }
    const add = event.target.closest('[data-add-group]');
    if (add) { calculatorState.groups[add.dataset.addGroup].push(item()); saveDraft(); renderCalculator(); return; }
    const remove = event.target.closest('[data-remove-row]');
    if (remove) { const [group,index] = remove.dataset.removeRow.split(':'); calculatorState.groups[group].splice(num(index),1); saveDraft(); renderCalculator(); return; }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'next-step') { if (validateCurrentStep()) { calculatorState.step = Math.min(5, calculatorState.step + 1); saveDraft(); renderCalculator(); } }
    if (action === 'prev-step') { calculatorState.step = Math.max(0, calculatorState.step - 1); saveDraft(); renderCalculator(); }
    if (action === 'save-calculation') saveCalculation();
    if (action === 'print-current') openReportModal(calculatorState, true);
    if (action === 'export-current') exportExcel(calculatorState);
  };
  root.oninput = handleCalculatorInput;
  root.onchange = handleCalculatorInput;
}

function handleCalculatorInput(event) {
  const target = event.target;
  if (target.dataset.field) {
    const field = target.dataset.field;
    if (field === 'quantity') {
      if (calculatorState.type === 'retail') calculatorState.retail.purchaseQty = num(target.value);
      else calculatorState.quantity = num(target.value);
    } else calculatorState[field] = ['rate','targetSales'].includes(field) ? num(target.value) : target.value;
  }
  if (target.dataset.retail) calculatorState.retail[target.dataset.retail] = num(target.value);
  if (target.name === 'pricing-method') calculatorState.method = target.value;
  const row = target.closest('[data-group][data-index]');
  if (row && target.dataset.costField) {
    const cost = calculatorState.groups[row.dataset.group][num(row.dataset.index)];
    const field = target.dataset.costField;
    cost[field] = ['qty','unitPrice','value'].includes(field) ? num(target.value) : target.value;
  }
  syncComputed();
  saveDraft();
  if (target.tagName === 'SELECT' || target.type === 'radio' || target.dataset.costField === 'mode') renderCalculator();
  else updateLiveSummary();
}

function updateLiveSummary() {
  const summary = $('.calc-summary');
  if (summary) summary.innerHTML = renderCalcSummary();
}

function validateCurrentStep() {
  if (calculatorState.step === 0) {
    if (!calculatorState.name.trim()) { showToast('Nama produk atau layanan wajib diisi.', 'error'); return false; }
    const quantity = calculatorState.type === 'retail' ? calculatorState.retail.purchaseQty : calculatorState.quantity;
    if (num(quantity) <= 0) { showToast('Jumlah harus lebih besar dari nol.', 'error'); return false; }
  }
  if (calculatorState.step === 4 && num(calculatorState.rate) >= 100) { showToast('Target margin harus di bawah 100%.', 'error'); return false; }
  return true;
}

function saveCalculation() {
  syncComputed();
  if (!calculatorState.name.trim()) { showToast('Nama produk atau layanan wajib diisi.', 'error'); return; }
  const calcs = readStore(KEYS.calculations, []);
  const now = new Date().toISOString();
  const existingIndex = calcs.findIndex(c => c.id === calculatorState.id && c.userId === currentUser.id);
  const saved = JSON.parse(JSON.stringify(calculatorState));
  saved.id = saved.id || uid('calc');
  saved.userId = currentUser.id;
  saved.status = 'active';
  saved.updatedAt = now;
  saved.createdAt = saved.createdAt || now;
  saved.version = existingIndex >= 0 ? num(calcs[existingIndex].version || 1) + 1 : 1;
  if (existingIndex >= 0) calcs[existingIndex] = saved; else calcs.push(saved);
  writeStore(KEYS.calculations, calcs);
  calculatorState = saved;
  clearDraft();
  showToast('Perhitungan berhasil disimpan.', 'success');
  renderCalculator();
}

function calculationsTable(calcs, compact = false) {
  return `<div class="table-wrap"><table><thead><tr><th>Produk/Layanan</th><th>Jenis</th><th>HPP/Unit</th><th>Harga Jual</th><th>Margin</th><th>Diperbarui</th>${compact?'':'<th>Aksi</th>'}</tr></thead><tbody>${calcs.map(c => `<tr><td><b>${esc(c.name)}</b><br><span class="muted">${esc(c.sku || '-')}</span></td><td>${TYPE_LABELS[c.type]}</td><td>${rupiah(c.hpp)}</td><td>${rupiah(c.price)}</td><td><span class="pill ${c.marginActual>=25?'success':'warning'}">${percent(c.marginActual)}</span></td><td>${formatDate(c.updatedAt)}</td>${compact?'':`<td><div class="table-actions"><button class="btn btn-secondary btn-sm" data-view-calc="${c.id}">Lihat</button><button class="btn btn-secondary btn-sm" data-edit-calc="${c.id}">Edit</button><button class="btn btn-danger btn-sm" data-delete-calc="${c.id}">Hapus</button></div></td>`}</tr>`).join('')}</tbody></table></div>`;
}

function renderProducts() {
  const root = $('#page-products');
  const calcs = getUserCalculations().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));
  root.innerHTML = `<div class="card"><div class="card-header"><div><h2>Daftar Produk & Layanan</h2><p>Simpan, edit, duplikat, cetak, atau hapus perhitungan.</p></div><button class="btn btn-primary" data-action="new-calculation">＋ Tambah Baru</button></div>
    <div class="filter-row"><input id="product-search" placeholder="Cari nama, SKU, atau kategori"><select id="product-type-filter"><option value="">Semua jenis</option><option value="manufacturing">Manufaktur</option><option value="retail">Retail</option><option value="service">Jasa</option></select></div>
    <div id="products-table">${calcs.length ? calculationsTable(calcs) : emptyState('□','Belum ada produk','Simpan hasil perhitungan untuk menampilkannya di sini.','Tambah Perhitungan','new-calculation')}</div></div>`;
  bindProductsEvents(root, calcs);
}

function bindProductsEvents(root, source) {
  bindCommonActions(root);
  const filter = () => {
    const query = ($('#product-search')?.value || '').toLowerCase();
    const type = $('#product-type-filter')?.value || '';
    const filtered = source.filter(c => (!type || c.type===type) && [c.name,c.sku,c.category].join(' ').toLowerCase().includes(query));
    $('#products-table').innerHTML = filtered.length ? calculationsTable(filtered) : `<div class="empty-state"><p>Data tidak ditemukan.</p></div>`;
  };
  $('#product-search')?.addEventListener('input', filter);
  $('#product-type-filter')?.addEventListener('change', filter);
  root.addEventListener('click', event => {
    const id = event.target.closest('[data-view-calc]')?.dataset.viewCalc;
    const edit = event.target.closest('[data-edit-calc]')?.dataset.editCalc;
    const del = event.target.closest('[data-delete-calc]')?.dataset.deleteCalc;
    if (id) openCalculationDetail(source.find(c=>c.id===id));
    if (edit) startCalculator(source.find(c=>c.id===edit)?.type, source.find(c=>c.id===edit));
    if (del && confirm('Hapus perhitungan ini?')) { writeStore(KEYS.calculations, readStore(KEYS.calculations, []).filter(c=>c.id!==del)); showToast('Perhitungan dihapus.'); renderProducts(); }
  });
}

function openCalculationDetail(calc) {
  if (!calc) return;
  const duplicate = JSON.parse(JSON.stringify(calc));
  $('#modal-title').textContent = calc.name;
  $('#modal-body').innerHTML = `<div class="result-grid"><div class="result-metric"><small>HPP</small><b>${rupiah(calc.hpp)}</b></div><div class="result-metric highlight"><small>Harga Jual</small><b>${rupiah(calc.price)}</b></div><div class="result-metric"><small>Margin</small><b>${percent(calc.marginActual)}</b></div><div class="result-metric"><small>BEP</small><b>${calc.bepUnit || 0} ${esc(calc.unit)}</b></div></div><div class="grid grid-2 section-gap"><div class="card">${donutChart(calc.categories,calc.totalCost)}</div><div class="card"><div class="summary-row"><span>Total biaya</span><b>${rupiah(calc.totalCost)}</b></div><div class="summary-row"><span>Biaya tetap</span><b>${rupiah(calc.fixedCost)}</b></div><div class="summary-row"><span>Keuntungan/unit</span><b>${rupiah(calc.profit)}</b></div></div></div><div class="result-actions section-gap"><button class="btn btn-primary" id="modal-edit">Edit</button><button class="btn btn-secondary" id="modal-duplicate">Duplikat</button><button class="btn btn-secondary" id="modal-print">Cetak / PDF</button><button class="btn btn-secondary" id="modal-export">Ekspor Excel</button></div>`;
  openModal();
  $('#modal-edit').onclick = () => { closeModal(); startCalculator(calc.type, calc); };
  $('#modal-duplicate').onclick = () => { duplicate.id=''; duplicate.name=`${duplicate.name} — Salinan`; duplicate.createdAt=''; duplicate.updatedAt=''; closeModal(); startCalculator(duplicate.type, duplicate); };
  $('#modal-print').onclick = () => openReportModal(calc, true);
  $('#modal-export').onclick = () => exportExcel(calc);
}

function renderHistory() {
  const root = $('#page-history');
  const calcs = getUserCalculations().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));
  root.innerHTML = `<div class="card"><div class="card-header"><div><h2>Aktivitas Perhitungan</h2><p>Riwayat sederhana berdasarkan waktu pembaruan data.</p></div></div>${calcs.length ? `<div class="timeline">${calcs.map(c=>`<div class="timeline-item"><h3>${esc(c.name)} <span class="pill info">Versi ${c.version || 1}</span></h3><p>${formatDate(c.updatedAt)} — HPP ${rupiah(c.hpp)}, harga jual ${rupiah(c.price)}, margin ${percent(c.marginActual)}. ${esc(c.notes || '')}</p></div>`).join('')}</div>` : emptyState('↻','Belum ada riwayat','Riwayat muncul setelah perhitungan disimpan.')}</div>`;
}

function renderReports() {
  const root = $('#page-reports');
  const calcs = getUserCalculations().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));
  if (!selectedReportId && calcs[0]) selectedReportId = calcs[0].id;
  const selected = calcs.find(c=>c.id===selectedReportId) || calcs[0];
  root.innerHTML = `<div class="card"><div class="card-header"><div><h2>Laporan HPP</h2><p>Pilih perhitungan, tinjau dokumen, kemudian cetak atau ekspor.</p></div><div class="result-actions"><button class="btn btn-secondary" data-action="print-selected" ${selected?'':'disabled'}>Cetak / PDF</button><button class="btn btn-primary" data-action="export-selected" ${selected?'':'disabled'}>Ekspor Excel</button></div></div>
    <div class="filter-row"><select id="report-selector"><option value="">Pilih produk atau layanan</option>${calcs.map(c=>`<option value="${c.id}" ${selected?.id===c.id?'selected':''}>${esc(c.name)} — ${rupiah(c.hpp)}</option>`).join('')}</select></div>
    ${selected ? `<div class="report-preview">${reportHTML(selected)}</div>` : emptyState('▤','Belum ada laporan','Simpan perhitungan terlebih dahulu.')}
  </div>`;
  $('#report-selector')?.addEventListener('change', e => { selectedReportId=e.target.value; renderReports(); });
  root.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action==='print-selected' && selected) window.print();
    if (action==='export-selected' && selected) exportExcel(selected);
  });
}

function reportHTML(calc) {
  const business = currentBusiness || {};
  const docNo = `HPP/${(business.name||'UMKM').replace(/\s+/g,'').toUpperCase().slice(0,10)}/${new Date().getFullYear()}/${String((calc.version||1)).padStart(4,'0')}`;
  const rows = Object.entries(calc.categories || {}).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="text-right">${rupiah(v)}</td><td class="text-right">${percent(v/calc.totalCost*100)}</td></tr>`).join('');
  return `<article class="a4">
    <div class="report-head"><div><img src="assets/logo.svg" alt=""><p><b>${esc(business.name||'Nama Usaha')}</b><br>${esc(business.address||'Alamat usaha belum diisi')}</p></div><div class="report-title"><h2>LAPORAN PERHITUNGAN HPP</h2><p>${docNo}<br>Dibuat ${formatDate(new Date())}</p></div></div>
    <section class="report-section"><h3>IDENTITAS PRODUK / LAYANAN</h3><div class="report-info"><span>Nama: <b>${esc(calc.name)}</b></span><span>SKU/Kode: <b>${esc(calc.sku||'-')}</b></span><span>Jenis: <b>${TYPE_LABELS[calc.type]}</b></span><span>Kategori: <b>${esc(calc.category||'-')}</b></span><span>Jumlah: <b>${calc.quantity} ${esc(calc.unit)}</b></span><span>Tanggal: <b>${formatDate(calc.date)}</b></span></div></section>
    <section class="report-section"><h3>RINGKASAN HASIL</h3><div class="report-kpis"><div class="report-kpi"><small>Total Biaya</small><b>${rupiah(calc.totalCost)}</b></div><div class="report-kpi"><small>HPP per Unit</small><b>${rupiah(calc.hpp)}</b></div><div class="report-kpi"><small>Harga Jual</small><b>${rupiah(calc.price)}</b></div><div class="report-kpi"><small>Margin Aktual</small><b>${percent(calc.marginActual)}</b></div></div></section>
    <section class="report-section"><h3>RINCIAN BIAYA</h3><table><thead><tr><th>Komponen</th><th class="text-right">Nilai</th><th class="text-right">Proporsi</th></tr></thead><tbody>${rows}<tr><td><b>Total Biaya</b></td><td class="text-right"><b>${rupiah(calc.totalCost)}</b></td><td class="text-right"><b>100%</b></td></tr></tbody></table></section>
    <section class="report-section"><h3>HARGA, KEUNTUNGAN, DAN BEP</h3><div class="report-info"><span>Metode: <b>${calc.method==='margin'?'Margin':'Markup'} ${percent(calc.rate)}</b></span><span>Keuntungan per unit: <b>${rupiah(calc.profit)}</b></span><span>Biaya tetap: <b>${rupiah(calc.fixedCost)}</b></span><span>Biaya variabel/unit: <b>${rupiah(calc.variablePerUnit)}</b></span><span>BEP unit: <b>${calc.bepUnit||0} ${esc(calc.unit)}</b></span><span>BEP penjualan: <b>${rupiah(calc.bepSales)}</b></span></div></section>
    <section class="report-section"><h3>CATATAN DAN ASUMSI</h3><p style="font-size:11px;line-height:1.65">${esc(calc.notes||'Tidak ada catatan tambahan.')}</p></section>
    <div class="signature-grid"><div>Disusun oleh,<div class="signature-line">${esc(business.owner||currentUser.name)}</div></div><div>Diperiksa/Disetujui,<div class="signature-line">Pendamping / Verifikator</div></div></div>
    <footer class="report-footer"><span>Dokumen dihasilkan melalui Kalkulator HPP UMKM</span><span>Halaman 1 dari 1</span></footer>
  </article>`;
}

function openReportModal(calc, printAfter = false) {
  syncComputed();
  $('#modal-title').textContent = 'Pratinjau Laporan';
  $('#modal-body').innerHTML = `<div class="report-preview">${reportHTML(calc)}</div><div class="result-actions section-gap"><button class="btn btn-primary" id="modal-print-report">Cetak / Simpan PDF</button><button class="btn btn-secondary" id="modal-export-report">Ekspor Excel</button></div>`;
  openModal();
  $('#modal-print-report').onclick = () => window.print();
  $('#modal-export-report').onclick = () => exportExcel(calc);
  if (printAfter === false) return;
}

function exportExcel(calc) {
  const business = currentBusiness || {};
  const categoryRows = Object.entries(calc.categories || {}).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('');
  const simulations = [10,20,30,40,50].map(rate=>{const price=calc.hpp/(1-rate/100);return `<tr><td>${rate}%</td><td>${price}</td><td>${price-calc.hpp}</td></tr>`}).join('');
  const html = `<!doctype html><html><head><meta charset="UTF-8"></head><body>
    <table><tr><th colspan="2">Ringkasan HPP UMKM</th></tr><tr><td>Nama Usaha</td><td>${esc(business.name||'')}</td></tr><tr><td>Produk/Layanan</td><td>${esc(calc.name)}</td></tr><tr><td>Jenis</td><td>${TYPE_LABELS[calc.type]}</td></tr><tr><td>Total Biaya</td><td>${calc.totalCost}</td></tr><tr><td>HPP</td><td>${calc.hpp}</td></tr><tr><td>Harga Jual</td><td>${calc.price}</td></tr><tr><td>Margin Aktual</td><td>${calc.marginActual}%</td></tr><tr><td>BEP Unit</td><td>${calc.bepUnit}</td></tr></table>
    <br><table><tr><th>Rincian Biaya</th><th>Total</th></tr>${categoryRows}</table>
    <br><table><tr><th>Simulasi Margin</th><th>Harga Jual</th><th>Keuntungan</th></tr>${simulations}</table>
  </body></html>`;
  const blob = new Blob([html], {type:'application/vnd.ms-excel'});
  downloadBlob(blob, `${safeFilename(calc.name)}-HPP.xls`);
  showToast('File Excel berhasil dibuat.', 'success');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download=filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),500);
}
function safeFilename(value) { return String(value||'laporan').replace(/[^a-z0-9-_]+/gi,'-').replace(/^-|-$/g,''); }

function renderBusiness() {
  const b = currentBusiness || {name:'',owner:currentUser.name,phone:currentUser.phone,email:currentUser.email,nib:'',address:'',province:'Sulawesi Tengah',city:'Kota Palu',district:'',village:'',category:'',founded:'',workers:1,scale:'Mikro',channels:'',currency:'IDR'};
  const root = $('#page-business');
  root.innerHTML = `<form id="business-form" class="card"><div class="card-header"><div><h2>Identitas Usaha</h2><p>Informasi berikut otomatis dimasukkan ke laporan.</p></div><button class="btn btn-primary" type="submit">Simpan Profil</button></div>
    <div class="form-grid">
      <label>Nama usaha<input name="name" value="${esc(b.name)}" required></label><label>Nama pemilik<input name="owner" value="${esc(b.owner)}" required></label>
      <label>Nomor WhatsApp<input name="phone" value="${esc(b.phone)}"></label><label>Email<input name="email" type="email" value="${esc(b.email)}"></label>
      <label>NIB (opsional)<input name="nib" value="${esc(b.nib)}"></label><label>Kategori usaha<input name="category" value="${esc(b.category)}"></label>
      <label>Provinsi<input name="province" value="${esc(b.province)}"></label><label>Kabupaten/Kota<input name="city" value="${esc(b.city)}"></label>
      <label>Kecamatan<input name="district" value="${esc(b.district)}"></label><label>Desa/Kelurahan<input name="village" value="${esc(b.village)}"></label>
      <label class="full">Alamat lengkap<textarea name="address">${esc(b.address)}</textarea></label>
      <label>Tahun berdiri<input name="founded" type="number" value="${esc(b.founded)}"></label><label>Jumlah tenaga kerja<input name="workers" type="number" min="1" value="${num(b.workers)}"></label>
      <label>Skala usaha<select name="scale"><option ${b.scale==='Mikro'?'selected':''}>Mikro</option><option ${b.scale==='Kecil'?'selected':''}>Kecil</option><option ${b.scale==='Menengah'?'selected':''}>Menengah</option></select></label><label>Mata uang<select name="currency"><option value="IDR">Rupiah (IDR)</option></select></label>
      <label class="full">Kanal penjualan<input name="channels" value="${esc(b.channels)}" placeholder="Contoh: Shopee, Instagram, toko fisik"></label>
    </div></form>`;
  $('#business-form').onsubmit = event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    data.workers = num(data.workers); data.id = currentBusiness?.id || uid('business'); data.userId=currentUser.id;
    const list = readStore(KEYS.businesses, []).filter(x=>x.userId!==currentUser.id); list.push(data); writeStore(KEYS.businesses,list); currentBusiness=data; updateUserUI(); showToast('Profil usaha berhasil disimpan.','success');
  };
}

function renderGuide() {
  const root = $('#page-guide');
  const cards = [
    ['HPP','HPP adalah total seluruh biaya yang diperlukan untuk menghasilkan atau memperoleh satu unit produk/layanan.'],
    ['Tetap vs Variabel','Biaya tetap relatif tidak berubah meskipun jumlah produksi berubah. Biaya variabel mengikuti jumlah produksi.'],
    ['Margin','Harga jual = HPP ÷ (1 − persentase margin). Margin adalah keuntungan sebagai bagian dari harga jual.'],
    ['Markup','Harga jual = HPP × (1 + persentase markup). Markup adalah tambahan keuntungan dari nilai HPP.'],
    ['BEP','BEP unit = biaya tetap ÷ (harga jual − biaya variabel per unit).'],
    ['Upah Pemilik','Waktu dan tenaga pemilik tetap memiliki nilai ekonomi dan sebaiknya dimasukkan sebagai biaya tenaga kerja.'],
    ['Biaya Marketplace','Masukkan komisi, biaya layanan, iklan, voucher, afiliasi, dan estimasi retur.'],
    ['Pembaruan Data','Perbarui harga bahan secara rutin agar HPP dan harga jual tetap relevan.'],
    ['Cetak Laporan','Gunakan menu Laporan dan fitur cetak browser untuk menyimpan dokumen sebagai PDF A4.']
  ];
  root.innerHTML = `<div class="notice info">Prototipe menyediakan tooltip konseptual dan panduan singkat. Pada produksi, bagian ini dapat dikembangkan menjadi tur interaktif dan video.</div><div class="guide-grid section-gap">${cards.map(([h,p],i)=>`<article class="guide-card"><div class="guide-icon">${i+1}</div><h3>${h}</h3><p>${p}</p></article>`).join('')}</div>`;
}

function renderAdmin() {
  const users = readStore(KEYS.users, []);
  const businesses = readStore(KEYS.businesses, []);
  const calcs = readStore(KEYS.calculations, []);
  const root = $('#page-admin');
  root.innerHTML = `<div class="notice warning"><b>Mode admin prototipe.</b><span>Panel ini hanya membaca data lokal pada browser dan belum menerapkan kontrol akses produksi.</span></div>
    <div class="grid grid-4 section-gap">${statCard('Total Pengguna',users.length,'Akun lokal')}${statCard('Usaha Terdaftar',businesses.length,'Profil usaha')}${statCard('Total Perhitungan',calcs.length,'Semua akun')}${statCard('Laporan Siap Cetak',calcs.length,'Berdasarkan perhitungan')}</div>
    <div class="grid grid-2 section-gap"><div class="card"><div class="card-header"><div><h2>Pengguna</h2><p>Daftar akun yang tersimpan di browser.</p></div></div><div class="table-wrap"><table><thead><tr><th>Nama</th><th>Email</th><th>Status</th><th>Dibuat</th></tr></thead><tbody>${users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><span class="pill success">Aktif</span></td><td>${formatDate(u.createdAt)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><div class="card-header"><div><h2>Penggunaan Kalkulator</h2><p>Distribusi jenis perhitungan.</p></div></div>${barChart({Manufaktur:calcs.filter(c=>c.type==='manufacturing').length,Retail:calcs.filter(c=>c.type==='retail').length,Jasa:calcs.filter(c=>c.type==='service').length})}</div></div>`;
}

function barChart(values) {
  const max = Math.max(1,...Object.values(values));
  return `<div class="bar-chart">${Object.entries(values).map(([k,v])=>`<div class="bar-row"><span>${k}</span><div class="bar-track"><div class="bar-fill" style="width:${v/max*100}%"></div></div><b>${v}</b></div>`).join('')}</div>`;
}

function emptyState(icon,title,text,buttonLabel='',action='') {
  return `<div class="empty-state"><div class="empty-icon">${icon}</div><h3>${title}</h3><p>${text}</p>${buttonLabel?`<button class="btn btn-primary" data-action="${action}">${buttonLabel}</button>`:''}</div>`;
}

function bindCommonActions(root) {
  root.addEventListener('click', event => {
    const type = event.target.closest('[data-start-type]')?.dataset.startType;
    if (type) startCalculator(type);
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'new-calculation') { calculatorState=null; navigate('calculator'); }
    if (action === 'view-products') navigate('products');
    if (action === 'open-business') navigate('business');
    if (action === 'resume-draft') { calculatorState=getUserDraft(); navigate('calculator'); }
  });
}

function openModal() { $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }

function setupAuth() {
  $('#tab-login').onclick = () => { $('#tab-login').classList.add('active'); $('#tab-register').classList.remove('active'); $('#login-form').classList.remove('hidden'); $('#register-form').classList.add('hidden'); };
  $('#tab-register').onclick = () => { $('#tab-register').classList.add('active'); $('#tab-login').classList.remove('active'); $('#register-form').classList.remove('hidden'); $('#login-form').classList.add('hidden'); };
  $('#demo-login').onclick = () => openApp(readStore(KEYS.users, []).find(u=>u.email==='demo@umkm.id'));
  $('#login-form').onsubmit = async event => {
    event.preventDefault();
    const email = $('#login-email').value.trim().toLowerCase();
    const password = $('#login-password').value;
    const user = readStore(KEYS.users, []).find(u=>u.email.toLowerCase()===email);
    if (!user) return showToast('Email atau kata sandi tidak sesuai.','error');
    const valid = user.email==='demo@umkm.id' ? password==='demo123' : user.passwordHash === await hashPassword(password);
    if (!valid) return showToast('Email atau kata sandi tidak sesuai.','error');
    openApp(user);
  };
  $('#register-form').onsubmit = async event => {
    event.preventDefault();
    const users = readStore(KEYS.users, []);
    const email = $('#register-email').value.trim().toLowerCase();
    if (users.some(u=>u.email.toLowerCase()===email)) return showToast('Email sudah terdaftar.','error');
    const user = {id:uid('user'),name:$('#register-name').value.trim(),phone:$('#register-phone').value.trim(),email,passwordHash:await hashPassword($('#register-password').value),role:'user',active:true,createdAt:new Date().toISOString()};
    users.push(user); writeStore(KEYS.users,users); showToast('Akun berhasil dibuat.','success'); openApp(user);
  };
}

function setupAppEvents() {
  $$('.nav-item[data-page]').forEach(item => item.onclick = () => navigate(item.dataset.page));
  $('#quick-calc-button').onclick = () => { calculatorState=null; navigate('calculator'); };
  $('#logout-button').onclick = logout;
  $('#mobile-menu-button').onclick = () => $('#sidebar').classList.toggle('open');
  $('#modal').addEventListener('click', event => { if (event.target.closest('[data-close-modal]')) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key==='Escape') closeModal(); });
}

async function init() {
  seedDemoData();
  setupAuth();
  setupAppEvents();
  const session = readStore(KEYS.session, null);
  const user = session ? readStore(KEYS.users, []).find(u=>u.id===session.userId) : null;
  const demoMode = new URLSearchParams(location.search).get('demo') === '1';
  if (demoMode) openApp(readStore(KEYS.users, []).find(u=>u.email==='demo@umkm.id'));
  else if (user) openApp(user);
}

init();
