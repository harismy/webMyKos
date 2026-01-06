// tenant.js - Dashboard Penghuni dengan Sidebar Navigation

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
const statKamar = document.getElementById('stat-kamar');
const statPembayaran = document.getElementById('stat-pembayaran');
const statKomplain = document.getElementById('stat-komplain');
const statPerbaikan = document.getElementById('stat-perbaikan');
const recentBookings = document.getElementById('recent-bookings');

// Quick Actions
const quickPerpanjang = document.getElementById('quick-perpanjang');
const quickKomplain = document.getElementById('quick-komplain');
const quickBayar = document.getElementById('quick-bayar');
const quickTakeover = document.getElementById('quick-takeover');

// Section-specific elements
const tbodyTenantBookings = document.getElementById('tbody-tenant-bookings');
const tbodyTenantComplaints = document.getElementById('tbody-tenant-complaints');
const tbodyPaymentRevisions = document.getElementById('tbody-payment-revisions');
const tbodyTakeoverRevisions = document.getElementById('tbody-takeover-revisions');
const tbodyPenalties = document.getElementById('tbody-penalties');
const tbodyPayments = document.getElementById('tbody-payments');
const formComplaint = document.getElementById('form-complaint');
const selectBooking = document.getElementById('select-booking');

let currentUser = null;
let allBookings = [];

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

// Status badge function
function getStatusBadge(status) {
  const statusMap = {
    'menunggu_pembayaran': 'status-waiting',
    'disetujui': 'status-approved',
    'lunas': 'status-paid',
    'dibatalkan': 'status-pending',
    'menunggu_acc': 'status-waiting',
    'belum_bayar': 'status-waiting',
    'selesai': 'status-approved',
    'diproses': 'status-waiting',
    'ditolak': 'status-pending'
  };
  
  const badgeClass = statusMap[status] || 'status-pending';
  const statusText = status.replace('_', ' ').toUpperCase();
  
  return `<span class="status-badge ${badgeClass}">${statusText}</span>`;
}

// Format currency
function formatCurrency(amount) {
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

// ======================
// NAVIGATION FUNCTIONS
// ======================

function setupNavigation() {
  // Menu toggle for mobile
  menuToggle.addEventListener('click', () => {
    sidebar.classList.toggle('active');
    overlay.classList.toggle('active');
  });
  
  // Close sidebar when clicking overlay
  overlay.addEventListener('click', () => {
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
  });
  
  // Menu item clicks
  menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = item.getAttribute('data-section');
      showSection(sectionId);
    });
  });
  
  // Quick Actions
  if (quickPerpanjang) {
    quickPerpanjang.addEventListener('click', () => {
      showSection('kamar');
      setTimeout(() => {
        const extendBtn = document.querySelector('.btn-extend');
        if (extendBtn) extendBtn.click();
      }, 300);
    });
  }
  
  if (quickKomplain) {
    quickKomplain.addEventListener('click', () => {
      showSection('komplain');
    });
  }
  
  if (quickBayar) {
    quickBayar.addEventListener('click', () => {
      const unpaidBooking = allBookings.find(b => b.status === 'menunggu_pembayaran');
      if (unpaidBooking) {
        handleBayarBooking(unpaidBooking.id);
      } else {
        alert('Tidak ada tagihan yang perlu dibayar');
      }
    });
  }
  
  if (quickTakeover) {
    quickTakeover.addEventListener('click', () => {
      const approvedBooking = allBookings.find(b => b.status === 'disetujui');
      if (approvedBooking) {
        window.location = `takeover.html?bookingId=${encodeURIComponent(approvedBooking.id)}`;
      } else {
        alert('Tidak ada kamar yang bisa di-take over');
      }
    });
  }
}

async function showSection(sectionId) {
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
  if (activeItem) {
    pageTitle.textContent = activeItem.querySelector('span').textContent;
  }

  // Close sidebar on mobile
  if (window.innerWidth < 992) {
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
  }

  // ⬇⬇⬇ INI FIX UTAMANYA
  await loadSectionData(sectionId);
}


