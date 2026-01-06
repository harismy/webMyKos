// index.js - Halaman Utama

const tbodyPublicRooms = document.getElementById('tbody-public-rooms');
const userInfoSpan = document.getElementById('user-info');
const availableRoomsCount = document.getElementById('available-rooms');
const activeTenantsCount = document.getElementById('active-tenants');

let currentUser = null;

// Helper function untuk fetch JSON
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Request error');
  }
  return res.json();
}

// Load current user
async function loadCurrentUser() {
  try {
    currentUser = await fetchJSON('/api/auth/me');
  } catch {
    currentUser = null;
  }

  // Update user info display
  if (currentUser) {
    let dash = '';
    if (currentUser.role === 'penghuni') dash = ' → <a href="tenant.html">Dashboard Penghuni</a>';
    if (currentUser.role === 'admin') dash = ' → <a href="admin.html">Dashboard Admin</a>';
    if (currentUser.role === 'keuangan') dash = ' → <a href="finance.html">Dashboard Keuangan</a>';

    userInfoSpan.innerHTML = `
      <i class="fas fa-user-check"></i>
      <span>Halo, <strong>${currentUser.name}</strong> (${currentUser.role})${dash}</span>
      <button onclick="logout()" style="margin-left: 15px; background: rgba(231,76,60,0.2); color: white; border: 1px solid rgba(231,76,60,0.3); padding: 4px 12px; border-radius: 4px; cursor: pointer;">
        <i class="fas fa-sign-out-alt"></i> Logout
      </button>
    `;
  } else {
    userInfoSpan.innerHTML = `
      <i class="fas fa-user"></i>
      <span>Anda belum login. Silakan <a href="login.html">login</a> atau <a href="register.html">daftar</a>.</span>
    `;
  }
}

// Logout function
async function logout() {
  try {
    await fetchJSON('/api/auth/logout', { method: 'POST' });
  } catch (error) {
    console.error('Logout error:', error);
  }
  window.location.reload();
}

