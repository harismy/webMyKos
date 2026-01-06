// admin.js - Dashboard Admin dengan Sidebar Navigation

// ======================
// DOM Elements untuk UI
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
const statTotalKamar = document.getElementById('stat-total-kamar');
const statPendingPembayaran = document.getElementById('stat-pending-pembayaran');
const statKomplainAktif = document.getElementById('stat-komplain-aktif');
const statPendingTakeover = document.getElementById('stat-pending-takeover');
const recentActivity = document.getElementById('recent-activity');

// Quick Actions
const quickTambahKamar = document.getElementById('quick-tambah-kamar');
const quickVerifikasi = document.getElementById('quick-verifikasi');
const quickKelolaKomplain = document.getElementById('quick-kelola-komplain');
const quickKelolaDenda = document.getElementById('quick-kelola-denda');

// Section-specific elements (dari admin.html lama)
const userInfoSpan = document.getElementById('user-info');
const btnLogout = document.getElementById('btn-logout'); // Ini mungkin tidak ada di HTML baru
const formAdminAddRoom = document.getElementById('form-admin-add-room');
const tbodyAdminRooms = document.getElementById('tbody-admin-rooms');
const tbodyAdminPayments = document.getElementById('tbody-admin-payments');
const tbodyAdminTakeovers = document.getElementById('tbody-admin-takeovers');
const tbodyAdminComplaints = document.getElementById('tbody-admin-complaints');
const tbodyAdminPenalties = document.getElementById('tbody-admin-penalties');

let currentUser = null;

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
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

// Status badge function
function getStatusBadge(status) {
  const statusMap = {
    'pending': 'status-waiting',
    'menunggu_acc': 'status-waiting',
    'disetujui': 'status-approved',
    'lunas': 'status-paid',
    'perlu_perbaikan': 'status-pending',
    'selesai': 'status-approved',
    'diproses': 'status-waiting',
    'tersedia': 'status-tersedia',
    'terisi': 'status-terisi',
    'ditolak': 'status-pending'
  };

  const badgeClass = statusMap[status] || 'status-pending';
  const statusText = status.replace('_', ' ').toUpperCase();

  return `<span class="status-badge ${badgeClass}">${statusText}</span>`;
}

// ======================
// UI FUNCTIONS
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

  // Quick Actions
  if (quickTambahKamar) {
    quickTambahKamar.addEventListener('click', () => {
      showSection('kamar');
      setTimeout(() => {
        document.getElementById('nama-kamar')?.focus();
      }, 300);
    });
  }

  if (quickVerifikasi) {
    quickVerifikasi.addEventListener('click', () => {
      showSection('pembayaran');
    });
  }

  if (quickKelolaKomplain) {
    quickKelolaKomplain.addEventListener('click', () => {
      showSection('komplain');
    });
  }

  if (quickKelolaDenda) {
    quickKelolaDenda.addEventListener('click', () => {
      showSection('denda');
    });
  }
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
  if (activeItem) {
    const sectionName = activeItem.querySelector('span').textContent;
    if (pageTitle) {
      pageTitle.textContent = sectionName;
    }
  }

  // Close sidebar on mobile
  if (window.innerWidth < 992) {
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
  }
}

async function updateDashboardStats() {
  try {
    // Load data untuk statistik
    const rooms = await fetchJSON('/api/admin/rooms');
    const payments = await fetchJSON('/api/admin/payments');
    const complaints = await fetchJSON('/api/admin/complaints');
    const takeovers = await fetchJSON('/api/admin/takeovers');

    // Hitung statistik
    const totalKamar = rooms.length;
    const pendingPembayaran = payments.filter(p => p.status === 'pending' || p.status === 'menunggu_acc').length;
    const komplainAktif = complaints.filter(c => c.status !== 'selesai').length;
    const pendingTakeover = takeovers.filter(t => t.status === 'pending').length;

    // Update stat display
    if (statTotalKamar) statTotalKamar.textContent = totalKamar;
    if (statPendingPembayaran) statPendingPembayaran.textContent = pendingPembayaran;
    if (statKomplainAktif) statKomplainAktif.textContent = komplainAktif;
    if (statPendingTakeover) statPendingTakeover.textContent = pendingTakeover;

    // Update recent activity
    updateRecentActivity(payments, complaints, takeovers);

  } catch (error) {
    console.error('Error updating dashboard stats:', error);
  }
}