async function loadSectionData(sectionId) {
  try {
    switch(sectionId) {
      case 'dashboard':
        await updateDashboardStats();
        break;
      case 'kamar':
        await loadTenantBookings();
        break;
      case 'komplain':
        await loadTenantComplaints();
        await fillBookingDropdown(allBookings);
        break;
      case 'pembayaran':
        await loadPaymentHistory();
        break;
      case 'perbaikan':
        await loadPaymentRevisions();
        await loadTakeoverRevisions();
        break;
      case 'denda':
        await loadPenalties();
        break;
      default:
        // 'info-pembayaran' doesn't need additional loading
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
    // Calculate stats from bookings
    const activeRooms = allBookings.filter(b => b.status === 'disetujui').length;
    
    // PERBAIKAN: Hitung total dari SEMUA booking yang SUDAH BAYAR (bukan hanya 'lunas')
    const totalPaid = allBookings
      .filter(b => b.status === 'disetujui' || b.status === 'lunas') // TAMBAH kondisi ini
      .reduce((sum, b) => sum + Number(b.total_nominal || 0), 0);
    
    // Load complaints for stats
    let activeComplaints = 0;
    try {
      const complaints = await fetchJSON('/api/tenant/complaints');
      activeComplaints = complaints.filter(c => c.status !== 'selesai' && c.status !== 'diproses').length;
    } catch (error) {
      console.error('Error loading complaints for stats:', error);
    }
    
    // Load revisions for stats
    let totalRevisions = 0;
    try {
      const paymentRevisions = await fetchJSON('/api/tenant/payments/revision');
      const takeoverRevisions = await fetchJSON('/api/tenant/takeovers/revision');
      totalRevisions = paymentRevisions.length + takeoverRevisions.length;
    } catch (error) {
      console.error('Error loading revisions for stats:', error);
    }
    
    // Update stats display
    statKamar.textContent = activeRooms;
    statPembayaran.textContent = formatCurrency(totalPaid);
    statKomplain.textContent = activeComplaints;
    statPerbaikan.textContent = totalRevisions;
    
    // Update recent bookings
    updateRecentBookings(allBookings);
    
  } catch (error) {
    console.error('Error updating dashboard stats:', error);
  }
}

function updateRecentBookings(bookings) {
  recentBookings.innerHTML = '';
  
  if (!bookings || bookings.length === 0) {
    recentBookings.innerHTML = `
      <tr>
        <td colspan="4" class="empty-state">
          <i class="fas fa-bed"></i><br>
          Belum ada booking kamar
        </td>
      </tr>
    `;
    return;
  }
  
  // Sort by most recent (use approved_at or fallback to id)
  const recent = [...bookings]
    .sort((a, b) => {
      const dateA = a.approved_at || a.created_at || `2023-01-0${a.id}`;
      const dateB = b.approved_at || b.created_at || `2023-01-0${b.id}`;
      return new Date(dateB) - new Date(dateA);
    })
    .slice(0, 5);
  
  recent.forEach(b => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td><strong>${b.room_nama}</strong></td>
      <td>${getStatusBadge(b.status)}</td>
      <td>${b.end_date || '-'}</td>
      <td>
        <div class="action-buttons">
          ${b.status === 'menunggu_pembayaran' ? 
            `<button onclick="handleBayarBooking(${b.id})" class="btn btn-success btn-sm">
              <i class="fas fa-credit-card"></i> Bayar
            </button>` : ''}
          ${b.status === 'disetujui' ? 
            `<button onclick="showSection('komplain')" class="btn btn-primary btn-sm">
              <i class="fas fa-comment"></i> Komplain
            </button>` : ''}
        </div>
      </td>
    `;
    recentBookings.appendChild(row);
  });
}

// ======================
// SECTION: KAMAR SAYA
// ======================

async function loadTenantBookings() {
  if (!tbodyTenantBookings) return;
  
  try {
    tbodyTenantBookings.innerHTML = '<tr><td colspan="8" class="loading">Memuat data kamar...</td></tr>';
    
    allBookings = await fetchJSON('/api/tenant/bookings');
    tbodyTenantBookings.innerHTML = '';
    
    if (!allBookings || allBookings.length === 0) {
      tbodyTenantBookings.innerHTML = `
        <tr>
          <td colspan="8" class="empty-state">
            <i class="fas fa-bed"></i><br>
            Belum ada booking kamar
          </td>
        </tr>
      `;
      return;
    }
    
    allBookings.forEach((b) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${b.id}</td>
        <td><strong>${b.room_nama}</strong></td>
        <td>${b.total_bulan || 1}</td>
        <td>${formatCurrency(b.total_nominal || 0)}</td>
        <td>${getStatusBadge(b.status)}</td>
        <td>${b.approved_at || '-'}</td>
        <td>${b.end_date || '-'}</td>
        <td>
          <div class="action-buttons">
            ${b.status === 'menunggu_pembayaran'
              ? `
                <button data-id="${b.id}" class="btn-bayar btn btn-success btn-sm">
                  <i class="fas fa-credit-card"></i> Bayar
                </button>
                <button data-id="${b.id}" class="btn-cancel btn btn-danger btn-sm">
                  <i class="fas fa-times"></i> Batal
                </button>
              `
              : ''
            }
            ${b.status === 'disetujui'
              ? `
                <button data-id="${b.id}" class="btn-takeover btn btn-warning btn-sm">
                  <i class="fas fa-exchange-alt"></i> Take Over
                </button>
                <button data-id="${b.id}" class="btn-extend btn btn-primary btn-sm">
                  <i class="fas fa-calendar-plus"></i> Perpanjang
                </button>
              `
              : ''
            }
          </div>
        </td>
      `;
      tbodyTenantBookings.appendChild(tr);
    });
    
    // Attach event listeners
    attachBookingEventListeners();
    
  } catch (error) {
    console.error('Error loading tenant bookings:', error);
    tbodyTenantBookings.innerHTML = `
      <tr>
        <td colspan="8" class="loading">Gagal memuat data kamar</td>
      </tr>
    `;
  }
}

