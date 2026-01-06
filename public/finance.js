// finance.js - Dashboard Keuangan dengan Sidebar Navigation

// ======================
// DOM Elements
// ======================
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');
const overlay = document.getElementById('overlay');
const menuItems = document.querySelectorAll('.menu-item');
const contentSections = document.querySelectorAll('.content-section');
const pageTitle = document.getElementById('page-title');
const userInfoSidebar = document.getElementById('user-info-sidebar');
const btnLogoutSidebar = document.getElementById('btn-logout-sidebar');

// Dashboard elements
const totalTransaksi = document.getElementById('total-transaksi');
const jumlahTransaksi = document.getElementById('jumlah-transaksi');
const penghuniAktif = document.getElementById('penghuni-aktif');
const totalDenda = document.getElementById('total-denda');
const dateInfo = document.getElementById('date-info');

// Detail elements
const detailTransaksi = document.getElementById('detail-transaksi');
const detailJumlah = document.getElementById('detail-jumlah');
const detailDenda = document.getElementById('detail-denda');

// Quick stats
const avgTransaction = document.getElementById('avg-transaction');
const todayTransaction = document.getElementById('today-transaction');
const occupancyRate = document.getElementById('occupancy-rate');
const monthlyRevenue = document.getElementById('monthly-revenue');

// Filter elements
const filterTahun = document.getElementById('filter-tahun');
const filterBulan = document.getElementById('filter-bulan');
const btnFilter = document.getElementById('btn-filter');
const btnPdfFull = document.getElementById('btn-pdf-full');
const btnPdfSummary = document.getElementById('btn-pdf-summary'); // Mungkin null
const btnReset = document.getElementById('btn-reset');

// Table elements
const tbodyTransaksi = document.getElementById('tbody-transaksi');
const tbodyPenalties = document.getElementById('tbody-penalties');
const tbodyTakeover = document.getElementById('tbody-takeover');
const tbodyRekap = document.getElementById('tbody-rekap');
const recentTransactions = document.getElementById('recent-transactions');

// Summary elements
const totalCountTransaksi = document.getElementById('total-count-transaksi');
const totalValueTransaksi = document.getElementById('total-value-transaksi');
const avgValueTransaksi = document.getElementById('avg-value-transaksi');
const totalCountDenda = document.getElementById('total-count-denda');
const totalValueDenda = document.getElementById('total-value-denda');
const avgValueDenda = document.getElementById('avg-value-denda');
const totalCountTakeover = document.getElementById('total-count-takeover');
const approvedCountTakeover = document.getElementById('approved-count-takeover');
const pendingCountTakeover = document.getElementById('pending-count-takeover');

// Menu badges
const badgeTransaksi = document.getElementById('badge-transaksi');
const badgeDenda = document.getElementById('badge-denda');
const badgeTakeover = document.getElementById('badge-takeover');

// Rekap elements
const rekapTahun = document.getElementById('rekap-tahun');

// DOM Elements baru untuk laba
const totalLaba = document.getElementById('total-laba');
const detailLaba = document.getElementById('detail-laba');
const totalBiaya = document.getElementById('total-biaya');
const detailBiaya = document.getElementById('detail-biaya');
const profitMargin = document.getElementById('profit-margin');
const growthRate = document.getElementById('growth-rate');
const tbodyProfitAnalysis = document.getElementById('tbody-profit-analysis');
const netProfitSummary = document.getElementById('net-profit-summary');
const profitMarginSummary = document.getElementById('profit-margin-summary');

// DOM Elements untuk biaya
const biayaContainer = document.getElementById('biaya-container');
const formBiaya = document.getElementById('form-biaya');
const biayaBulan = document.getElementById('biaya-bulan');
const biayaTahun = document.getElementById('biaya-tahun');
const biayaListrik = document.getElementById('biaya-listrik');
const biayaAir = document.getElementById('biaya-air');
const biayaPerawatan = document.getElementById('biaya-perawatan');
const biayaLainnya = document.getElementById('biaya-lainnya');
const keterangan = document.getElementById('keterangan');
const btnResetBiaya = document.getElementById('btn-reset-biaya');

// DOM untuk riwayat biaya
const tbodyBiayaRiwayat = document.getElementById('tbody-biaya-riwayat');
const filterBiayaTahun = document.getElementById('filter-biaya-tahun');
const filterBiayaBulan = document.getElementById('filter-biaya-bulan');
const btnFilterBiaya = document.getElementById('btn-filter-biaya');
const totalBiayaRiwayat = document.getElementById('total-biaya-riwayat');
const biayaBulanIni = document.getElementById('biaya-bulan-ini');
const badgeBiaya = document.getElementById('badge-biaya');

// Data biaya
let operationalCosts = [];
let currentMonthCost = 0;

let currentUser = null;
let currentFilter = { tahun: '', bulan: '' };
let allTransactions = [];
let allPenalties = [];
let allTakeovers = [];

// ======================
// HELPER FUNCTIONS
// ======================

// Fetch JSON helper
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Request error');
  }
  return res.json();
}

// Format currency
function formatCurrency(amount) {
  // Handle NaN, null, undefined
  if (isNaN(amount) || amount === null || amount === undefined) {
    return 'Rp 0';
  }

  // Pastikan amount adalah number
  const numAmount = Number(amount);
  if (isNaN(numAmount)) {
    return 'Rp 0';
  }

  return `Rp ${numAmount.toLocaleString('id-ID')}`;
}

// Format date
function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

// Format datetime
function formatDateTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Status badge function
function getStatusBadge(status) {
  const statusMap = {
    'lunas': 'status-approved',
    'disetujui': 'status-approved',
    'menunggu_acc': 'status-waiting',
    'menunggu_pembayaran': 'status-waiting',
    'ditolak': 'status-pending',
    'selesai': 'status-approved',
    'diproses': 'status-waiting',
    'belum_bayar': 'status-waiting',
    'dibatalkan': 'status-pending'
  };

  const badgeClass = statusMap[status] || 'status-pending';
  const statusText = status.replace('_', ' ').toUpperCase();

  return `<span class="status-badge ${badgeClass}">${statusText}</span>`;
}

// Get month name
function getMonthName(month) {
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  return months[month - 1] || '';
}

// Update date info
function updateDateInfo() {
  const now = new Date();
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  const dateString = now.toLocaleDateString('id-ID', options);
  if (dateInfo) {
    dateInfo.innerHTML = `<i class="fas fa-calendar"></i> ${dateString}`;
  }
}

// Calculate statistics
function calculateTransactionStats(transactions) {
  const stats = {
    total: 0,
    count: transactions.length,
    avg: 0,
    highest: 0,
    lowest: 0,
    today: 0,
    thisMonth: 0,
    thisYear: 0,
    lunas: 0,
    menunggu: 0
  };

  if (transactions.length === 0) return stats;

  const today = new Date().toISOString().split('T')[0];
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  let sum = 0;
  let highest = -Infinity;
  let lowest = Infinity;

  transactions.forEach(t => {
    const amount = Number(t.nominal) || 0;
    sum += amount;

    // Update highest and lowest
    if (amount > highest) highest = amount;
    if (amount < lowest) lowest = amount;

    // Check status
    if (t.status === 'lunas' || t.status === 'disetujui') {
      stats.lunas++;
    } else if (t.status === 'menunggu_pembayaran' || t.status === 'menunggu_acc') {
      stats.menunggu++;
    }

    // Check date
    const transDate = new Date(t.created_at);
    if (transDate.toISOString().split('T')[0] === today) {
      stats.today++;
    }

    if (transDate.getMonth() + 1 === currentMonth && transDate.getFullYear() === currentYear) {
      stats.thisMonth += amount;
    }

    if (transDate.getFullYear() === currentYear) {
      stats.thisYear += amount;
    }
  });

  stats.total = sum;
  stats.avg = transactions.length > 0 ? sum / transactions.length : 0;
  stats.highest = highest !== -Infinity ? highest : 0;
  stats.lowest = lowest !== Infinity ? lowest : 0;

  return stats;
}

// Calculate penalty stats
function calculatePenaltyStats(penalties) {
  const stats = {
    total: 0,
    count: penalties.length,
    avg: 0,
    terlambat: 0,
    terbayar: 0,
    belumBayar: 0
  };

  if (penalties.length === 0) return stats;

  let sum = 0;

  penalties.forEach(p => {
    const amount = Number(p.jumlah_denda) || 0;
    sum += amount;

    if (p.hari_telat > 0) {
      stats.terlambat++;
    }

    if (p.penalty_status === 'lunas' || p.penalty_status === 'disetujui') {
      stats.terbayar++;
    } else if (p.penalty_status === 'belum_bayar' || p.penalty_status === 'menunggu_acc') {
      stats.belumBayar++;
    }
  });

  stats.total = sum;
  stats.avg = penalties.length > 0 ? sum / penalties.length : 0;

  return stats;
}

// Calculate takeover stats
function calculateTakeoverStats(takeovers) {
  const stats = {
    total: takeovers.length,
    approved: 0,
    pending: 0,
    rejected: 0
  };

  takeovers.forEach(t => {
    if (t.status === 'disetujui' || t.status === 'selesai') {
      stats.approved++;
    } else if (t.status === 'menunggu_acc' || t.status === 'diproses') {
      stats.pending++;
    } else if (t.status === 'ditolak') {
      stats.rejected++;
    }
  });

  return stats;
}

// ======================
// NAVIGATION FUNCTIONS
// ======================

function setupNavigation() {
  // Menu toggle for mobile
  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      sidebar.classList.toggle('active');
      overlay.classList.toggle('active');
    });
  }

  // Close sidebar when clicking overlay
  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('active');
      overlay.classList.remove('active');
    });
  }

  // Menu item clicks
  menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = item.getAttribute('data-section');
      showSection(sectionId);
    });
  });
}