function updateRecentActivity(payments, complaints, takeovers) {
  if (!recentActivity) return;

  recentActivity.innerHTML = '';

  // Gabungkan semua aktivitas
  const activities = [];

  // Aktivitas dari pembayaran
  payments.slice(0, 3).forEach(p => {
    activities.push({
      time: p.created_at || 'Baru',
      activity: 'Pembayaran Baru',
      detail: `${p.nama_penghuni} - ${p.nama_kamar}`,
      status: p.status
    });
  });

  // Aktivitas dari komplain
  complaints.slice(0, 2).forEach(c => {
    activities.push({
      time: c.created_at || 'Baru',
      activity: 'Komplain Baru',
      detail: `${c.nama_penghuni} - ${c.judul}`,
      status: c.status
    });
  });

  // Aktivitas dari take over
  takeovers.slice(0, 2).forEach(t => {
    activities.push({
      time: t.created_at || 'Baru',
      activity: 'Take Over',
      detail: `${t.old_name} → ${t.new_name}`,
      status: t.status
    });
  });

  // Sort by time (newest first)
  activities.sort((a, b) => new Date(b.time) - new Date(a.time));

  // Tampilkan maksimal 5 aktivitas
  const recent = activities.slice(0, 5);

  if (recent.length === 0) {
    recentActivity.innerHTML = `
      <tr>
        <td colspan="4" class="empty-state">
          <i class="fas fa-history"></i><br>
          Belum ada aktivitas
        </td>
      </tr>
    `;
    return;
  }

  recent.forEach(act => {
    const row = document.createElement('tr');

    // Status badge
    let statusBadge = '';
    if (act.status === 'pending' || act.status === 'menunggu_acc') {
      statusBadge = '<span class="status-badge status-waiting">MENUNGGU</span>';
    } else if (act.status === 'disetujui' || act.status === 'lunas') {
      statusBadge = '<span class="status-badge status-approved">SELESAI</span>';
    } else if (act.status === 'perlu_perbaikan') {
      statusBadge = '<span class="status-badge status-pending">PERBAIKAN</span>';
    } else {
      statusBadge = `<span class="status-badge">${act.status?.toUpperCase() || 'BARU'}</span>`;
    }

    row.innerHTML = `
      <td>${formatTime(act.time)}</td>
      <td><strong>${act.activity}</strong></td>
      <td>${act.detail}</td>
      <td>${statusBadge}</td>
    `;
    recentActivity.appendChild(row);
  });
}

function formatTime(timeString) {
  if (!timeString || timeString === 'Baru') return 'Baru';

  try {
    const date = new Date(timeString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Baru saja';
    if (diffMins < 60) return `${diffMins} menit lalu`;
    if (diffHours < 24) return `${diffHours} jam lalu`;
    if (diffDays < 7) return `${diffDays} hari lalu`;

    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return 'Baru';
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
    window.location = '/index.html';
    return false;
  }

  if (currentUser.role !== 'admin') {
    alert('Halaman ini hanya untuk admin.');
    window.location = '/index.html';
    return false;
  }

  // Update user info in sidebar
  if (userInfoSidebar) {
    userInfoSidebar.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
        <i class="fas fa-user-circle" style="font-size: 2rem;"></i>
        <div>
          <strong>${currentUser.name}</strong><br>
          <small style="color: rgba(255,255,255,0.7);">${currentUser.email || currentUser.phone || ''}</small>
        </div>
      </div>
    `;
  }

  // Juga update di span lama untuk kompatibilitas
  if (userInfoSpan) {
    userInfoSpan.textContent = `Login sebagai: ${currentUser.name} (${currentUser.role})`;
  }

  return true;
}

// ======================
// LOGOUT HANDLING (FIXED)
// ======================

// Logout handling untuk button di sidebar
if (btnLogoutSidebar) {
  btnLogoutSidebar.addEventListener('click', async () => {
    if (!confirm('Yakin ingin logout?')) return;

    try {
      await fetchJSON('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout error:', error);
    }
    window.location = '/index.html';
  });
}

// Juga handle logout button lama jika ada
if (btnLogout) {
  btnLogout.addEventListener('click', async () => {
    if (!confirm('Yakin ingin logout?')) return;

    try {
      await fetchJSON('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout error:', error);
    }
    window.location = '/index.html';
  });
}

// ======================
// INITIALIZATION
// ======================

async function init() {
  // Check authentication
  const ok = await checkAuth();
  if (!ok) return;

  // Setup navigation UI
  setupNavigation();

  // Load initial data
  await loadInitialData();

  // Set default active section
  showSection('dashboard');
}

async function loadInitialData() {
  try {
    // Load semua data yang dibutuhkan
    await Promise.all([
      loadAdminRooms(),
      loadAdminPayments(),
      loadAdminTakeovers(),
      loadAdminComplaints(),
      loadAdminPenalties()
    ]);

    await populatePenaltyBookingSelect();
    setupCreatePenaltyForm();

    // Update dashboard stats setelah data dimuat
    await updateDashboardStats();

  } catch (error) {
    console.error('Error loading initial data:', error);
  }
}

// ======================
// FUNGSI MANAJEMEN KAMAR
// ======================

// Update formAdminAddRoom event listener di admin.js
if (formAdminAddRoom) {
  formAdminAddRoom.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Gunakan FormData untuk upload file
    const formData = new FormData();
    const fotoInput = document.getElementById('foto-kamar');

    formData.append('nama', document.getElementById('nama-kamar').value);
    formData.append('harga_per_bulan', document.getElementById('harga-kamar').value);
    formData.append('kapasitas', document.getElementById('kapasitas-kamar').value);
    formData.append('fasilitas', document.getElementById('fasilitas-kamar').value);

    // Tambahkan deskripsi jika ada
    const deskripsiInput = document.getElementById('deskripsi-kamar');
    if (deskripsiInput) {
      formData.append('deskripsi', deskripsiInput.value);
    }

    // Tambahkan file foto jika ada
    if (fotoInput && fotoInput.files[0]) {
      formData.append('foto', fotoInput.files[0]);
    }

    try {
      const response = await fetch('/api/admin/rooms-with-photo', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}` // jika pakai token
        },
        body: formData
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      formAdminAddRoom.reset();
      await loadAdminRooms();
      await updateDashboardStats();
      alert('Kamar berhasil ditambahkan!');
    } catch (err) {
      alert('Gagal tambah kamar: ' + err.message);
    }
  });
}