function attachBookingEventListeners() {
  // Bayar button
  document.querySelectorAll('.btn-bayar').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleBayarBooking(btn.getAttribute('data-id'));
    });
  });
  
  // Take Over button
  document.querySelectorAll('.btn-takeover').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      window.location = `takeover.html?bookingId=${encodeURIComponent(id)}`;
    });
  });
  
  // Perpanjang button
  document.querySelectorAll('.btn-extend').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const bookingId = btn.getAttribute('data-id');
      const booking = allBookings.find(b => b.id == bookingId);
      
      if (!booking) {
        alert('Data booking tidak ditemukan');
        return;
      }
      
      const bulan = prompt(`Perpanjang kamar ${booking.room_nama} berapa bulan?`);
      if (!bulan || Number(bulan) <= 0) {
        alert('Jumlah bulan tidak valid');
        return;
      }
      
      window.location = `bayar.html?bookingId=${encodeURIComponent(bookingId)}&extend=${encodeURIComponent(bulan)}`;
    });
  });
  
  // Cancel button
  document.querySelectorAll('.btn-cancel').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      const booking = allBookings.find(b => b.id == id);
      
      if (!booking) {
        alert('Data booking tidak ditemukan');
        return;
      }
      
      if (!confirm(`Yakin ingin membatalkan booking kamar ${booking.room_nama}?`)) return;
      
      try {
        const res = await fetchJSON(`/api/tenant/bookings/${id}/cancel`, { 
          method: 'POST' 
        });
        
        alert(res.message || 'Booking berhasil dibatalkan');
        await loadTenantBookings();
        await updateDashboardStats();
      } catch (error) {
        alert('Gagal membatalkan booking');
      }
    });
  });
}

function handleBayarBooking(bookingId) {
  window.location = `bayar.html?bookingId=${encodeURIComponent(bookingId)}`;
}

// ======================
// SECTION: KOMPLAIN
// ======================