function showSection(sectionId) {
  // Update active menu item
  menuItems.forEach(item => {
    item.classList.remove('active');
    if (item.getAttribute('data-section') === sectionId) {
      item.classList.add('active');
    }
  });

  // Show selected section
  contentSections.forEach(section => {
    section.classList.remove('active');
    if (section.id === sectionId) {
      section.classList.add('active');
    }
  });

  // Update page title
  const activeItem = document.querySelector(`.menu-item[data-section="${sectionId}"]`);
  if (activeItem && pageTitle) {
    pageTitle.textContent = activeItem.querySelector('span').textContent;
  }

  // Close sidebar on mobile
  if (window.innerWidth < 992) {
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
  }

  // Load section data if needed
  loadSectionData(sectionId);
}

async function loadSectionData(sectionId) {
  try {
    switch (sectionId) {
      case 'dashboard':
        await updateDashboardStats();
        await loadRecentTransactions();
        break;
      case 'transaksi':
        await loadTransaksi(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'denda':
        await loadPenalties(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'takeover':
        await loadTakeover(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'rekap':
        await loadRekapTahunan();
        break;
    }
  } catch (error) {
    console.error(`Error loading section ${sectionId}:`, error);
  }
}

// ======================
// DASHBOARD FUNCTIONS
// ======================
async function updateDashboardStats() {
  try {
    // Load all data for stats
    await Promise.all([
      loadAllTransactions(),
      loadAllPenalties(),
      loadAllTakeovers()
    ]);

    // Calculate transaction stats
    const transStats = calculateTransactionStats(allTransactions);
    const penaltyStats = calculatePenaltyStats(allPenalties);
    const takeoverStats = calculateTakeoverStats(allTakeovers);

    // Update main stats
    if (totalTransaksi) totalTransaksi.textContent = formatCurrency(transStats.total);
    if (jumlahTransaksi) jumlahTransaksi.textContent = transStats.count;

    // Update penghuni aktif (gunakan data dari server)
    try {
      const stats = await fetchJSON('/api/finance/stats');
      if (penghuniAktif) {
        penghuniAktif.textContent = stats.penghuni_aktif || 0;
      }
    } catch (error) {
      console.error('Error loading penghuni stats:', error);
      if (penghuniAktif) {
        penghuniAktif.textContent = transStats.lunas; // fallback
      }
    }

    // Update transaction details
    if (detailTransaksi) {
      detailTransaksi.innerHTML = `
        <div><i class="fas fa-arrow-up"></i> Bulan ini: ${formatCurrency(transStats.thisMonth)}</div>
        <div><i class="fas fa-calendar"></i> Tahun ini: ${formatCurrency(transStats.thisYear)}</div>
      `;
    }

    if (detailJumlah) {
      detailJumlah.innerHTML = `
        <div><i class="fas fa-check-circle"></i> Lunas: ${transStats.lunas}</div>
        <div><i class="fas fa-clock"></i> Menunggu: ${transStats.menunggu}</div>
      `;
    }

    // Update penalty stats
    if (totalDenda) totalDenda.textContent = formatCurrency(penaltyStats.total);
    if (detailDenda) {
      detailDenda.innerHTML = `
        <div><i class="fas fa-clock"></i> Terlambat: ${penaltyStats.terlambat} kasus</div>
        <div><i class="fas fa-check"></i> Terbayar: ${penaltyStats.terbayar} kasus</div>
      `;
    }

    // Update profit information
    await updateProfitInfo(allTransactions);

    // Update quick stats
    if (avgTransaction) avgTransaction.textContent = formatCurrency(transStats.avg);
    if (todayTransaction) todayTransaction.textContent = transStats.today;
    if (monthlyRevenue) monthlyRevenue.textContent = formatCurrency(transStats.thisMonth);

    // Calculate occupancy rate
    const totalPenghuni = transStats.count > 0 ? Math.round((transStats.lunas / transStats.count) * 100) : 0;
    if (occupancyRate) occupancyRate.textContent = `${totalPenghuni}%`;

    // Update menu badges
    if (badgeTransaksi) badgeTransaksi.textContent = allTransactions.length;
    if (badgeDenda) badgeDenda.textContent = allPenalties.length;
    if (badgeTakeover) badgeTakeover.textContent = allTakeovers.length;

    // Update date info
    updateDateInfo();

  } catch (error) {
    console.error('Error updating dashboard stats:', error);
  }
}

// Fungsi khusus untuk update kartu biaya di dashboard
async function updateBiayaCard() {
  try {
    // Ambil data biaya operasional
    const operationalCostsData = await fetchJSON('/api/finance/operational-costs');

    // Hitung total biaya bulan ini
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    let currentMonthCost = 0;

    operationalCostsData.forEach(cost => {
      if (cost.created_at) {
        const costDate = new Date(cost.created_at);
        const costMonth = costDate.getMonth() + 1;
        const costYear = costDate.getFullYear();

        if (costMonth === currentMonth && costYear === currentYear) {
          currentMonthCost += Number(cost.nominal) || 0;
        }
      }
    });

    // Update kartu biaya
    if (totalBiaya) {
      totalBiaya.textContent = formatCurrency(currentMonthCost);
    }

    return currentMonthCost;

  } catch (error) {
    console.error('Error updating biaya card:', error);
    if (totalBiaya) {
      totalBiaya.textContent = 'Rp 0';
    }
    return 0;
  }
}

async function loadStats() {
  try {
    const s = await fetchJSON('/api/finance/stats');

    // Update ringkasan di header
    const ringkasanEl = document.getElementById('ringkasan');
    if (ringkasanEl) {
      ringkasanEl.textContent =
        `Total Transaksi: Rp ${Number(s.total_transaksi ?? 0).toLocaleString('id-ID')} | ` +
        `Jumlah Transaksi: ${s.jumlah_transaksi ?? 0} | ` +
        `Penghuni Aktif: ${s.penghuni_aktif ?? 0} | ` +
        `Penghuni Tidak Aktif: ${s.penghuni_tidak_aktif ?? 0}`;
    }

    // Update kartu statistik
    if (totalTransaksi) {
      totalTransaksi.textContent = `Rp ${Number(s.total_transaksi ?? 0).toLocaleString('id-ID')}`;
    }

    if (jumlahTransaksi) {
      jumlahTransaksi.textContent = s.jumlah_transaksi ?? 0;
    }

    if (penghuniAktif) {
      penghuniAktif.textContent = s.penghuni_aktif ?? 0;
    }

  } catch (err) {
    console.error('Error loading stats:', err);
    const ringkasanEl = document.getElementById('ringkasan');
    if (ringkasanEl) {
      ringkasanEl.textContent = 'Gagal memuat ringkasan';
    }
  }
}

async function loadAllTransactions() {
  try {
    const data = await fetchJSON('/api/finance/report');
    allTransactions = data.transaksi || [];
  } catch (error) {
    console.error('Error loading all transactions:', error);
    allTransactions = [];
  }
}

async function loadAllPenalties() {
  try {
    allPenalties = await fetchJSON('/api/finance/penalties');
  } catch (error) {
    console.error('Error loading all penalties:', error);
    allPenalties = [];
  }
}

async function loadAllTakeovers() {
  try {
    const data = await fetchJSON('/api/finance/report');
    allTakeovers = data.takeovers || [];
  } catch (error) {
    console.error('Error loading all takeovers:', error);
    allTakeovers = [];
  }
}

async function loadRecentTransactions() {
  if (!recentTransactions) return;

  try {
    recentTransactions.innerHTML = '<tr><td colspan="5" class="loading">Memuat transaksi terbaru...</td></tr>';

    // Sort by date descending and take top 5
    const recent = [...allTransactions]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 5);

    recentTransactions.innerHTML = '';

    if (recent.length === 0) {
      recentTransactions.innerHTML = `
        <tr>
          <td colspan="5" class="empty-state">
            <i class="fas fa-money-bill-wave"></i><br>
            Tidak ada transaksi terbaru
          </td>
        </tr>
      `;
      return;
    }

    recent.forEach(t => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${formatDate(t.created_at)}</td>
        <td><strong>${t.penghuni || '-'}</strong></td>
        <td>${t.kamar || '-'}</td>
        <td>${formatCurrency(t.nominal || 0)}</td>
        <td>${getStatusBadge(t.status || 'menunggu')}</td>
      `;
      recentTransactions.appendChild(row);
    });

  } catch (error) {
    console.error('Error loading recent transactions:', error);
    recentTransactions.innerHTML = `
      <tr>
        <td colspan="5" class="loading">Gagal memuat transaksi terbaru</td>
      </tr>
    `;
  }
}

// ======================
// FILTER FUNCTIONS
// ======================

function setupFilter() {
  // Set current year as default
  const currentYear = new Date().getFullYear();
  if (filterTahun) {
    filterTahun.value = currentYear;
  }
  currentFilter.tahun = currentYear.toString();
  
  if (btnFilter) {
    btnFilter.addEventListener('click', async () => {
      if (filterTahun) currentFilter.tahun = filterTahun.value;
      if (filterBulan) currentFilter.bulan = filterBulan.value;
      
      // Reload all sections with new filter
      await loadTransaksi(currentFilter.tahun, currentFilter.bulan);
      await loadPenalties(currentFilter.tahun, currentFilter.bulan);
      await loadTakeover(currentFilter.tahun, currentFilter.bulan);
      await updateDashboardStats(); // Update stats juga
    });
  }
  
  if (btnPdfFull) {
    btnPdfFull.addEventListener('click', () => {
      const tahun = filterTahun ? filterTahun.value : '';
      const bulan = filterBulan ? filterBulan.value : '';
      
      const qs = new URLSearchParams();
      if (tahun) qs.append('tahun', tahun);
      if (bulan) qs.append('bulan', bulan);
      
      window.open('/api/finance/report/pdf-full?' + qs.toString());
    });
  }
  
  // PERBAIKAN: Tambahkan event listener untuk btnPdfSummary
  if (btnPdfSummary) {
    btnPdfSummary.addEventListener('click', async () => {
      try {
        const tahun = filterTahun ? filterTahun.value : '';
        const bulan = filterBulan ? filterBulan.value : '';
        
        // Tampilkan loading
        if (btnPdfSummary) {
          const originalHTML = btnPdfSummary.innerHTML;
          btnPdfSummary.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Membuat PDF...';
          btnPdfSummary.disabled = true;
          
          setTimeout(() => {
            btnPdfSummary.innerHTML = originalHTML;
            btnPdfSummary.disabled = false;
          }, 3000);
        }
        
        // Ambil data untuk summary
        await generatePDFSummary(tahun, bulan);
        
      } catch (error) {
        console.error('Error generating PDF summary:', error);
        alert('Gagal membuat PDF summary: ' + error.message);
      }
    });
  }
  
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      const currentYear = new Date().getFullYear();
      if (filterTahun) filterTahun.value = currentYear;
      if (filterBulan) filterBulan.value = '';
      currentFilter.tahun = currentYear.toString();
      currentFilter.bulan = '';
      
      // Reload with reset filter
      if (btnFilter) btnFilter.click();
    });
  }
}

// Fungsi untuk generate PDF Summary
async function generatePDFSummary(tahun = '', bulan = '') {
  try {
    const qs = new URLSearchParams();
    if (tahun) qs.append('tahun', tahun);
    if (bulan) qs.append('bulan', bulan);
    
    // Gunakan endpoint yang akan kita buat di server.js
    window.open('/api/finance/report/pdf-summary?' + qs.toString());
    
  } catch (error) {
    console.error('Error in generatePDFSummary:', error);
    throw error;
  }
}

// ======================
// SECTION: TRANSAKSI
// ======================

async function loadTransaksi(tahun = '', bulan = '') {
  if (!tbodyTransaksi) return;

  try {
    tbodyTransaksi.innerHTML = '<tr><td colspan="8" class="loading">Memuat data transaksi...</td></tr>';

    const qs = new URLSearchParams();
    if (tahun) qs.append('tahun', tahun);
    if (bulan) qs.append('bulan', bulan);

    const data = await fetchJSON(`/api/finance/report?${qs.toString()}`);
    const transactions = data.transaksi || [];

    tbodyTransaksi.innerHTML = '';

    if (transactions.length === 0) {
      tbodyTransaksi.innerHTML = `
        <tr>
          <td colspan="8" class="empty-state">
            <i class="fas fa-money-bill-wave"></i><br>
            Tidak ada data transaksi
          </td>
        </tr>
      `;
      updateTransactionSummary(transactions);
      return;
    }

    // Update summary
    updateTransactionSummary(transactions);

    transactions.forEach((t, index) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${index + 1}</td>
        <td>${formatDateTime(t.created_at)}</td>
        <td><strong>${t.penghuni || '-'}</strong></td>
        <td>${t.kamar || '-'}</td>
        <td>${formatCurrency(t.nominal || 0)}</td>
        <td>${getStatusBadge(t.status || 'menunggu')}</td>
        <td>
          ${t.bukti_transfer_path
          ? `<a href="${t.bukti_transfer_path}" target="_blank" class="btn-link">
                <i class="fas fa-external-link-alt"></i> Lihat
              </a>`
          : '<em style="color: #666;">Tidak tersedia</em>'
        }
        </td>
        <td>
          ${t.ktp_path
          ? `<a href="${t.ktp_path}" target="_blank" class="btn-link">
                <i class="fas fa-external-link-alt"></i> Lihat
              </a>`
          : '<em style="color: #666;">Tidak tersedia</em>'
        }
        </td>
      `;
      tbodyTransaksi.appendChild(row);
    });

  } catch (error) {
    console.error('Error loading transaksi:', error);
    tbodyTransaksi.innerHTML = `
      <tr>
        <td colspan="8" class="loading">Gagal memuat data transaksi</td>
      </tr>
    `;
  }
}

function updateTransactionSummary(transactions) {
  if (!totalCountTransaksi || !totalValueTransaksi || !avgValueTransaksi) return;

  const stats = calculateTransactionStats(transactions);

  totalCountTransaksi.textContent = stats.count;
  totalValueTransaksi.textContent = formatCurrency(stats.total);
  avgValueTransaksi.textContent = formatCurrency(stats.avg);
}

// ======================
// SECTION: DENDA
// ======================

async function loadPenalties(tahun = '', bulan = '') {
  if (!tbodyPenalties) return;

  try {
    tbodyPenalties.innerHTML = '<tr><td colspan="9" class="loading">Memuat data denda...</td></tr>';

    const params = new URLSearchParams();
    if (tahun) params.append('tahun', tahun);
    if (bulan) params.append('bulan', bulan);

    const penalties = await fetchJSON('/api/finance/penalties?' + params.toString());

    tbodyPenalties.innerHTML = '';

    if (!penalties || penalties.length === 0) {
      tbodyPenalties.innerHTML = `
        <tr>
          <td colspan="9" class="empty-state">
            <i class="fas fa-clock"></i><br>
            Tidak ada data denda
          </td>
        </tr>
      `;
      updatePenaltySummary(penalties);
      return;
    }

    // Update summary
    updatePenaltySummary(penalties);

    penalties.forEach((p, index) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${index + 1}</td>
        <td>${formatDate(p.created_at)}</td>
        <td><strong>${p.penghuni || '-'}</strong></td>
        <td>${p.kamar || '-'}</td>
        <td>${p.hari_telat || 0} hari</td>
        <td>${formatCurrency(p.jumlah_denda || 0)}</td>
        <td>${p.extend_month || '-'} bulan</td>
        <td>${getStatusBadge(p.penalty_status || 'belum_bayar')}</td>
        <td>
          ${p.bukti_transfer_path
          ? `<a href="${p.bukti_transfer_path}" target="_blank" class="btn-link">
                <i class="fas fa-external-link-alt"></i> Lihat
              </a>`
          : '<em style="color: #666;">Tidak tersedia</em>'
        }
        </td>
      `;
      tbodyPenalties.appendChild(row);
    });

  } catch (error) {
    console.error('Error loading penalties:', error);
    tbodyPenalties.innerHTML = `
      <tr>
        <td colspan="9" class="loading">Gagal memuat data denda</td>
      </tr>
    `;
  }
}

function updatePenaltySummary(penalties) {
  if (!totalCountDenda || !totalValueDenda || !avgValueDenda) return;

  const stats = calculatePenaltyStats(penalties);

  totalCountDenda.textContent = stats.count;
  totalValueDenda.textContent = formatCurrency(stats.total);
  avgValueDenda.textContent = formatCurrency(stats.avg);
}

// ======================
// SECTION: TAKE OVER
// ======================

async function loadTakeover(tahun = '', bulan = '') {
  if (!tbodyTakeover) return;

  try {
    tbodyTakeover.innerHTML = '<tr><td colspan="7" class="loading">Memuat data take over...</td></tr>';

    const qs = new URLSearchParams();
    if (tahun) qs.append('tahun', tahun);
    if (bulan) qs.append('bulan', bulan);

    const data = await fetchJSON(`/api/finance/report?${qs.toString()}`);
    const takeovers = data.takeovers || [];

    tbodyTakeover.innerHTML = '';

    if (takeovers.length === 0) {
      tbodyTakeover.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <i class="fas fa-exchange-alt"></i><br>
            Tidak ada data take over
          </td>
        </tr>
      `;
      updateTakeoverSummary(takeovers);
      return;
    }

    // Update summary
    updateTakeoverSummary(takeovers);

    takeovers.forEach((t, index) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${index + 1}</td>
        <td>${formatDate(t.created_at)}</td>
        <td><strong>${t.penghuni_lama || '-'}</strong></td>
        <td><strong>${t.penghuni_baru || '-'}</strong></td>
        <td>${t.kamar || '-'}</td>
        <td>${getStatusBadge(t.status || 'menunggu_acc')}</td>
        <td>
          ${t.dokumen_path
          ? `<a href="${t.dokumen_path}" target="_blank" class="btn-link">
                <i class="fas fa-external-link-alt"></i> Lihat
              </a>`
          : '<em style="color: #666;">Tidak tersedia</em>'
        }
        </td>
      `;
      tbodyTakeover.appendChild(row);
    });

  } catch (error) {
    console.error('Error loading takeovers:', error);
    tbodyTakeover.innerHTML = `
      <tr>
        <td colspan="7" class="loading">Gagal memuat data take over</td>
      </tr>
    `;
  }
}

function updateTakeoverSummary(takeovers) {
  if (!totalCountTakeover || !approvedCountTakeover || !pendingCountTakeover) return;

  const stats = calculateTakeoverStats(takeovers);

  totalCountTakeover.textContent = stats.total;
  approvedCountTakeover.textContent = stats.approved;
  pendingCountTakeover.textContent = stats.pending;
}

// ======================
// SECTION: REKAP BULANAN
// ======================

async function loadRekapTahunan() {
  if (!tbodyRekap) return;

  try {
    tbodyRekap.innerHTML = '<tr><td colspan="6" class="loading">Memuat rekap tahunan...</td></tr>';

    const tahun = rekapTahun ? rekapTahun.value : new Date().getFullYear();
    const qs = new URLSearchParams();
    qs.append('tahun', tahun);

    const data = await fetchJSON(`/api/finance/report?${qs.toString()}`);
    const transactions = data.transaksi || [];

    // Group by month
    const monthlyData = {};
    for (let month = 1; month <= 12; month++) {
      monthlyData[month] = {
        month,
        count: 0,
        total: 0,
        highest: 0,
        lowest: Infinity,
        transactions: []
      };
    }

    // Process transactions
    transactions.forEach(t => {
      const date = new Date(t.created_at);
      const month = date.getMonth() + 1;
      const amount = Number(t.nominal) || 0;

      if (monthlyData[month]) {
        monthlyData[month].count++;
        monthlyData[month].total += amount;
        monthlyData[month].transactions.push(t);

        if (amount > monthlyData[month].highest) {
          monthlyData[month].highest = amount;
        }

        if (amount < monthlyData[month].lowest) {
          monthlyData[month].lowest = amount;
        }
      }
    });

    // Update summary cards
    document.querySelectorAll('.summary-card').forEach(card => {
      const monthValue = card.querySelector('.summary-value');
      const monthDetail = card.querySelector('.summary-detail');
      const month = parseInt(monthValue.getAttribute('data-month'));

      const data = monthlyData[month];
      monthValue.textContent = formatCurrency(data.total);
      monthDetail.textContent = `${data.count} transaksi`;
    });

    // Update table
    tbodyRekap.innerHTML = '';

    for (let month = 1; month <= 12; month++) {
      const data = monthlyData[month];
      const avg = data.count > 0 ? data.total / data.count : 0;
      const lowest = data.lowest !== Infinity ? data.lowest : 0;

      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${getMonthName(month)}</strong></td>
        <td>${data.count}</td>
        <td>${formatCurrency(data.total)}</td>
        <td>${formatCurrency(avg)}</td>
        <td>${formatCurrency(data.highest)}</td>
        <td>${formatCurrency(lowest)}</td>
      `;
      tbodyRekap.appendChild(row);
    }

  } catch (error) {
    console.error('Error loading rekap tahunan:', error);
    tbodyRekap.innerHTML = `
      <tr>
        <td colspan="6" class="loading">Gagal memuat rekap tahunan</td>
      </tr>
    `;
  }
}

// ======================
// AUTHENTICATION FUNCTIONS
// ======================

async function checkAuth() {
  try {
    currentUser = await fetchJSON('/api/auth/me');
  } catch {
    currentUser = null;
  }

  if (!currentUser) {
    alert('Silakan login terlebih dahulu.');
    window.location = 'index.html';
    return false;
  }

  if (currentUser.role !== 'keuangan') {
    alert('Halaman ini hanya untuk keuangan.');
    window.location = 'index.html';
    return false;
  }

  // Update user info in sidebar
  if (userInfoSidebar) {
    userInfoSidebar.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
        <i class="fas fa-user-circle" style="font-size: 2rem;"></i>
        <div>
          <strong>${currentUser.name}</strong><br>
          <small style="color: rgba(255,255,255,0.7);">${currentUser.email || currentUser.phone || ''}</small><br>
          <small style="color: rgba(255,255,255,0.7);">Role: ${currentUser.role}</small>
        </div>
      </div>
    `;
  }

  return true;
}

// Logout handling
if (btnLogoutSidebar) {
  btnLogoutSidebar.addEventListener('click', async () => {
    if (!confirm('Yakin ingin logout?')) return;

    try {
      await fetchJSON('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout error:', error);
    }
    window.location = 'index.html';
  });
}

// ======================
// EVENT LISTENERS
// ======================

if (rekapTahun) {
  rekapTahun.addEventListener('change', () => {
    loadRekapTahunan();
  });
}

// ======================
// FUNGSI PERHITUNGAN LABA
// ======================

// Fungsi untuk menghitung biaya operasional (dapat dikustomisasi)
function calculateOperationalCosts(totalRevenue) {
  // Contoh perhitungan biaya:
  // 1. Biaya listrik & air: 15% dari pendapatan
  // 2. Perawatan & maintenance: 10% dari pendapatan
  // 3. Gaji karyawan: 20% dari pendapatan
  // 4. Lain-lain: 5% dari pendapatan
  // Total biaya: 50% dari pendapatan (contoh)

  const costs = {
    electricityWater: Math.round(totalRevenue * 0.15),
    maintenance: Math.round(totalRevenue * 0.10),
    salary: Math.round(totalRevenue * 0.20),
    other: Math.round(totalRevenue * 0.05),
    total: Math.round(totalRevenue * 0.50)
  };

  return costs;
}

// Fungsi untuk menghitung laba
function calculateProfit(revenue, month = null) {
  const costs = calculateOperationalCosts(revenue);
  const grossProfit = revenue - costs.total;
  const netProfit = grossProfit; // Untuk sederhana, laba bersih = laba kotor
  const margin = revenue > 0 ? Math.round((netProfit / revenue) * 100) : 0;

  return {
    revenue,
    costs: costs.total,
    grossProfit,
    netProfit,
    margin,
    costBreakdown: costs
  };
}

// Fungsi untuk menghitung pertumbuhan
function calculateGrowth(currentRevenue, previousRevenue) {
  if (previousRevenue === 0) return 100; // Jika sebelumnya 0, growth 100%
  return Math.round(((currentRevenue - previousRevenue) / previousRevenue) * 100);
}

// Fungsi untuk update informasi laba di dashboard
function updateProfitInfo(transactions, previousMonthRevenue = 0) {
  const revenue = transactions.reduce((sum, t) => sum + Number(t.nominal || 0), 0);
  const profitData = calculateProfit(revenue);

  // Update kartu laba
  if (totalLaba) {
    totalLaba.textContent = formatCurrency(profitData.netProfit);
  }

  if (detailLaba) {
    detailLaba.innerHTML = `
      <div><i class="fas fa-arrow-up"></i> Bulan ini: ${formatCurrency(profitData.netProfit)}</div>
      <div><i class="fas fa-percentage"></i> Margin: ${profitData.margin}%</div>
    `;
  }

  // Update kartu biaya
  if (totalBiaya) {
    totalBiaya.textContent = formatCurrency(profitData.costs);
  }

  if (detailBiaya) {
    detailBiaya.innerHTML = `
      <div><i class="fas fa-list"></i> Biaya bulan ini: ${formatCurrency(profitData.costs)}</div>
      <div><i class="fas fa-home"></i> Perawatan: ${formatCurrency(profitData.costBreakdown.maintenance)}</div>
    `;
  }

  // Update statistik cepat
  if (profitMargin) {
    profitMargin.textContent = `${profitData.margin}%`;
  }

  if (growthRate) {
    const growth = calculateGrowth(revenue, previousMonthRevenue);
    growthRate.textContent = `${growth}%`;
    growthRate.style.color = growth >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
  }

  // Update summary di section transaksi
  if (netProfitSummary) {
    netProfitSummary.textContent = formatCurrency(profitData.netProfit);
  }

  if (profitMarginSummary) {
    profitMarginSummary.textContent = `${profitData.margin}%`;
    profitMarginSummary.style.color = profitData.margin >= 20 ? 'var(--success-color)' :
      profitData.margin >= 10 ? 'var(--warning-color)' : 'var(--danger-color)';
  }

  return profitData;
}

// Fungsi untuk load analisis laba per bulan
async function loadProfitAnalysis() {
  if (!tbodyProfitAnalysis) return;

  try {
    tbodyProfitAnalysis.innerHTML = '<tr><td colspan="6" class="loading">Memuat analisis laba...</td></tr>';

    // Ambil data transaksi per bulan
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    const currentYear = new Date().getFullYear();
    const profitAnalysis = [];

    // Loop untuk setiap bulan
    for (let month = 1; month <= 12; month++) {
      const qs = new URLSearchParams();
      qs.append('tahun', currentYear);
      qs.append('bulan', month);

      try {
        const data = await fetchJSON(`/api/finance/report?${qs.toString()}`);
        const transactions = data.transaksi || [];
        const revenue = transactions.reduce((sum, t) => sum + Number(t.nominal || 0), 0);

        if (revenue > 0) {
          const profitData = calculateProfit(revenue, month);
          profitAnalysis.push({
            month,
            monthName: monthNames[month - 1],
            revenue,
            costs: profitData.costs,
            grossProfit: profitData.grossProfit,
            netProfit: profitData.netProfit,
            margin: profitData.margin
          });
        }
      } catch (error) {
        console.error(`Error loading data for month ${month}:`, error);
      }
    }

    // Update tabel
    tbodyProfitAnalysis.innerHTML = '';

    if (profitAnalysis.length === 0) {
      tbodyProfitAnalysis.innerHTML = `
        <tr>
          <td colspan="6" class="empty-state">
            <i class="fas fa-chart-line"></i><br>
            Tidak ada data analisis laba
          </td>
        </tr>
      `;
      return;
    }

    // Hitung total
    let totalRevenue = 0;
    let totalCosts = 0;
    let totalNetProfit = 0;

    profitAnalysis.forEach(item => {
      totalRevenue += item.revenue;
      totalCosts += item.costs;
      totalNetProfit += item.netProfit;

      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${item.monthName}</strong></td>
        <td>${formatCurrency(item.revenue)}</td>
        <td>${formatCurrency(item.costs)}</td>
        <td>${formatCurrency(item.grossProfit)}</td>
        <td>${formatCurrency(item.netProfit)}</td>
        <td>
          <span class="${item.margin >= 20 ? 'text-success' : item.margin >= 10 ? 'text-warning' : 'text-danger'}">
            ${item.margin}%
          </span>
        </td>
      `;
      tbodyProfitAnalysis.appendChild(row);
    });

    // Tambahkan baris total
    const totalMargin = totalRevenue > 0 ? Math.round((totalNetProfit / totalRevenue) * 100) : 0;
    const totalRow = document.createElement('tr');
    totalRow.style.fontWeight = 'bold';
    totalRow.style.backgroundColor = '#f8f9fa';
    totalRow.innerHTML = `
      <td><strong>TOTAL ${currentYear}</strong></td>
      <td>${formatCurrency(totalRevenue)}</td>
      <td>${formatCurrency(totalCosts)}</td>
      <td>${formatCurrency(totalRevenue - totalCosts)}</td>
      <td>${formatCurrency(totalNetProfit)}</td>
      <td>
        <span class="${totalMargin >= 20 ? 'text-success' : totalMargin >= 10 ? 'text-warning' : 'text-danger'}">
          ${totalMargin}%
        </span>
      </td>
    `;
    tbodyProfitAnalysis.appendChild(totalRow);

  } catch (error) {
    console.error('Error loading profit analysis:', error);
    tbodyProfitAnalysis.innerHTML = `
      <tr>
        <td colspan="6" class="loading">Gagal memuat analisis laba</td>
      </tr>
    `;
  }
}