async function loadAdminRooms() {
  if (!tbodyAdminRooms) return;

  try {
    const rooms = await fetchJSON('/api/admin/rooms');
    tbodyAdminRooms.innerHTML = '';

    if (!rooms || rooms.length === 0) {
      tbodyAdminRooms.innerHTML = `
        <tr>
          <td colspan="10" class="empty-state">
            <i class="fas fa-bed"></i><br>
            Belum ada data kamar
          </td>
        </tr>
      `;
      return;
    }

    rooms.forEach((r) => {
      const tr = document.createElement('tr');
      
      // Foto dengan thumbnail kecil dan modal untuk zoom
      let fotoHtml = '-';
      if (r.foto_path) {
        fotoHtml = `
          <div style="display: flex; flex-direction: column; align-items: center; gap: 5px;">
            <img src="${r.foto_path}" 
                 alt="${r.nama}" 
                 style="width: 60px; height: 40px; object-fit: cover; border-radius: 4px; cursor: pointer;"
                 onclick="openRoomImageModal('${r.foto_path}', '${r.nama}')"
                 title="Klik untuk memperbesar">
            <a href="${r.foto_path}" 
               target="_blank" 
               class="btn btn-primary btn-sm" 
               style="padding: 2px 8px; font-size: 12px;">
              <i class="fas fa-external-link-alt"></i>
            </a>
          </div>
        `;
      }

      // Tombol edit dengan data tambahan untuk foto
      tr.innerHTML = `
        <td>${r.id}</td>
        <td><strong>${r.nama}</strong></td>
        <td>${formatCurrency(r.harga_per_bulan)}</td>
        <td>${r.kapasitas}</td>
        <td>${r.fasilitas || '-'}</td>
        <td>${fotoHtml}</td>
        <td>${getStatusBadge(r.status)}</td>
        <td>${r.current_approved_at ? formatDate(r.current_approved_at) : '-'}</td>
        <td>${r.current_end_date ? formatDate(r.current_end_date) : '-'}</td>
        <td>
          <div class="action-buttons" style="display: flex; gap: 5px; flex-wrap: wrap;">
            <button class="btn-edit-room btn btn-warning btn-sm"
              data-id="${r.id}"
              data-nama="${r.nama}"
              data-harga="${r.harga_per_bulan}"
              data-kapasitas="${r.kapasitas}"
              data-fasilitas="${r.fasilitas || ''}"
              data-deskripsi="${r.deskripsi || ''}"
              data-foto="${r.foto_path || ''}"
              data-status="${r.status}"
              style="padding: 4px 8px; font-size: 12px;">
              <i class="fas fa-edit"></i> Edit
            </button>
            ${r.foto_path ? `
              <button class="btn-delete-photo btn btn-secondary btn-sm" 
                data-id="${r.id}"
                data-foto="${r.foto_path}"
                style="padding: 4px 8px; font-size: 12px;">
                <i class="fas fa-trash-alt"></i> Hapus Foto
              </button>
            ` : ''}
            <button class="btn-delete-room btn btn-danger btn-sm" 
              data-id="${r.id}"
              style="padding: 4px 8px; font-size: 12px;">
              <i class="fas fa-trash"></i> Hapus Kamar
            </button>
          </div>
        </td>
      `;
      tbodyAdminRooms.appendChild(tr);
    });

    // Event listeners untuk edit kamar
    document.querySelectorAll('.btn-edit-room').forEach((btn) => {
      btn.addEventListener('click', () => handleEditRoom(btn));
    });

    // Event listeners untuk hapus foto
    document.querySelectorAll('.btn-delete-photo').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const roomId = btn.getAttribute('data-id');
        const fotoPath = btn.getAttribute('data-foto');
        await handleDeleteRoomPhoto(roomId, fotoPath);
      });
    });

    // Event listeners untuk hapus kamar
    document.querySelectorAll('.btn-delete-room').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteRoom(btn.getAttribute('data-id')));
    });

  } catch (err) {
    console.error('Error loading admin rooms:', err);
    tbodyAdminRooms.innerHTML = `
      <tr>
        <td colspan="10" class="loading">
          <i class="fas fa-exclamation-triangle"></i><br>
          Gagal memuat data kamar
        </td>
      </tr>
    `;
  }
}