async function loadTenantComplaints() {
  if (!tbodyTenantComplaints) return;
  
  try {
    const complaints = await fetchJSON('/api/tenant/complaints');
    tbodyTenantComplaints.innerHTML = '';
    
    if (!complaints || complaints.length === 0) {
      tbodyTenantComplaints.innerHTML = `
        <tr>
          <td colspan="4" class="empty-state">
            <i class="fas fa-inbox"></i><br>
            Belum ada riwayat komplain
          </td>
        </tr>
      `;
      return;
    }
    
    complaints.forEach(c => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${c.judul}</strong></td>
        <td>${c.pesan}</td>
        <td>${getStatusBadge(c.status)}</td>
        <td>${c.admin_reply || '<em style="color: #666;">Belum ada balasan</em>'}</td>
      `;
      tbodyTenantComplaints.appendChild(tr);
    });
    
  } catch (error) {
    console.error('Error loading complaints:', error);
    tbodyTenantComplaints.innerHTML = `
      <tr>
        <td colspan="4" class="loading">Gagal memuat riwayat komplain</td>
      </tr>
    `;
  }
}

function fillBookingDropdown(bookings) {
  if (!selectBooking) return;
  
  selectBooking.innerHTML = '<option value="">-- Pilih Kamar --</option>';
  
  const approvedBookings = bookings.filter(b => b.status === 'disetujui');
  
  if (approvedBookings.length === 0) {
    const opt = document.createElement('option');
    opt.value = "";
    opt.textContent = "Tidak ada kamar aktif";
    opt.disabled = true;
    selectBooking.appendChild(opt);
    return;
  }
  
  approvedBookings.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = `${b.room_nama} (ID: ${b.id})`;
    selectBooking.appendChild(opt);
  });
}

// Complaint form handling
if (formComplaint) {
  formComplaint.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = new FormData(formComplaint);
    const bookingId = formData.get('booking_id');
    
    const payload = {
      judul: formData.get('judul'),
      pesan: formData.get('pesan'),
      booking_id: bookingId ? Number(bookingId) : null
    };
    
    // Validation
    if (!payload.judul.trim() || !payload.pesan.trim()) {
      alert('Judul dan pesan komplain harus diisi');
      return;
    }
    
    try {
      const res = await fetchJSON('/api/tenant/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      alert(res.message || 'Komplain berhasil dikirim');
      formComplaint.reset();
      await loadTenantComplaints();
      await updateDashboardStats();
    } catch (error) {
      console.error('Error submitting complaint:', error);
      alert('Gagal mengirim komplain. Silakan coba lagi.');
    }
  });
}

// ======================
// SECTION: PEMBAYARAN
// ======================

async function loadPaymentHistory() {
  if (!tbodyPayments) return;

  try {
    const data = await fetchJSON('/api/tenant/payments/history');
    tbodyPayments.innerHTML = '';

    if (data.length === 0) {
      tbodyPayments.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <i class="fas fa-receipt"></i><br>
            Belum ada histori pembayaran
          </td>
        </tr>
      `;
      return;
    }

    data.forEach(item => {
      const badgeJenis =
        item.jenis === 'denda'
          ? '<span class="badge badge-danger">DENDA</span>'
          : '<span class="badge badge-primary">SEWA</span>';

      tbodyPayments.innerHTML += `
        <tr>
          <td>${item.id}</td>
          <td>${item.kamar}</td>
          <td>${badgeJenis}</td>
          <td>${formatCurrency(item.jumlah)}</td>
          <td>${getStatusBadge(item.status)}</td>
          <td>${item.tanggal}</td>
        </tr>
      `;
    });

  } catch (err) {
    console.error(err);
    tbodyPayments.innerHTML = `
      <tr>
        <td colspan="7" class="loading">
          Gagal memuat histori pembayaran
        </td>
      </tr>
    `;
  }
}

// ======================
// SECTION: PERBAIKAN DOKUMEN
// ======================