// Format currency
function formatCurrency(amount) {
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

// Get status badge
function getRoomStatusBadge(status) {
  const statusMap = {
    'tersedia': 'status-available',
    'terisi': 'status-occupied',
    'maintenance': 'status-maintenance',
    'dipesan': 'status-maintenance'
  };

  const badgeClass = statusMap[status] || 'status-maintenance';
  const statusText = status.toUpperCase();

  return `<span class="status-badge ${badgeClass}">${statusText}</span>`;
}

// Parse facilities
function parseFacilities(facilities) {
  if (!facilities) return '<span style="color: #666;">-</span>';

  // Jika facilities adalah string JSON array
  try {
    const facArray = JSON.parse(facilities);
    if (Array.isArray(facArray)) {
      return facArray.map(f => `<span class="feature-tag">${f}</span>`).join('');
    }
  } catch (e) {
    // Jika bukan JSON, tampilkan sebagai string biasa
    return `<span style="color: #666;">${facilities}</span>`;
  }

  return facilities;
}

// Load public rooms
// Load public rooms
async function loadPublicRooms() {
  try {
    const rooms = await fetchJSON('/api/public/rooms');
    tbodyPublicRooms.innerHTML = '';

    // Update available rooms count
    const availableRooms = rooms.filter(r => r.status === 'tersedia').length;
    availableRoomsCount.textContent = availableRooms;

    // Update active tenants (estimated from occupied rooms)
    const occupiedRooms = rooms.filter(r => r.status === 'terisi').length;
    activeTenantsCount.textContent = occupiedRooms;

    if (rooms.length === 0) {
      tbodyPublicRooms.innerHTML = `
        <tr>
          <td colspan="7" class="empty-state">
            <i class="fas fa-bed"></i><br>
            Tidak ada kamar tersedia saat ini
          </td>
        </tr>
      `;
      return;
    }

    rooms.forEach((room) => {
      const tr = document.createElement('tr');

      // Tampilkan thumbnail foto jika ada
      const fotoHtml = room.foto_path
        ? `<img src="${room.foto_path}" 
            alt="${room.nama}" 
            style="width: 80px; height: 60px; object-fit: cover; border-radius: 5px; cursor: pointer;"
            onclick="openImageModal('${room.foto_path}', '${room.nama}')"
            title="Klik untuk memperbesar">`
        : `<div style="width: 80px; height: 60px; background: #f5f5f5; display: flex; align-items: center; justify-content: center; border-radius: 5px; color: #999;">
            <i class="fas fa-camera"></i>
          </div>`;

      // Tombol aksi
      let actionButtons = `
        <button data-id="${room.id}" class="btn-detail-kamar">
          <i class="fas fa-eye"></i> Lihat Detail
        </button>
      `;
      
      if (room.status === 'tersedia') {
        actionButtons += `
          <button data-id="${room.id}" class="btn-pilih-kamar">
            <i class="fas fa-calendar-plus"></i> Pesan Sekarang
          </button>
        `;
      } else {
        actionButtons += '<span style="color: #666; font-size: 0.9em;">Tidak tersedia</span>';
      }

      tr.innerHTML = `
        <td style="text-align: center;">
          ${fotoHtml}
        </td>
        <td>
          <strong>${room.nama}</strong>
          ${room.deskripsi ? `<br><small style="color: #666;">${room.deskripsi}</small>` : ''}
        </td>
        <td class="price-highlight">${formatCurrency(room.harga_per_bulan)}</td>
        <td>${room.kapasitas} orang</td>
        <td>${parseFacilities(room.fasilitas)}</td>
        <td>${getRoomStatusBadge(room.status)}</td>
        <td style="display: flex; flex-direction: column; gap: 8px; align-items: center;">
          ${actionButtons}
        </td>
      `;

      tbodyPublicRooms.appendChild(tr);
    });

    // Attach event listeners untuk tombol pesan sekarang
    document.querySelectorAll('.btn-pilih-kamar').forEach((btn) => {
      btn.addEventListener('click', () => handlePilihKamar(btn.getAttribute('data-id')));
    });

    // Attach event listeners untuk tombol lihat detail
    document.querySelectorAll('.btn-detail-kamar').forEach((btn) => {
      btn.addEventListener('click', () => handleLihatDetail(btn.getAttribute('data-id')));
    });

  } catch (error) {
    console.error('Error loading rooms:', error);
    tbodyPublicRooms.innerHTML = `
      <tr>
        <td colspan="7" class="loading">Gagal memuat data kamar</td>
      </tr>
    `;
  }
}

// Fungsi untuk modal gambar
function openImageModal(src, title) {
  // Buat modal jika belum ada
  let modal = document.getElementById('image-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'image-modal';
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.8);
      display: none;
      justify-content: center;
      align-items: center;
      z-index: 10000;
      cursor: pointer;
    `;

    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
      max-width: 90%;
      max-height: 90%;
      position: relative;
      background: white;
      padding: 10px;
      border-radius: 10px;
      cursor: default;
    `;

    const img = document.createElement('img');
    img.style.cssText = `
      max-width: 100%;
      max-height: 80vh;
      display: block;
      border-radius: 5px;
    `;

    const titleDiv = document.createElement('div');
    titleDiv.style.cssText = `
      text-align: center;
      padding: 10px;
      color: #333;
      font-weight: bold;
    `;

    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '<i class="fas fa-times"></i>';
    closeBtn.style.cssText = `
      position: absolute;
      top: 10px;
      right: 10px;
      background: rgba(0,0,0,0.7);
      color: white;
      border: none;
      border-radius: 50%;
      width: 30px;
      height: 30px;
      cursor: pointer;
    `;
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      modal.style.display = 'none';
    };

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
  }

  // Set gambar dan title
  const img = modal.querySelector('img');
  const titleDiv = modal.querySelector('div > div');
  img.src = src;
  titleDiv.textContent = title;

  // Tampilkan modal
  modal.style.display = 'flex';
}

// Handle room selection
async function handlePilihKamar(roomId) {
  // Check if user is logged in
  if (!currentUser) {
    alert('Untuk memesan kamar, silakan login terlebih dahulu.');
    window.location = 'login.html';
    return;
  }

  if (currentUser.role !== 'penghuni') {
    alert('Hanya akun penghuni yang bisa memesan kamar.');
    return;
  }

  // Ask for rental duration
  const bulanStr = prompt('Ingin sewa berapa bulan? (Minimal 1 bulan)');
  if (!bulanStr) return;

  const bulan = Number(bulanStr);
  if (!bulan || bulan <= 0 || !Number.isInteger(bulan)) {
    alert('Jumlah bulan tidak valid. Harus angka bulat positif.');
    return;
  }

  try {
    const response = await fetchJSON('/api/tenant/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: Number(roomId),
        bulan: bulan
      })
    });

    alert('Booking berhasil dibuat! Anda akan diarahkan ke dashboard untuk pembayaran.');
    window.location = 'tenant.html';
  } catch (error) {
    console.error('Booking error:', error);
    alert(`Gagal membuat booking: ${error.message || 'Terjadi kesalahan'}`);
  }
}

// Fungsi untuk handle lihat detail kamar
function handleLihatDetail(roomId) {
  // Simpan roomId ke localStorage untuk digunakan di halaman detail
  localStorage.setItem('selectedRoomId', roomId);
  // Redirect ke halaman detail
  window.location.href = 'detail-kamar.html';
}

// Initialize page
// Initialize page
async function init() {
  await loadCurrentUser();
  await loadPublicRooms();

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      e.preventDefault();
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;

      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        window.scrollTo({
          top: targetElement.offsetTop - 80,
          behavior: 'smooth'
        });
      }
    });
  });
}

// Start when page loads
document.addEventListener('DOMContentLoaded', init);