// Fungsi helper untuk format tanggal
function formatDate(dateString) {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch (e) {
    return dateString;
  }
}

// Fungsi untuk modal gambar kamar
function openRoomImageModal(src, title) {
  let modal = document.getElementById('room-image-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'room-image-modal';
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.9);
      display: none;
      justify-content: center;
      align-items: center;
      z-index: 10000;
      cursor: pointer;
    `;
    
    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
      max-width: 90vw;
      max-height: 90vh;
      position: relative;
      cursor: default;
    `;
    
    const img = document.createElement('img');
    img.style.cssText = `
      max-width: 100%;
      max-height: 90vh;
      display: block;
      border-radius: 8px;
      box-shadow: 0 5px 15px rgba(0,0,0,0.5);
    `;
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '<i class="fas fa-times"></i>';
    closeBtn.style.cssText = `
      position: absolute;
      top: -40px;
      right: -40px;
      background: rgba(255,255,255,0.1);
      color: white;
      border: none;
      border-radius: 50%;
      width: 40px;
      height: 40px;
      cursor: pointer;
      font-size: 20px;
      transition: background 0.3s;
    `;
    closeBtn.onmouseover = () => closeBtn.style.background = 'rgba(255,255,255,0.2)';
    closeBtn.onmouseout = () => closeBtn.style.background = 'rgba(255,255,255,0.1)';
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      modal.style.display = 'none';
    };
    
    const titleDiv = document.createElement('div');
    titleDiv.style.cssText = `
      text-align: center;
      padding: 15px;
      color: white;
      font-size: 18px;
      font-weight: bold;
    `;
    
    modalContent.appendChild(closeBtn);
    modalContent.appendChild(img);
    modalContent.appendChild(titleDiv);
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
    
    modal.onclick = (e) => {
      if (e.target === modal) {
        modal.style.display = 'none';
      }
    };
    
    // Close dengan ESC key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.style.display === 'flex') {
        modal.style.display = 'none';
      }
    });
  }
  
  // Set gambar dan title
  const img = modal.querySelector('img');
  const titleDiv = modal.querySelector('div > div');
  img.src = src;
  titleDiv.textContent = title;
  
  // Tampilkan modal
  modal.style.display = 'flex';
}

// Fungsi untuk hapus foto kamar
async function handleDeleteRoomPhoto(roomId, fotoPath) {
  if (!confirm('Yakin ingin menghapus foto kamar ini?')) return;
  
  try {
    const response = await fetch(`/api/admin/rooms/${roomId}/foto`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Gagal menghapus foto');
    }
    
    alert('Foto kamar berhasil dihapus');
    await loadAdminRooms(); // Refresh data
    
  } catch (error) {
    console.error('Error deleting room photo:', error);
    alert('Gagal menghapus foto: ' + error.message);
  }
}