async function loadPaymentRevisions() {
  if (!tbodyPaymentRevisions) return;
  
  try {
    const data = await fetchJSON('/api/tenant/payments/revision');
    tbodyPaymentRevisions.innerHTML = '';
    
    if (!data || data.length === 0) {
      tbodyPaymentRevisions.innerHTML = `
        <tr>
          <td colspan="3" class="empty-state">
            <i class="fas fa-check-circle"></i><br>
            Tidak ada dokumen pembayaran perlu perbaikan
          </td>
        </tr>
      `;
      return;
    }
    
    data.forEach(p => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>
          <div class="admin-note">
            <strong>Catatan Admin:</strong><br>
            ${p.admin_note || 'Perbaiki dokumen yang diupload'}
          </div>
          ${p.booking_info ? `<div style="margin-top: 8px; font-size: 0.9em; color: #666;">Kamar: ${p.booking_info}</div>` : ''}
        </td>
        <td>
          <div class="file-input-container">
            <label class="file-input-label">
              Upload ulang KTP
            </label>
            <input type="file" id="ktp-${p.id}" accept="image/*,.pdf" class="file-input">
          </div>
          <div class="file-input-container">
            <label class="file-input-label">
              Upload ulang Bukti Transfer
            </label>
            <input type="file" id="bukti-${p.id}" accept="image/*,.pdf" class="file-input">
          </div>
        </td>
        <td>
          <button onclick="sendPaymentRevision(${p.id})" class="btn btn-primary">
            <i class="fas fa-upload"></i> Kirim Ulang
          </button>
        </td>
      `;
      tbodyPaymentRevisions.appendChild(tr);
    });
    
  } catch (error) {
    console.error('Error loading payment revisions:', error);
    tbodyPaymentRevisions.innerHTML = `
      <tr>
        <td colspan="3" class="loading">Gagal memuat data perbaikan pembayaran</td>
      </tr>
    `;
  }
}

async function sendPaymentRevision(paymentId) {
  const ktpInput = document.getElementById(`ktp-${paymentId}`);
  const buktiInput = document.getElementById(`bukti-${paymentId}`);

  const ktp = ktpInput?.files[0];
  const bukti = buktiInput?.files[0];

  if (!ktp && !bukti) {
    alert('Silakan upload minimal 1 file untuk perbaikan');
    return;
  }

  const fd = new FormData();
  if (ktp) fd.append('ktp', ktp);
  if (bukti) fd.append('bukti', bukti);

  try {
    await fetch(`/api/tenant/payments/${paymentId}/reupload`, {
      method: 'POST',
      body: fd
    });

    alert('Perbaikan dokumen berhasil dikirim');
    await loadPaymentRevisions();
    await updateDashboardStats();
  } catch (error) {
    console.error('Error sending payment revision:', error);
    alert('Gagal mengirim perbaikan dokumen');
  }
}

async function loadTakeoverRevisions() {
  if (!tbodyTakeoverRevisions) return;
  
  try {
    const data = await fetchJSON('/api/tenant/takeovers/revision');
    tbodyTakeoverRevisions.innerHTML = '';
    
    if (!data || data.length === 0) {
      tbodyTakeoverRevisions.innerHTML = `
        <tr>
          <td colspan="3" class="empty-state">
            <i class="fas fa-check-circle"></i><br>
            Tidak ada dokumen take over perlu perbaikan
          </td>
        </tr>
      `;
      return;
    }
    
    data.forEach(t => {
      tbodyTakeoverRevisions.innerHTML += `
        <tr>
          <td>
            <div class="admin-note">
              <strong>Catatan Admin:</strong><br>
              ${t.admin_note || 'Perbaiki dokumen KTP penghuni baru'}
            </div>
            ${t.booking_info ? `<div style="margin-top: 8px; font-size: 0.9em; color: #666;">Kamar: ${t.booking_info}</div>` : ''}
          </td>
          <td>
            <div class="file-input-container">
              <label class="file-input-label">
                Upload ulang KTP Penghuni Baru
              </label>
              <input type="file" id="takeover-ktp-${t.id}" accept="image/*,.pdf" class="file-input">
            </div>
          </td>
          <td>
            <button onclick="sendTakeoverRevision(${t.id})" class="btn btn-primary">
              <i class="fas fa-upload"></i> Kirim Ulang
            </button>
          </td>
        </tr>
      `;
    });
    
  } catch (error) {
    console.error('Error loading takeover revisions:', error);
    tbodyTakeoverRevisions.innerHTML = `
      <tr>
        <td colspan="3" class="loading">Gagal memuat data perbaikan take over</td>
      </tr>
    `;
  }
}

async function sendTakeoverRevision(takeoverId) {
  const fileInput = document.getElementById(`takeover-ktp-${takeoverId}`);
  const file = fileInput?.files[0];

  if (!file) {
    alert('Silakan upload ulang KTP penghuni baru');
    return;
  }

  const fd = new FormData();
  fd.append('ktp_baru', file);

  try {
    await fetch(`/api/tenant/takeovers/${takeoverId}/reupload`, {
      method: 'POST',
      body: fd
    });

    alert('Perbaikan take over berhasil dikirim');
    await loadTakeoverRevisions();
    await updateDashboardStats();
  } catch (error) {
    console.error('Error sending takeover revision:', error);
    alert('Gagal mengirim perbaikan take over');
  }
}

// ======================
// SECTION: DENDA
// ======================

async function loadPenalties() {
  if (!tbodyPenalties) return;
  
  try {
    const data = await fetchJSON('/api/tenant/penalties');
    tbodyPenalties.innerHTML = '';
    
    if (!data || data.length === 0) {
      tbodyPenalties.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <i class="fas fa-check-circle"></i><br>
            Tidak ada denda kerusakan
          </td>
        </tr>
      `;
      return;
    }
    
    data.forEach(p => {
      let statusBadge = getStatusBadge(p.penalty_status || 'belum_bayar');
      let aksi = '-';
      if (p.penalty_status === 'belum_bayar' && (p.denda || 0) > 0) {
        aksi = `
          <div class="action-buttons">
            <button onclick="bayarDenda(${p.booking_id})" class="btn btn-success">
              <i class="fas fa-money-bill-wave"></i> Bayar
            </button>
          </div>
        `;
      }
      
      tbodyPenalties.innerHTML += `
        <tr>
          <td><strong>${p.nama_kamar}</strong></td>
          <td>${p.deskripsi_kerusakan || '-'}</td>
          <td>${formatCurrency(p.denda || 0)}</td>
          <td>${formatCurrency(p.total_tagihan || 0)}</td>
          <td>${statusBadge}</td>
          <td>${aksi}</td>
        </tr>
      `;
    });
    
  } catch (error) {
    console.error('Error loading penalties:', error);
    tbodyPenalties.innerHTML = `
      <tr>
        <td colspan="7" class="loading">Gagal memuat data denda</td>
      </tr>
    `;
  }
}