// Update fungsi updateDashboardStats untuk include laba
async function updateDashboardStats() {
  try {
    // Load all data for stats
    await Promise.all([
      loadAllTransactions(),
      loadAllPenalties(),
      loadAllTakeovers()
    ]);

    // Calculate transaction stats
    const transStats = calculateTransactionStats(allTransactions);
    const penaltyStats = calculatePenaltyStats(allPenalties);
    const takeoverStats = calculateTakeoverStats(allTakeovers);

    // Update main stats
    if (totalTransaksi) totalTransaksi.textContent = formatCurrency(transStats.total);
    if (jumlahTransaksi) jumlahTransaksi.textContent = transStats.count;

    // Update transaction details
    if (detailTransaksi) {
      detailTransaksi.innerHTML = `
        <div><i class="fas fa-arrow-up"></i> Bulan ini: ${formatCurrency(transStats.thisMonth)}</div>
        <div><i class="fas fa-calendar"></i> Tahun ini: ${formatCurrency(transStats.thisYear)}</div>
      `;
    }

    if (detailJumlah) {
      detailJumlah.innerHTML = `
        <div><i class="fas fa-check-circle"></i> Lunas: ${transStats.lunas}</div>
        <div><i class="fas fa-clock"></i> Menunggu: ${transStats.menunggu}</div>
      `;
    }

    // Update penalty stats
    if (totalDenda) totalDenda.textContent = formatCurrency(penaltyStats.total);
    if (detailDenda) {
      detailDenda.innerHTML = `
        <div><i class="fas fa-clock"></i> Terlambat: ${penaltyStats.terlambat} kasus</div>
        <div><i class="fas fa-check"></i> Terbayar: ${penaltyStats.terbayar} kasus</div>
      `;
    }

    // Update profit information
    updateProfitInfo(allTransactions);

    // Update quick stats
    if (avgTransaction) avgTransaction.textContent = formatCurrency(transStats.avg);
    if (todayTransaction) todayTransaction.textContent = transStats.today;
    if (monthlyRevenue) monthlyRevenue.textContent = formatCurrency(transStats.thisMonth);

    // Calculate occupancy rate
    const totalPenghuni = transStats.count > 0 ? Math.round((transStats.lunas / transStats.count) * 100) : 0;
    if (occupancyRate) occupancyRate.textContent = `${totalPenghuni}%`;

    // Update menu badges
    if (badgeTransaksi) badgeTransaksi.textContent = allTransactions.length;
    if (badgeDenda) badgeDenda.textContent = allPenalties.length;
    if (badgeTakeover) badgeTakeover.textContent = allTakeovers.length;

    // Update date info
    updateDateInfo();

  } catch (error) {
    console.error('Error updating dashboard stats:', error);
  }
}