// Update fungsi handleEditRoom untuk support foto
async function handleEditRoom(btn) {
  const id = btn.getAttribute('data-id');
  const nama = btn.getAttribute('data-nama');
  const harga = btn.getAttribute('data-harga');
  const kapasitas = btn.getAttribute('data-kapasitas');
  const fasilitas = btn.getAttribute('data-fasilitas');
  const deskripsi = btn.getAttribute('data-deskripsi');
  const foto = btn.getAttribute('data-foto');
  const status = btn.getAttribute('data-status');

  // Tampilkan form edit dengan modal
  const modalHtml = `
    <div id="edit-room-modal" style="
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
    ">
      <div style="
        background: white;
        padding: 30px;
        border-radius: 10px;
        width: 90%;
        max-width: 500px;
        max-height: 90vh;
        overflow-y: auto;
      ">
        <h3 style="margin-top: 0; margin-bottom: 20px;">
          <i class="fas fa-edit"></i> Edit Kamar
        </h3>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-door-closed"></i> Nama Kamar
          </label>
          <input type="text" 
                 id="edit-nama" 
                 value="${nama}" 
                 style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-money-bill-wave"></i> Harga/Bulan
          </label>
          <input type="number" 
                 id="edit-harga" 
                 value="${harga}" 
                 style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-users"></i> Kapasitas
          </label>
          <input type="number" 
                 id="edit-kapasitas" 
                 value="${kapasitas}" 
                 style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-concierge-bell"></i> Fasilitas
          </label>
          <input type="text" 
                 id="edit-fasilitas" 
                 value="${fasilitas}" 
                 style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-align-left"></i> Deskripsi
          </label>
          <textarea id="edit-deskripsi" 
                    rows="3"
                    style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">${deskripsi || ''}</textarea>
        </div>
        
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-camera"></i> Update Foto (Opsional)
          </label>
          <input type="file" 
                 id="edit-foto" 
                 accept="image/*"
                 style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">
          <small style="color: #666; display: block; margin-top: 5px;">
            Biarkan kosong jika tidak ingin mengubah foto
          </small>
          ${foto ? `
            <div style="margin-top: 10px;">
              <strong>Foto Saat Ini:</strong><br>
              <img src="${foto}" 
                   alt="${nama}" 
                   style="width: 100px; height: 70px; object-fit: cover; border-radius: 5px; margin-top: 5px;">
            </div>
          ` : ''}
        </div>
        
        <div style="margin-bottom: 20px;">
          <label style="display: block; margin-bottom: 5px; font-weight: bold;">
            <i class="fas fa-info-circle"></i> Status
          </label>
          <select id="edit-status" 
                  style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 5px;">
            <option value="tersedia" ${status === 'tersedia' ? 'selected' : ''}>Tersedia</option>
            <option value="terisi" ${status === 'terisi' ? 'selected' : ''}>Terisi</option>
            <option value="maintenance" ${status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
          </select>
        </div>
        
        <div style="display: flex; gap: 10px; justify-content: flex-end;">
          <button onclick="closeEditModal()" 
                  style="padding: 10px 20px; background: #ddd; border: none; border-radius: 5px; cursor: pointer;">
            <i class="fas fa-times"></i> Batal
          </button>
          <button onclick="saveRoomEdit(${id})" 
                  style="padding: 10px 20px; background: var(--primary-color); color: white; border: none; border-radius: 5px; cursor: pointer;">
            <i class="fas fa-save"></i> Simpan
          </button>
        </div>
      </div>
    </div>
  `;
  
  // Tambahkan modal ke body
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
}

// Fungsi untuk close modal edit
function closeEditModal() {
  const modal = document.getElementById('edit-room-modal');
  if (modal) {
    modal.remove();
  }
}