function bayarDenda(bookingId) {
  window.location = `bayar-denda.html?bookingId=${bookingId}`;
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

  if (currentUser.role !== 'penghuni') {
    alert('Halaman ini hanya untuk penghuni.');
    window.location = 'index.html';
    return false;
  }

  // Update user info in sidebar
  userInfoSidebar.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
      <i class="fas fa-user-circle" style="font-size: 2rem;"></i>
      <div>
        <strong>${currentUser.name}</strong><br>
        <small style="color: rgba(255,255,255,0.7);">${currentUser.email || currentUser.phone || ''}</small>
      </div>
    </div>
  `;
  
  return true;
}

// Logout handling
btnLogoutSidebar.addEventListener('click', async () => {
  if (!confirm('Yakin ingin logout?')) return;
  
  try {
    await fetchJSON('/api/auth/logout', { method: 'POST' });
  } catch (error) {
    console.error('Logout error:', error);
  }
  window.location = 'index.html';
});

// ======================
// INITIALIZATION
// ======================

async function init() {
  // Check authentication
  const ok = await checkAuth();
  if (!ok) return;
  
  // Setup navigation
  setupNavigation();
  
  // Load initial bookings data
  try {
    allBookings = await fetchJSON('/api/tenant/bookings');
  } catch (error) {
    console.error('Error loading initial bookings:', error);
    allBookings = [];
  }
  
  // Load dashboard data
  await updateDashboardStats();
  
  // Set default active section
  showSection('dashboard');
}

// Start the application
document.addEventListener('DOMContentLoaded', init);

// Make some functions available globally for inline onclick handlers
window.sendPaymentRevision = sendPaymentRevision;
window.sendTakeoverRevision = sendTakeoverRevision;
window.bayarDenda = bayarDenda;
window.handleBayarBooking = handleBayarBooking;
window.showSection = showSection;