// Update fungsi loadSectionData untuk include profit analysis
async function loadSectionData(sectionId) {
  try {
    switch (sectionId) {
      case 'dashboard':
        await updateDashboardStats();
        await loadRecentTransactions();
        break;
      case 'transaksi':
        await loadTransaksi(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'denda':
        await loadPenalties(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'takeover':
        await loadTakeover(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'rekap':
        await loadRekapTahunan();
        await loadProfitAnalysis();
        break;
    }
  } catch (error) {
    console.error(`Error loading section ${sectionId}:`, error);
  }
}

// Update fungsi loadTransaksi untuk include profit summary
async function loadTransaksi(tahun = '', bulan = '') {
  if (!tbodyTransaksi) return;

  try {
    tbodyTransaksi.innerHTML = '<tr><td colspan="8" class="loading">Memuat data transaksi...</td></tr>';

    const qs = new URLSearchParams();
    if (tahun) qs.append('tahun', tahun);
    if (bulan) qs.append('bulan', bulan);

    const data = await fetchJSON(`/api/finance/report?${qs.toString()}`);
    const transactions = data.transaksi || [];

    tbodyTransaksi.innerHTML = '';

    if (transactions.length === 0) {
      tbodyTransaksi.innerHTML = `
        <tr>
          <td colspan="8" class="empty-state">
            <i class="fas fa-money-bill-wave"></i><br>
            Tidak ada data transaksi
          </td>
        </tr>
      `;
      updateTransactionSummary(transactions);
      // Update profit info dengan data kosong
      updateProfitInfo(transactions);
      return;
    }

    // Update summary
    updateTransactionSummary(transactions);

    // Update profit information
    updateProfitInfo(transactions);

    transactions.forEach((t, index) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td>${index + 1}</td>
        <td>${formatDateTime(t.created_at)}</td>
        <td><strong>${t.penghuni || '-'}</strong></td>
        <td>${t.kamar || '-'}</td>
        <td>${formatCurrency(t.nominal || 0)}</td>
        <td>${getStatusBadge(t.status || 'menunggu')}</td>
        <td>
          ${t.bukti_transfer_path
          ? `<a href="${t.bukti_transfer_path}" target="_blank" class="btn-link">
                <i class="fas fa-external-link-alt"></i> Lihat
              </a>`
          : '<em style="color: #666;">Tidak tersedia</em>'
        }
        </td>
        <td>
          ${t.ktp_path
          ? `<a href="${t.ktp_path}" target="_blank" class="btn-link">
                <i class="fas fa-external-link-alt"></i> Lihat
              </a>`
          : '<em style="color: #666;">Tidak tersedia</em>'
        }
        </td>
      `;
      tbodyTransaksi.appendChild(row);
    });

  } catch (error) {
    console.error('Error loading transaksi:', error);
    tbodyTransaksi.innerHTML = `
      <tr>
        <td colspan="8" class="loading">Gagal memuat data transaksi</td>
      </tr>
    `;
  }
}

// Fungsi untuk setup form biaya
function setupBiayaForm() {
  if (!formBiaya || !biayaContainer) return;

  // Set bulan dan tahun saat ini
  const now = new Date();
  const currentMonth = now.getMonth() + 1; // 1-12
  const currentYear = now.getFullYear();

  if (biayaBulan) biayaBulan.value = currentMonth;
  if (biayaTahun) biayaTahun.value = currentYear;

  // Event listener untuk form biaya
  formBiaya.addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveBiayaOperasional();
  });

  // Event listener untuk reset form
  if (btnResetBiaya) {
    btnResetBiaya.addEventListener('click', resetBiayaForm);
  }

  // Event listener untuk filter riwayat biaya
  if (btnFilterBiaya) {
    btnFilterBiaya.addEventListener('click', () => {
      loadRiwayatBiaya(
        filterBiayaTahun?.value,
        filterBiayaBulan?.value
      );
    });
  }

  // Set tahun saat ini di filter biaya
  if (filterBiayaTahun) {
    filterBiayaTahun.value = currentYear;
  }
}

// Fungsi untuk reset form biaya
function resetBiayaForm() {
  if (!formBiaya) return;

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  if (biayaBulan) biayaBulan.value = currentMonth;
  if (biayaTahun) biayaTahun.value = currentYear;
  if (biayaListrik) biayaListrik.value = '';
  if (biayaAir) biayaAir.value = '';
  if (biayaPerawatan) biayaPerawatan.value = '';
  if (biayaLainnya) biayaLainnya.value = '';
  if (keterangan) keterangan.value = '';
}

// Fungsi untuk menyimpan biaya operasional (versi diperbaiki)
// Update fungsi saveBiayaOperasional untuk refresh dashboard
async function saveBiayaOperasional() {
  try {
    // ... kode validasi dan penyiapan data ...

    // Kirim ke API
    const response = await fetchJSON('/api/finance/operational-costs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(biayaData)
    });

    alert('Biaya operasional berhasil disimpan!');
    resetBiayaForm();

    // PERBAIKAN: Refresh semua data yang terkait
    await Promise.all([
      loadOperationalCosts(),      // Refresh tabel biaya
      loadRiwayatBiaya(),          // Refresh riwayat
      updateDashboardStats()       // Refresh dashboard (termasuk kartu biaya)
    ]);

  } catch (error) {
    console.error('Error saving biaya:', error);
    alert('Gagal menyimpan biaya operasional: ' + error.message);
  }
}


// Setup form biaya sederhana
function setupSimpleBiayaForm() {
  const formAddBiaya = document.getElementById('form-add-operational-cost');
  if (!formAddBiaya) return;

  formAddBiaya.addEventListener('submit', async function (e) {
    e.preventDefault();

    const formData = new FormData(this);
    const payload = {
      jenis_biaya: formData.get('jenis_biaya'),
      nominal: formData.get('nominal'),
      keterangan: formData.get('keterangan')
    };

    // Tambahkan bulan dan tahun saat ini
    const now = new Date();
    payload.bulan = now.getMonth() + 1;
    payload.tahun = now.getFullYear();

    try {
      const response = await fetchJSON('/api/finance/operational-costs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      alert('Biaya operasional berhasil ditambahkan');
      this.reset();
      await loadOperationalCosts();
      await loadRiwayatBiaya();
    } catch (err) {
      alert('Gagal menyimpan biaya operasional: ' + err.message);
    }
  });
}

// ================= BIAYA OPERASIONAL =================

// Load riwayat biaya operasional
async function loadOperationalCosts() {
  try {
    console.log('Loading operational costs...');

    // Cek apakah tabel biaya operasional ada
    const tbody = document.getElementById('tbody-operational-costs');
    if (!tbody) {
      console.log('Tabel biaya operasional tidak ditemukan di DOM');
      return;
    }

    tbody.innerHTML = '<tr><td colspan="5">Memuat data biaya...</td></tr>';

    const data = await fetchJSON('/api/finance/operational-costs');

    tbody.innerHTML = '';

    if (!data || !data.length) {
      tbody.innerHTML = '<tr><td colspan="5">Belum ada data biaya operasional</td></tr>';
      return;
    }

    console.log('Loaded operational costs:', data.length);

    data.forEach(cost => {
      tbody.innerHTML += `
        <tr>
          <td>${new Date(cost.created_at).toLocaleDateString('id-ID')}</td>
          <td>${cost.jenis_biaya || 'Biaya'}</td>
          <td>Rp ${Number(cost.nominal || 0).toLocaleString('id-ID')}</td>
          <td>${cost.keterangan || '-'}</td>
          <td>${cost.bukti_path ? `<a href="${cost.bukti_path}" target="_blank">Lihat</a>` : '-'}</td>
        </tr>
      `;
    });

  } catch (err) {
    console.error('Gagal memuat biaya operasional:', err);
    const tbody = document.getElementById('tbody-operational-costs');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="5">Gagal memuat biaya operasional</td></tr>';
    }
  }
}

// Reset form biaya
document.getElementById('btn-reset-biaya')?.addEventListener('click', () => {
  document.getElementById('form-biaya').reset();
  document.getElementById('biaya-tahun').value = new Date().getFullYear();
});

// Delete biaya operasional
async function deleteOperationalCost(id) {
  if (!confirm('Yakin ingin menghapus biaya operasional ini?')) return;

  try {
    await fetchJSON(`/api/finance/operational-costs/${id}`, {
      method: 'DELETE'
    });

    alert('Biaya operasional berhasil dihapus');
    await loadOperationalCosts();
    await loadDashboardStats();

  } catch (err) {
    alert('Gagal menghapus biaya operasional: ' + err.message);
  }
}

// Form tambah biaya operasional
document.getElementById('form-add-operational-cost')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const formData = new FormData(e.target);

  try {
    const response = await fetch('/api/finance/operational-costs', {
      method: 'POST',
      body: formData  // Gunakan FormData langsung untuk upload file
    });

    if (!response.ok) {
      throw new Error(await response.text());
    }

    const result = await response.json();

    alert('Biaya operasional berhasil ditambahkan');
    e.target.reset();
    await loadOperationalCosts();
    await loadOperationalStats();
  } catch (err) {
    alert('Gagal menyimpan biaya operasional: ' + err.message);
  }
});

// Fungsi untuk memuat riwayat biaya
async function loadRiwayatBiaya(tahun = '', bulan = '') {
  if (!tbodyBiayaRiwayat) return;

  try {
    tbodyBiayaRiwayat.innerHTML = '<tr><td colspan="9" class="loading">Memuat riwayat biaya...</td></tr>';

    // Buat URL dengan filter
    let url = '/api/finance/operational-costs';
    const params = [];

    if (tahun || bulan) {
      const queryParams = [];
      if (tahun) queryParams.push(`tahun=${tahun}`);
      if (bulan) queryParams.push(`bulan=${bulan}`);
      url += '?' + queryParams.join('&');
    }

    console.log('Loading biaya dari:', url);

    // Ambil data dari API
    const biayaData = await fetchJSON(url);

    // Simpan data global
    operationalCosts = Array.isArray(biayaData) ? biayaData : [];

    console.log('Data biaya yang diterima dari server:', operationalCosts);

    tbodyBiayaRiwayat.innerHTML = '';

    if (!operationalCosts || operationalCosts.length === 0) {
      tbodyBiayaRiwayat.innerHTML = `
        <tr>
          <td colspan="9" class="empty-state">
            <i class="fas fa-file-invoice-dollar"></i><br>
            Belum ada data biaya operasional
          </td>
        </tr>
      `;

      if (totalBiayaRiwayat) totalBiayaRiwayat.textContent = formatCurrency(0);
      if (biayaBulanIni) biayaBulanIni.textContent = formatCurrency(0);
      if (badgeBiaya) badgeBiaya.textContent = '0';
      return;
    }

    // Hitung total
    let totalAll = 0;
    let currentMonthTotal = 0;

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    // Urutkan berdasarkan tanggal (terbaru pertama)
    const sortedBiaya = [...operationalCosts].sort((a, b) => {
      const dateA = new Date(a.created_at);
      const dateB = new Date(b.created_at);
      return dateB - dateA;
    });

    sortedBiaya.forEach(biaya => {
      // Parse data dari keterangan
      const keteranganText = biaya.keterangan || '';
      let listrik = 0, air = 0, perawatan = 0, lainnya = 0;

      // Coba parse detail dari keterangan
      if (keteranganText.includes('Listrik:')) {
        const listrikMatch = keteranganText.match(/Listrik:\s*Rp?\s*([\d.,]+)/);
        if (listrikMatch) {
          listrik = parseInt(listrikMatch[1].replace(/[.,]/g, '')) || 0;
        }
      }

      if (keteranganText.includes('Air:')) {
        const airMatch = keteranganText.match(/Air:\s*Rp?\s*([\d.,]+)/);
        if (airMatch) {
          air = parseInt(airMatch[1].replace(/[.,]/g, '')) || 0;
        }
      }

      if (keteranganText.includes('Perawatan:')) {
        const perawatanMatch = keteranganText.match(/Perawatan:\s*Rp?\s*([\d.,]+)/);
        if (perawatanMatch) {
          perawatan = parseInt(perawatanMatch[1].replace(/[.,]/g, '')) || 0;
        }
      }

      if (keteranganText.includes('Lainnya:')) {
        const lainnyaMatch = keteranganText.match(/Lainnya:\s*Rp?\s*([\d.,]+)/);
        if (lainnyaMatch) {
          lainnya = parseInt(lainnyaMatch[1].replace(/[.,]/g, '')) || 0;
        }
      }

      // Jika tidak ada parsing, gunakan nominal sebagai total
      const total = biaya.nominal || 0;

      totalAll += total;

      // Cek apakah biaya untuk bulan ini
      const createdDate = new Date(biaya.created_at);
      if (createdDate.getMonth() + 1 === currentMonth && createdDate.getFullYear() === currentYear) {
        currentMonthTotal += total;
      }

      const row = document.createElement('tr');
      row.innerHTML = `
        <td><strong>${formatDate(biaya.created_at)}</strong></td>
        <td>${formatCurrency(listrik)}</td>
        <td>${formatCurrency(air)}</td>
        <td>${formatCurrency(perawatan)}</td>
        <td>${formatCurrency(lainnya)}</td>
        <td><strong class="text-danger">${formatCurrency(total)}</strong></td>
        <td>${biaya.keterangan || '<em style="color: #666;">Tidak ada keterangan</em>'}</td>
        <td>${formatDateTime(biaya.created_at)}</td>
        <td>
          <button onclick="editBiaya(${biaya.id})" class="btn btn-sm btn-primary" style="margin-right: 5px;">
            <i class="fas fa-edit"></i>
          </button>
          <button onclick="deleteBiaya(${biaya.id})" class="btn btn-sm btn-danger">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      `;
      tbodyBiayaRiwayat.appendChild(row);
    });

    // Update total
    if (totalBiayaRiwayat) totalBiayaRiwayat.textContent = formatCurrency(totalAll);
    if (biayaBulanIni) biayaBulanIni.textContent = formatCurrency(currentMonthTotal);
    if (badgeBiaya) badgeBiaya.textContent = operationalCosts.length;

  } catch (error) {
    console.error('Error loading riwayat biaya:', error);
    tbodyBiayaRiwayat.innerHTML = `
      <tr>
        <td colspan="9" class="loading">Gagal memuat riwayat biaya: ${error.message}</td>
      </tr>
    `;
  }
}


// Fungsi untuk edit biaya
async function editBiaya(id) {
  try {
    // Cari biaya yang akan diedit
    const biaya = operationalCosts.find(c => c.id === id);
    if (!biaya) {
      alert('Data biaya tidak ditemukan');
      return;
    }

    // Parse keterangan untuk mengisi form
    const keteranganText = biaya.keterangan || '';
    let listrik = 0, air = 0, perawatan = 0, lainnya = 0;

    // Parse detail dari keterangan
    if (keteranganText.includes('Listrik:')) {
      const match = keteranganText.match(/Listrik:\s*Rp?\s*([\d.,]+)/);
      if (match) listrik = parseInt(match[1].replace(/[.,]/g, '')) || 0;
    }

    if (keteranganText.includes('Air:')) {
      const match = keteranganText.match(/Air:\s*Rp?\s*([\d.,]+)/);
      if (match) air = parseInt(match[1].replace(/[.,]/g, '')) || 0;
    }

    if (keteranganText.includes('Perawatan:')) {
      const match = keteranganText.match(/Perawatan:\s*Rp?\s*([\d.,]+)/);
      if (match) perawatan = parseInt(match[1].replace(/[.,]/g, '')) || 0;
    }

    if (keteranganText.includes('Lainnya:')) {
      const match = keteranganText.match(/Lainnya:\s*Rp?\s*([\d.,]+)/);
      if (match) lainnya = parseInt(match[1].replace(/[.,]/g, '')) || 0;
    }

    // Isi form dengan data yang ada
    if (biayaListrik) biayaListrik.value = listrik;
    if (biayaAir) biayaAir.value = air;
    if (biayaPerawatan) biayaPerawatan.value = perawatan;
    if (biayaLainnya) biayaLainnya.value = lainnya;
    if (keterangan) {
      // Hapus detail dari keterangan untuk mendapatkan teks asli
      const cleanKeterangan = keteranganText
        .replace(/Listrik:\s*Rp?\s*[\d.,]+,\s*/g, '')
        .replace(/Air:\s*Rp?\s*[\d.,]+,\s*/g, '')
        .replace(/Perawatan:\s*Rp?\s*[\d.,]+,\s*/g, '')
        .replace(/Lainnya:\s*Rp?\s*[\d.,]+\.?\s*/g, '')
        .trim();
      keterangan.value = cleanKeterangan;
    }

    // Simpan ID untuk edit
    const submitBtn = formBiaya.querySelector('button[type="submit"]');
    submitBtn.innerHTML = '<i class="fas fa-save"></i> Update Biaya';
    submitBtn.dataset.editId = id;

    // Ubah event listener
    const originalSubmitHandler = formBiaya.onsubmit;
    formBiaya.onsubmit = async (e) => {
      e.preventDefault();
      await updateBiaya(id);
      // Kembalikan ke normal
      submitBtn.innerHTML = '<i class="fas fa-save"></i> Simpan Biaya';
      delete submitBtn.dataset.editId;
      formBiaya.onsubmit = originalSubmitHandler;
    };

    // Scroll ke form biaya
    if (biayaContainer) {
      biayaContainer.scrollIntoView({ behavior: 'smooth' });
    }

  } catch (error) {
    console.error('Error editing biaya:', error);
    alert('Gagal memuat data untuk edit');
  }
}

// Fungsi untuk update biaya
async function updateBiaya(id) {
  try {
    const listrik = parseInt(biayaListrik.value) || 0;
    const air = parseInt(biayaAir.value) || 0;
    const perawatan = parseInt(biayaPerawatan.value) || 0;
    const lainnya = biayaLainnya.value ? parseInt(biayaLainnya.value) : 0;

    const total = listrik + air + perawatan + lainnya;

    if (total === 0) {
      alert('Minimal isi salah satu biaya');
      return;
    }

    const biayaData = {
      jenis_biaya: 'Biaya Operasional Bulanan',
      nominal: total,
      keterangan: `Listrik: ${formatCurrency(listrik)}, Air: ${formatCurrency(air)}, Perawatan: ${formatCurrency(perawatan)}, Lainnya: ${formatCurrency(lainnya)}. ${keterangan.value || ''}`
    };

    // Untuk update, kita perlu endpoint PUT (tidak ada di server.js saat ini)
    // Kita akan gunakan DELETE lalu POST sebagai workaround
    await deleteBiaya(id);

    // Tambah kembali dengan data baru
    await fetchJSON('/api/finance/operational-costs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(biayaData)
    });

    alert('Biaya operasional berhasil diupdate');
    resetBiayaForm();
    await loadRiwayatBiaya();
    await updateDashboardStats();

  } catch (error) {
    console.error('Error updating biaya:', error);
    alert('Gagal mengupdate biaya operasional: ' + error.message);
  }
}

// Fungsi untuk delete biaya
async function deleteBiaya(id) {
  if (!confirm('Yakin ingin menghapus data biaya ini?')) return;

  try {
    await fetchJSON(`/api/finance/operational-costs/${id}`, {
      method: 'DELETE'
    });

    alert('Biaya operasional berhasil dihapus');
    await loadRiwayatBiaya();
    await updateDashboardStats();

  } catch (error) {
    console.error('Error deleting biaya:', error);
    alert('Gagal menghapus biaya operasional: ' + error.message);
  }
}


// Fungsi untuk menghitung laba dengan biaya real
function calculateProfit(revenue, month = null, year = null) {
  // Cari biaya untuk bulan tertentu jika ada
  let costs = 0;
  let costBreakdown = {
    listrik: 0,
    air: 0,
    perawatan: 0,
    lainnya: 0,
    total: 0
  };

  if (month && year) {
    const monthlyCost = operationalCosts.find(cost =>
      cost.bulan === month && cost.tahun === year
    );

    if (monthlyCost) {
      costs = monthlyCost.total;
      costBreakdown = {
        listrik: monthlyCost.listrik,
        air: monthlyCost.air,
        perawatan: monthlyCost.perawatan,
        lainnya: monthlyCost.lainnya || 0,
        total: monthlyCost.total
      };
    }
  } else {
    // Gunakan biaya bulan ini sebagai default
    costs = currentMonthCost;
    // Cari detail biaya bulan ini
    const now = new Date();
    const thisMonthCost = operationalCosts.find(cost =>
      cost.bulan === now.getMonth() + 1 && cost.tahun === now.getFullYear()
    );

    if (thisMonthCost) {
      costBreakdown = {
        listrik: thisMonthCost.listrik,
        air: thisMonthCost.air,
        perawatan: thisMonthCost.perawatan,
        lainnya: thisMonthCost.lainnya || 0,
        total: thisMonthCost.total
      };
    }
  }

  const grossProfit = revenue - costs;
  const netProfit = grossProfit; // Untuk sederhana, laba bersih = laba kotor
  const margin = revenue > 0 ? Math.round((netProfit / revenue) * 100) : 0;

  return {
    revenue,
    costs,
    grossProfit,
    netProfit,
    margin,
    costBreakdown,
    isRealCost: costs > 0 // Flag apakah menggunakan biaya real
  };
}

// Update fungsi updateProfitInfo untuk menggunakan biaya real
function updateProfitInfo(transactions, previousMonthRevenue = 0) {
  const revenue = transactions.reduce((sum, t) => sum + Number(t.nominal || 0), 0);

  // Gunakan biaya bulan ini
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const profitData = calculateProfit(revenue, currentMonth, currentYear);

  // Update kartu laba
  if (totalLaba) {
    totalLaba.textContent = formatCurrency(profitData.netProfit);
    // Tambahkan indikator apakah menggunakan biaya real
    if (!profitData.isRealCost) {
      totalLaba.innerHTML += ' <small style="color: #666; font-size: 0.8rem;">(estimasi)</small>';
    }
  }

  if (detailLaba) {
    detailLaba.innerHTML = `
      <div><i class="fas fa-arrow-up"></i> Bulan ini: ${formatCurrency(profitData.netProfit)}</div>
      <div><i class="fas fa-percentage"></i> Margin: ${profitData.margin}%</div>
      ${!profitData.isRealCost ? '<div><i class="fas fa-info-circle" style="color: #f39c12;"></i> Biaya menggunakan estimasi</div>' : ''}
    `;
  }

  // Update kartu biaya
  if (totalBiaya) {
    totalBiaya.textContent = formatCurrency(profitData.costs);
  }

  if (detailBiaya) {
    const breakdown = profitData.costBreakdown;
    detailBiaya.innerHTML = `
      <div><i class="fas fa-bolt"></i> Listrik: ${formatCurrency(breakdown.listrik)}</div>
      <div><i class="fas fa-tint"></i> Air: ${formatCurrency(breakdown.air)}</div>
      <div><i class="fas fa-tools"></i> Perawatan: ${formatCurrency(breakdown.perawatan)}</div>
      ${breakdown.lainnya > 0 ? `<div><i class="fas fa-receipt"></i> Lainnya: ${formatCurrency(breakdown.lainnya)}</div>` : ''}
    `;
  }

  // Update statistik cepat
  if (profitMargin) {
    profitMargin.textContent = `${profitData.margin}%`;
  }

  if (growthRate) {
    const growth = calculateGrowth(revenue, previousMonthRevenue);
    growthRate.textContent = `${growth}%`;
    growthRate.style.color = growth >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
  }

  // Update summary di section transaksi
  if (netProfitSummary) {
    netProfitSummary.textContent = formatCurrency(profitData.netProfit);
  }

  if (profitMarginSummary) {
    profitMarginSummary.textContent = `${profitData.margin}%`;
    profitMarginSummary.style.color = profitData.margin >= 20 ? 'var(--success-color)' :
      profitData.margin >= 10 ? 'var(--warning-color)' : 'var(--danger-color)';
  }

  return profitData;
}

// Update fungsi loadSectionData untuk include biaya
async function loadSectionData(sectionId) {
  try {
    switch (sectionId) {
      case 'dashboard':
        await updateDashboardStats();
        await loadRecentTransactions();
        break;
      case 'transaksi':
        await loadTransaksi(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'denda':
        await loadPenalties(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'takeover':
        await loadTakeover(currentFilter.tahun, currentFilter.bulan);
        break;
      case 'rekap':
        await loadRekapTahunan();
        await loadProfitAnalysis();
        break;
      case 'biaya-riwayat':
        await loadRiwayatBiaya();
        break;
    }
  } catch (error) {
    console.error(`Error loading section ${sectionId}:`, error);
  }
}

// ================= BIAYA OPERASIONAL =================
async function loadOperationalCosts() {
  try {
    console.log('Loading operational costs...');

    const tbody = document.getElementById('tbody-operational-costs');
    if (!tbody) {
      console.log('Tabel biaya operasional tidak ditemukan di DOM');
      return;
    }

    tbody.innerHTML = '<tr><td colspan="5">Memuat data biaya...</td></tr>';

    const data = await fetchJSON('/api/finance/operational-costs');

    tbody.innerHTML = '';

    if (!data || !data.length) {
      tbody.innerHTML = '<tr><td colspan="5">Belum ada data biaya operasional</td></tr>';
      return;
    }

    console.log('Loaded operational costs:', data.length);

    data.forEach(cost => {
      tbody.innerHTML += `
        <tr>
          <td>${new Date(cost.created_at).toLocaleDateString('id-ID')}</td>
          <td>${cost.jenis_biaya || 'Biaya Operasional'}</td>
          <td>Rp ${Number(cost.nominal || 0).toLocaleString('id-ID')}</td>
          <td>${cost.keterangan || '-'}</td>
          <td>-</td>
        </tr>
      `;
    });

  } catch (err) {
    console.error('Gagal memuat biaya operasional:', err);
    const tbody = document.getElementById('tbody-operational-costs');
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="5">Gagal memuat biaya operasional</td></tr>';
    }
  }
}

// Form tambah biaya operasional
document.getElementById('form-add-operational-cost')?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const formData = new FormData(e.target);
  const payload = {
    jenis_biaya: formData.get('jenis_biaya'),
    nominal: formData.get('nominal'),
    keterangan: formData.get('keterangan')
  };

  try {
    await fetchJSON('/api/finance/operational-costs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    alert('Biaya operasional berhasil ditambahkan');
    e.target.reset();
    await loadOperationalCosts();
  } catch (err) {
    alert('Gagal menyimpan biaya operasional: ' + err.message);
  }
});

document.addEventListener('DOMContentLoaded', function () {
  // Event listener untuk form add biaya (jika ada)
  const formAddBiaya = document.getElementById('form-add-operational-cost');
  if (formAddBiaya) {
    formAddBiaya.addEventListener('submit', async function (e) {
      e.preventDefault();

      const formData = new FormData(this);
      const payload = {
        jenis_biaya: formData.get('jenis_biaya'),
        nominal: formData.get('nominal'),
        keterangan: formData.get('keterangan')
      };

      try {
        await fetchJSON('/api/finance/operational-costs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        alert('Biaya operasional berhasil ditambahkan');
        this.reset();
        await loadOperationalCosts();
      } catch (err) {
        alert('Gagal menyimpan biaya operasional: ' + err.message);
      }
    });
  }
});

// Fungsi untuk update informasi laba di dashboard dengan biaya real dari database
async function updateProfitInfo(transactions, previousMonthRevenue = 0) {
  try {
    const revenue = transactions.reduce((sum, t) => sum + Number(t.nominal || 0), 0);

    // Ambil data biaya operasional dari database
    let operationalCostsData = [];
    try {
      operationalCostsData = await fetchJSON('/api/finance/operational-costs');
      console.log('Data biaya dari database:', operationalCostsData);
    } catch (error) {
      console.error('Error loading operational costs:', error);
    }

    // Hitung total biaya bulan ini
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    let currentMonthCost = 0;
    let costBreakdown = {
      listrik: 0,
      air: 0,
      perawatan: 0,
      lainnya: 0,
      total: 0
    };

    // Hitung biaya bulan ini
    operationalCostsData.forEach(cost => {
      if (cost.created_at) {
        const costDate = new Date(cost.created_at);
        const costMonth = costDate.getMonth() + 1;
        const costYear = costDate.getFullYear();

        if (costMonth === currentMonth && costYear === currentYear) {
          const nominal = Number(cost.nominal) || 0;
          currentMonthCost += nominal;

          // Coba parse detail dari keterangan
          const keterangan = cost.keterangan || '';

          if (keterangan.includes('Listrik:')) {
            const match = keterangan.match(/Listrik:\s*Rp?\s*([\d.,]+)/);
            if (match) {
              costBreakdown.listrik += parseInt(match[1].replace(/[.,]/g, '')) || 0;
            }
          }

          if (keterangan.includes('Air:')) {
            const match = keterangan.match(/Air:\s*Rp?\s*([\d.,]+)/);
            if (match) {
              costBreakdown.air += parseInt(match[1].replace(/[.,]/g, '')) || 0;
            }
          }

          if (keterangan.includes('Perawatan:')) {
            const match = keterangan.match(/Perawatan:\s*Rp?\s*([\d.,]+)/);
            if (match) {
              costBreakdown.perawatan += parseInt(match[1].replace(/[.,]/g, '')) || 0;
            }
          }

          if (keterangan.includes('Lainnya:')) {
            const match = keterangan.match(/Lainnya:\s*Rp?\s*([\d.,]+)/);
            if (match) {
              costBreakdown.lainnya += parseInt(match[1].replace(/[.,]/g, '')) || 0;
            }
          }
        }
      }
    });

    // Jika tidak ada detail, bagi rata berdasarkan jenis biaya
    if (costBreakdown.listrik === 0 && costBreakdown.air === 0 &&
      costBreakdown.perawatan === 0 && costBreakdown.lainnya === 0 &&
      currentMonthCost > 0) {
      // Asumsi: 40% listrik, 30% air, 20% perawatan, 10% lainnya
      costBreakdown = {
        listrik: Math.round(currentMonthCost * 0.4),
        air: Math.round(currentMonthCost * 0.3),
        perawatan: Math.round(currentMonthCost * 0.2),
        lainnya: Math.round(currentMonthCost * 0.1),
        total: currentMonthCost
      };
    } else {
      costBreakdown.total = currentMonthCost;
    }

    const grossProfit = revenue - currentMonthCost;
    const netProfit = grossProfit;
    const margin = revenue > 0 ? Math.round((netProfit / revenue) * 100) : 0;

    // Update kartu laba
    if (totalLaba) {
      totalLaba.textContent = formatCurrency(netProfit);
      // Tambahkan indikator apakah menggunakan biaya real
      if (currentMonthCost === 0) {
        totalLaba.innerHTML += ' <small style="color: #666; font-size: 0.8rem;">(estimasi)</small>';
      }
    }

    if (detailLaba) {
      detailLaba.innerHTML = `
        <div><i class="fas fa-arrow-up"></i> Bulan ini: ${formatCurrency(netProfit)}</div>
        <div><i class="fas fa-percentage"></i> Margin: ${margin}%</div>
        ${currentMonthCost === 0 ? '<div><i class="fas fa-info-circle" style="color: #f39c12;"></i> Biaya menggunakan estimasi</div>' : ''}
      `;
    }

    // Update kartu biaya - INI YANG DIPERBAIKI
    if (totalBiaya) {
      totalBiaya.textContent = formatCurrency(currentMonthCost);
    }

    if (detailBiaya) {
      detailBiaya.innerHTML = `
        <div><i class="fas fa-bolt"></i> Listrik: ${formatCurrency(costBreakdown.listrik)}</div>
        <div><i class="fas fa-tint"></i> Air: ${formatCurrency(costBreakdown.air)}</div>
        <div><i class="fas fa-tools"></i> Perawatan: ${formatCurrency(costBreakdown.perawatan)}</div>
        ${costBreakdown.lainnya > 0 ? `<div><i class="fas fa-receipt"></i> Lainnya: ${formatCurrency(costBreakdown.lainnya)}</div>` : ''}
      `;
    }

    // Update statistik cepat
    if (profitMargin) {
      profitMargin.textContent = `${margin}%`;
    }

    if (growthRate) {
      const growth = calculateGrowth(revenue, previousMonthRevenue);
      growthRate.textContent = `${growth}%`;
      growthRate.style.color = growth >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
    }

    // Update summary di section transaksi
    if (netProfitSummary) {
      netProfitSummary.textContent = formatCurrency(netProfit);
    }

    if (profitMarginSummary) {
      profitMarginSummary.textContent = `${margin}%`;
      profitMarginSummary.style.color = margin >= 20 ? 'var(--success-color)' :
        margin >= 10 ? 'var(--warning-color)' : 'var(--danger-color)';
    }

    return {
      revenue,
      costs: currentMonthCost,
      grossProfit,
      netProfit,
      margin,
      costBreakdown,
      isRealCost: currentMonthCost > 0
    };

  } catch (error) {
    console.error('Error in updateProfitInfo:', error);

    // Fallback jika error
    if (totalBiaya) totalBiaya.textContent = 'Rp 0';
    if (detailBiaya) detailBiaya.innerHTML = `
      <div><i class="fas fa-bolt"></i> Listrik: Rp 0</div>
      <div><i class="fas fa-tint"></i> Air: Rp 0</div>
      <div><i class="fas fa-tools"></i> Perawatan: Rp 0</div>
    `;

    return null;
  }
}

// ======================
// INITIALIZATION
// ======================

async function init() {
  console.log('Initializing finance dashboard...');

  // Check authentication
  const ok = await checkAuth();
  if (!ok) return;

  console.log('Authentication passed');

  // Setup navigation
  setupNavigation();

  // Setup filter
  setupFilter();

  // Setup form biaya
  setupBiayaForm();

  // Set tahun default di filter
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  console.log('Setting defaults:', { currentYear, currentMonth });

  if (filterTahun) {
    filterTahun.value = currentYear;
    currentFilter.tahun = currentYear.toString();
  }

  if (filterBiayaTahun) {
    filterBiayaTahun.value = currentYear;
  }

  if (biayaTahun) {
    biayaTahun.value = currentYear;
  }

  if (biayaBulan) {
    biayaBulan.value = currentMonth;
  }

  // Load initial data
  try {
    console.log('Loading stats...');
    await loadStats();
  } catch (error) {
    console.error('Failed to load stats:', error);
  }

  try {
    console.log('Loading dashboard stats...');
    await updateDashboardStats();
  } catch (error) {
    console.error('Failed to load dashboard stats:', error);
  }

  try {
    console.log('Loading transactions...');
    await loadTransaksi(currentFilter.tahun, currentFilter.bulan);
  } catch (error) {
    console.error('Failed to load transactions:', error);
  }

  try {
    console.log('Loading penalties...');
    await loadPenalties(currentFilter.tahun, currentFilter.bulan);
  } catch (error) {
    console.error('Failed to load penalties:', error);
  }

  try {
    console.log('Loading takeovers...');
    await loadTakeover(currentFilter.tahun, currentFilter.bulan);
  } catch (error) {
    console.error('Failed to load takeovers:', error);
  }

  try {
    console.log('Loading operational costs...');
    await loadOperationalCosts();
  } catch (error) {
    console.error('Failed to load operational costs:', error);
  }

  try {
    console.log('Loading riwayat biaya...');
    await loadRiwayatBiaya();
  } catch (error) {
    console.error('Failed to load riwayat biaya:', error);
  }
  await updateBiayaCard();

  // Set default active section
  console.log('Setting default section...');
  showSection('dashboard');

  console.log('Finance dashboard initialized successfully');
}

// Tambahkan fungsi global
window.editBiaya = editBiaya;
window.deleteBiaya = deleteBiaya;

// Start the application
document.addEventListener('DOMContentLoaded', init);

// Make functions available globally
window.showSection = showSection;
window.deleteOperationalCost = deleteOperationalCost;