// Fungsi untuk save edit kamar dengan foto
async function saveRoomEdit(roomId) {
  try {
    const formData = new FormData();
    
    // Ambil nilai dari form
    const nama = document.getElementById('edit-nama').value;
    const harga = document.getElementById('edit-harga').value;
    const kapasitas = document.getElementById('edit-kapasitas').value;
    const fasilitas = document.getElementById('edit-fasilitas').value;
    const deskripsi = document.getElementById('edit-deskripsi').value;
    const status = document.getElementById('edit-status').value;
    const fotoInput = document.getElementById('edit-foto');
    
    // Validasi
    if (!nama || !harga || !kapasitas) {
      alert('Nama, harga, dan kapasitas wajib diisi');
      return;
    }
    
    // Tambahkan data ke FormData
    formData.append('nama', nama);
    formData.append('harga_per_bulan', harga);
    formData.append('kapasitas', kapasitas);
    formData.append('fasilitas', fasilitas);
    formData.append('deskripsi', deskripsi);
    formData.append('status', status);
    
    // Tambahkan foto jika ada
    if (fotoInput && fotoInput.files[0]) {
      formData.append('foto', fotoInput.files[0]);
    }
    
    // Kirim request ke API
    const response = await fetch(`/api/admin/rooms/${roomId}/with-photo`, {
      method: 'PUT',
      body: formData
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Gagal update kamar');
    }
    
    alert('Kamar berhasil diupdate!');
    closeEditModal();
    await loadAdminRooms();
    
  } catch (error) {
    console.error('Error saving room edit:', error);
    alert('Gagal update kamar: ' + error.message);
  }
}

async function handleEditRoom(btn) {
  const id = btn.getAttribute('data-id');
  const nama = btn.getAttribute('data-nama');
  const harga = btn.getAttribute('data-harga');
  const kapasitas = btn.getAttribute('data-kapasitas');
  const fasilitas = btn.getAttribute('data-fasilitas');
  const status = btn.getAttribute('data-status');

  const namaBaru = prompt('Nama kamar:', nama);
  if (namaBaru === null) return;

  const hargaBaru = prompt('Harga per bulan:', harga);
  if (hargaBaru === null) return;

  const kapasitasBaru = prompt('Kapasitas:', kapasitas);
  if (kapasitasBaru === null) return;

  const fasilitasBaru = prompt('Fasilitas:', fasilitas);
  if (fasilitasBaru === null) return;

  const statusBaru = prompt('Status (tersedia/terisi):', status);
  if (statusBaru === null) return;

  const payload = {
    nama: namaBaru,
    harga_per_bulan: hargaBaru,
    kapasitas: kapasitasBaru,
    fasilitas: fasilitasBaru,
    status: statusBaru
  };

  try {
    await fetchJSON(`/api/admin/rooms/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    alert('Data kamar berhasil diupdate.');
    await loadAdminRooms();
  } catch (err) {
    alert('Gagal update kamar: ' + err.message);
  }
}

async function handleDeleteRoom(id) {
  if (!confirm('Yakin ingin menghapus kamar ini?')) return;

  try {
    await fetchJSON(`/api/admin/rooms/${id}`, {
      method: 'DELETE'
    });
    alert('Kamar berhasil dihapus.');
    await loadAdminRooms();
    await updateDashboardStats();
  } catch (err) {
    alert('Gagal menghapus kamar: ' + err.message);
  }
}

// ======================
// FUNGSI VERIFIKASI PEMBAYARAN
// ======================

async function loadAdminPayments() {
  if (!tbodyAdminPayments) return;
  
  try {
    const payments = await fetchJSON('/api/admin/payments');
    tbodyAdminPayments.innerHTML = '';

    if (!payments || payments.length === 0) {
      tbodyAdminPayments.innerHTML = `
        <tr>
          <td colspan="9" class="empty-state">
            <i class="fas fa-credit-card"></i><br>
            Belum ada data pembayaran
          </td>
        </tr>
      `;
      return;
    }

    payments.forEach((p) => {
      const tr = document.createElement('tr');

      const nominalStr = formatCurrency(p.nominal || 0);

      // Label perpanjangan
      let labelType = '';
      if (p.payment_type === 'perpanjangan') {
        labelType = `<div style="color:#3498db;font-weight:bold;font-size:12px;">
          [PERPANJANGAN ${p.extend_month || 1} BULAN]
        </div>`;
      }

      let aksi = '-';
      if (p.status === 'pending' || p.status === 'menunggu_acc') {
        aksi = `
          <div class="action-buttons">
            <button onclick="approvePayment(${p.id})" class="btn btn-success btn-sm">
              <i class="fas fa-check"></i> ACC
            </button>
            <button onclick="rejectPayment(${p.id})" class="btn btn-warning btn-sm">
              <i class="fas fa-exclamation-triangle"></i> Perbaikan
            </button>
          </div>
        `;
      } else if (p.status === 'perlu_perbaikan') {
        aksi = `<small style="color:#666;">Menunggu upload ulang</small>`;
      }

      // Bukti Transfer
      const buktiHtml = p.bukti_transfer_path
        ? `<a href="${p.bukti_transfer_path}" target="_blank" class="btn btn-primary btn-sm">
            <i class="fas fa-eye"></i> Lihat Bukti
          </a>`
        : '-';
      
      // KTP
      const ktpHtml = p.ktp_path
        ? `<a href="${p.ktp_path}" target="_blank" class="btn btn-primary btn-sm">
            <i class="fas fa-eye"></i> Lihat KTP
          </a>`
        : '-';

      tr.innerHTML = `
        <td>${p.id}</td>
        <td>${p.nama_penghuni}</td>
        <td>${p.nama_kamar}</td>
        <td>
          ${nominalStr}
          ${labelType}
        </td>
        <td>${buktiHtml}</td>
        <td>${getStatusBadge(p.status)}</td>
        <td>${p.no_telp || '-'}</td>
        <td>${ktpHtml}</td>
        <td>${aksi}</td>
      `;

      tbodyAdminPayments.appendChild(tr);
    });
  } catch (err) {
    console.error('Error loading payments:', err);
    tbodyAdminPayments.innerHTML = `
      <tr>
        <td colspan="9" class="loading">Gagal memuat data pembayaran</td>
      </tr>
    `;
  }
}
async function approvePayment(paymentId) {
  try {
    await fetchJSON(`/api/admin/payments/${paymentId}/approve`, { method: 'POST' });
    alert('Pembayaran di-ACC, kamar menjadi terisi.');
    await loadAdminPayments();
    await loadAdminRooms();
    await updateDashboardStats();
  } catch (err) {
    alert('Gagal ACC: ' + err.message);
  }
}

async function rejectPayment(paymentId) {
  const note = prompt('Tulis catatan untuk penghuni (wajib):');

  if (!note) {
    alert('Catatan wajib diisi');
    return;
  }

  try {
    const response = await fetchJSON(`/api/admin/payments/${paymentId}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note })
    });

    alert('Pembayaran ditandai PERLU PERBAIKAN');
    await loadAdminPayments();
    await updateDashboardStats();
    
  } catch (err) {
    console.error('Reject payment error:', err);
    alert('Gagal menandai perbaikan: ' + (err.message || 'Endpoint tidak ditemukan'));
  }
}

async function approvePayment(paymentId) {
  try {
    const response = await fetchJSON(`/api/admin/payments/${paymentId}/approve`, { 
      method: 'POST' 
    });
    
    alert('Pembayaran di-ACC, kamar menjadi terisi.');
    await loadAdminPayments();
    await loadAdminRooms();
    await updateDashboardStats();
    
  } catch (err) {
    console.error('Approve payment error:', err);
    alert('Gagal ACC: ' + err.message);
  }
}

// ======================
// FUNGSI TAKE OVER
// ======================

async function loadAdminTakeovers() {
  if (!tbodyAdminTakeovers) return;

  try {
    const takeovers = await fetchJSON('/api/admin/takeovers');
    tbodyAdminTakeovers.innerHTML = '';

    if (!takeovers || takeovers.length === 0) {
      tbodyAdminTakeovers.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <i class="fas fa-exchange-alt"></i><br>
            Belum ada data take over
          </td>
        </tr>
      `;
      return;
    }

    takeovers.forEach(t => {
      const tr = document.createElement('tr');

      let aksi = '-';
      if (t.status === 'pending') {
        aksi = `
          <div class="action-buttons">
            <button onclick="handleApproveTakeover(${t.id})" class="btn btn-success btn-sm">ACC</button>
            <button onclick="rejectTakeover(${t.id})" class="btn btn-warning btn-sm">Perbaikan</button>
          </div>
        `;
      } else if (t.status === 'perlu_perbaikan') {
        aksi = '<small style="color:#666;">Menunggu perbaikan</small>';
      }

      tr.innerHTML = `
        <td>${t.id}</td>
        <td>${t.old_name}</td>
        <td>${t.new_name}</td>
        <td>${t.new_no_telp}</td>
        <td>
          ${t.new_ktp_path
          ? `<a href="${t.new_ktp_path}" target="_blank" class="btn btn-primary btn-sm">
                <i class="fas fa-eye"></i> Lihat
              </a>`
          : '-'}
        </td>
        <td>${getStatusBadge(t.status)}</td>
        <td>${aksi}</td>
      `;
      tbodyAdminTakeovers.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    tbodyAdminTakeovers.innerHTML = `
      <tr>
        <td colspan="7" class="loading">Gagal memuat data take over</td>
      </tr>
    `;
  }
}

async function handleApproveTakeover(id) {
  if (!confirm('Yakin ACC take over ini?')) return;

  try {
    await fetchJSON(`/api/admin/takeovers/${id}/approve`, {
      method: 'POST'
    });

    alert('Take over berhasil di-ACC');
    await loadAdminTakeovers();
    await loadAdminRooms();
    await updateDashboardStats();
  } catch (err) {
    alert('Gagal ACC take over');
  }
}

async function rejectTakeover(id) {
  const note = prompt('Catatan untuk penghuni (wajib):');
  if (!note) return;

  try {
    await fetchJSON(`/api/admin/takeovers/${id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ note })
    });

    alert('Take over ditandai perlu perbaikan');
    await loadAdminTakeovers();
    await updateDashboardStats();
  } catch (err) {
    alert('Gagal menandai perbaikan take over');
  }
}

// ======================
// FUNGSI KOMPLAIN
// ======================

async function loadAdminComplaints() {
  if (!tbodyAdminComplaints) return;

  try {
    const complaints = await fetchJSON('/api/admin/complaints');
    tbodyAdminComplaints.innerHTML = '';

    if (!complaints || complaints.length === 0) {
      tbodyAdminComplaints.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <i class="fas fa-comment-dots"></i><br>
            Belum ada data komplain
          </td>
        </tr>
      `;
      return;
    }

    complaints.forEach(c => {
      const tr = document.createElement('tr');

      let aksi = `
        <div class="action-buttons">
          <button data-id="${c.id}" class="btn-reply btn btn-primary btn-sm">
            <i class="fas fa-reply"></i> Balas
          </button>
      `;

      if (c.status !== 'selesai') {
        aksi += `
          <button data-id="${c.id}" class="btn-done btn btn-success btn-sm">
            <i class="fas fa-check"></i> Selesai
          </button>
        `;
      }

      aksi += `</div>`;

      tr.innerHTML = `
        <td>${c.id}</td>
        <td>${c.nama_penghuni}</td>
        <td>${c.nama_kamar || '-'}</td>
        <td><strong>${c.judul}</strong></td>
        <td>${c.pesan}</td>
        <td>${getStatusBadge(c.status)}</td>
        <td>${aksi}</td>
      `;

      tbodyAdminComplaints.appendChild(tr);
    });

    // Event listeners untuk reply dan done
    document.querySelectorAll('.btn-done').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        await updateComplaintStatus(id);
      });
    });

    document.querySelectorAll('.btn-reply').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        await replyToComplaint(id);
      });
    });

  } catch (err) {
    console.error(err);
    tbodyAdminComplaints.innerHTML = `
      <tr>
        <td colspan="7" class="loading">Gagal memuat data komplain</td>
      </tr>
    `;
  }
}

async function updateComplaintStatus(id) {
  if (!confirm('Tandai komplain ini sebagai selesai?')) return;

  await fetchJSON(`/api/admin/complaints/${id}/resolve`, {
    method: 'POST'
  });

  alert('Komplain ditandai sebagai selesai');
  await loadAdminComplaints();
  await updateDashboardStats();
}

async function replyToComplaint(id) {
  const reply = prompt('Tulis balasan admin:');
  if (!reply) return;

  try {
    await fetchJSON(`/api/admin/complaints/${id}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reply })
    });

    alert('Balasan terkirim');
    await loadAdminComplaints();
  } catch {
    alert('Gagal mengirim balasan');
  }
}

// ======================
// FUNGSI DENDA
// ======================

async function loadAdminPenalties() {
  if (!tbodyAdminPenalties) return;

  try {
    const data = await fetchJSON('/api/admin/penalties');
    tbodyAdminPenalties.innerHTML = '';

    if (!data || data.length === 0) {
      tbodyAdminPenalties.innerHTML = `
        <tr>
          <td colspan="8" class="empty-state">
            <i class="fas fa-clock"></i><br>
            Belum ada data denda
          </td>
        </tr>
      `;
      return;
    }

    data.forEach(p => {
      const jumlahDenda = p.jumlah_denda ?? 0;
      const totalTagihan = jumlahDenda;

      let aksi = '-';
      if (p.status === 'menunggu_acc') {
        aksi = `
          <button onclick="approveDenda(${p.id_denda})" class="btn btn-success btn-sm">
            <i class="fas fa-check"></i> ACC
          </button>
        `;
      }

      tbodyAdminPenalties.innerHTML += `
        <tr>
          <td>${p.nama_penghuni}</td>
          <td>${p.nama_kamar}</td>
          <td>${p.deskripsi_kerusakan || '-'}</td>
          <td>${formatCurrency(jumlahDenda)}</td>
          <td>
            ${p.bukti_transfer_path
          ? `<a href="${p.bukti_transfer_path}" target="_blank" class="btn btn-primary btn-sm">
                  <i class="fas fa-eye"></i> Lihat
                </a>`
          : '-'}
          </td>
          <td>${getStatusBadge(p.status)}</td>
          <td>${formatCurrency(totalTagihan)}</td>
          <td>${aksi}</td>
        </tr>
      `;
    });
  } catch (err) {
    console.error(err);
    tbodyAdminPenalties.innerHTML = `
      <tr>
        <td colspan="8" class="loading">Gagal memuat data denda</td>
      </tr>
    `;
  }
}

async function approveDenda(id) {
  if (!confirm('Setujui pembayaran denda ini?')) return;

  try {
    await fetchJSON(`/api/admin/penalties/${id}/approve`, {
      method: 'POST'
    });

    alert('Denda berhasil di-ACC');
    await loadAdminPenalties();
    await updateDashboardStats();
  } catch (err) {
    alert('Gagal ACC denda');
  }
}

// Form: Tambah Denda Kerusakan
async function populatePenaltyBookingSelect() {
  const select = document.getElementById('penalty-booking');
  if (!select) return;
  try {
    const bookings = await fetchJSON('/api/admin/bookings');
    select.innerHTML = '';
    bookings.forEach(b => {
      const opt = document.createElement('option');
      opt.value = b.id;
      opt.textContent = `${b.id} - ${b.nama_kamar} (${b.nama_penghuni})`;
      select.appendChild(opt);
    });
  } catch (err) {
    console.error('Error load bookings for penalties:', err);
  }
}

function setupCreatePenaltyForm() {
  const form = document.getElementById('form-admin-create-penalty');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const payload = {
      booking_id: fd.get('booking_id'),
      jumlah_denda: fd.get('jumlah_denda'),
      deskripsi_kerusakan: fd.get('deskripsi_kerusakan')
    };
    try {
      await fetchJSON('/api/admin/penalties/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      alert('Denda kerusakan dibuat');
      form.reset();
      await loadAdminPenalties();
    } catch (err) {
      alert('Gagal membuat denda kerusakan');
    }
  });
}

// ======================
// MAKE FUNCTIONS GLOBAL
// ======================

window.approvePayment = approvePayment;
window.rejectPayment = rejectPayment;
window.handleApproveTakeover = handleApproveTakeover;
window.rejectTakeover = rejectTakeover;
window.approveDenda = approveDenda;
window.showSection = showSection;
window.openRoomImageModal = openRoomImageModal;
window.closeEditModal = closeEditModal;
window.saveRoomEdit = saveRoomEdit;

// Start the application
document.addEventListener('DOMContentLoaded', init);
