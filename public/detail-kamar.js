// detail-kamar.js - Halaman Detail Kamar

const roomDetailContent = document.getElementById('room-detail-content');
const userInfoSpan = document.getElementById('user-info');
const imageModal = document.getElementById('image-modal');
const modalImage = imageModal.querySelector('img');
const modalTitle = imageModal.querySelector('.image-title');
const closeModalBtn = imageModal.querySelector('.close-modal');

let currentUser = null;
let currentRoom = null;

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
      <button onclick="logout()" class="logout-btn">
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
    window.location.href = 'index.html';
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

    return `<span class="room-status ${badgeClass}">${statusText}</span>`;
}

// Parse facilities
function parseFacilities(facilities) {
    if (!facilities) return '<span style="color: #666;">-</span>';

    try {
        const facArray = JSON.parse(facilities);
        if (Array.isArray(facArray)) {
            return facArray.map(f => `
        <div class="facility-item">
          <i class="fas fa-check-circle"></i>
          <span>${f}</span>
        </div>
      `).join('');
        }
    } catch (e) {
        // Jika bukan JSON, tampilkan sebagai string biasa
        return `
      <div class="facility-item">
        <i class="fas fa-check-circle"></i>
        <span>${facilities}</span>
      </div>
    `;
    }

    return '<span style="color: #666;">-</span>';
}

// Load room detail
// Load room detail
async function loadRoomDetail() {
    const roomId = localStorage.getItem('selectedRoomId');

    if (!roomId) {
        showError('Kamar tidak ditemukan. Silakan pilih kamar dari halaman utama.');
        return;
    }

    try {
        // Coba fetch dari API
        const response = await fetchJSON(`/api/public/rooms/${roomId}`);

        if (!response.success || !response.data) {
            throw new Error(response.message || 'Kamar tidak ditemukan');
        }

        currentRoom = response.data;

        // Parse photos
        const photos = currentRoom.foto_path ?
            (Array.isArray(currentRoom.foto_path) ?
                currentRoom.foto_path :
                currentRoom.foto_path.split(',').map(p => p.trim()))
            : [];

        // Render room detail
        renderRoomDetail(currentRoom, photos);

    } catch (error) {
        console.error('Error loading room detail:', error);

        // Fallback ke mock data untuk testing
        console.log('API tidak tersedia, menggunakan mock data');

        currentRoom = {
            id: roomId,
            nama: `Kamar ${roomId}`,
            deskripsi: 'Kamar nyaman dengan fasilitas lengkap',
            harga_per_bulan: 1500000,
            kapasitas: 2,
            ukuran: '3x4 m',
            tipe: 'Standard',
            min_sewa: 1,
            status: 'tersedia',
            fasilitas: JSON.stringify(['AC', 'WiFi', 'Kamar Mandi Dalam', 'Lemari', 'Meja Belajar']),
            foto_path: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600&auto=format&fit=crop',
            keterangan: 'Kamar baru direnovasi, kondisi sangat bagus'
        };

        const photos = currentRoom.foto_path ? [currentRoom.foto_path] : [];
        renderRoomDetail(currentRoom, photos);
    }
}

// Fungsi render terpisah
function renderRoomDetail(room, photos) {
    roomDetailContent.innerHTML = `
    <!-- Header Section -->
    <div class="room-detail-header">
      <div class="room-title">
        <h1>${room.nama}</h1>
        ${room.deskripsi ? `<p class="room-description">${room.deskripsi}</p>` : ''}
        <div style="margin-top: 15px;">
          ${getRoomStatusBadge(room.status)}
        </div>
      </div>
      
      <div class="room-price-badge">
        <span class="price">${formatCurrency(room.harga_per_bulan)}</span>
        <span class="period">per bulan</span>
      </div>
    </div>

    <!-- Main Grid -->
    <div class="room-detail-grid">
      <!-- Left Column: Gallery and Info -->
      <div class="left-column">
        <!-- Room Gallery -->
        <div class="room-gallery">
          <div class="main-image">
            ${photos.length > 0 ?
            `<img src="${photos[0]}" alt="${room.nama}" id="main-room-image">
               ${photos.length > 1 ? `<div class="image-counter">1/${photos.length}</div>` : ''}` :
            `<div class="no-image">
                 <div>
                   <i class="fas fa-camera"></i>
                   <p>Tidak ada foto tersedia</p>
                 </div>
               </div>`
        }
          </div>
          
          ${photos.length > 1 ? `
            <div class="thumbnail-images" id="thumbnail-container">
              ${photos.map((photo, index) => `
                <div class="thumbnail ${index === 0 ? 'active' : ''}" data-index="${index}">
                  <img src="${photo}" alt="${room.nama} - Foto ${index + 1}">
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <!-- Room Information -->
        <div class="room-info-section">
          <div class="section-title">
            <i class="fas fa-info-circle"></i>
            <h3>Informasi Kamar</h3>
          </div>
          
          <div class="info-grid">
            <div class="info-item">
              <i class="fas fa-users"></i>
              <div class="info-content">
                <h4>Kapasitas</h4>
                <p>${room.kapasitas} orang</p>
              </div>
            </div>
            
            ${room.ukuran ? `
              <div class="info-item">
                <i class="fas fa-ruler-combined"></i>
                <div class="info-content">
                  <h4>Ukuran</h4>
                  <p>${room.ukuran} m²</p>
                </div>
              </div>
            ` : ''}
            
            ${room.tipe ? `
              <div class="info-item">
                <i class="fas fa-door-closed"></i>
                <div class="info-content">
                  <h4>Tipe Kamar</h4>
                  <p>${room.tipe}</p>
                </div>
              </div>
            ` : ''}
            
            <div class="info-item">
              <i class="fas fa-calendar-alt"></i>
              <div class="info-content">
                <h4>Lama Sewa Minimum</h4>
                <p>${room.min_sewa || '1'} bulan</p>
              </div>
            </div>
          </div>
          
          <div style="margin-top: 25px;">
            <h4 style="color: var(--primary-color); margin-bottom: 15px;">
              <i class="fas fa-clipboard-list"></i> Fasilitas Kamar
            </h4>
            <div class="facilities-grid">
              ${parseFacilities(room.fasilitas)}
            </div>
          </div>
        </div>

        <!-- Additional Information -->
        ${room.keterangan ? `
          <div class="room-info-section">
            <div class="section-title">
              <i class="fas fa-sticky-note"></i>
              <h3>Keterangan Tambahan</h3>
            </div>
            <p style="color: #666; line-height: 1.6;">${room.keterangan}</p>
          </div>
        ` : ''}
      </div>

      <!-- Right Column: Action Sidebar -->
      <div class="action-sidebar">
        <div class="action-buttons">
          ${room.status === 'tersedia' ? `
            <a href="#" class="btn-action btn-book" id="btn-book-now">
              <i class="fas fa-calendar-plus"></i>
              Pesan Sekarang
            </a>
          ` : `
            <button class="btn-action btn-book" disabled style="opacity: 0.6; cursor: not-allowed;">
              <i class="fas fa-calendar-times"></i>
              Kamar Tidak Tersedia
            </button>
          `}
          
          <a href="#" class="btn-action btn-whatsapp" id="btn-contact-admin">
            <i class="fab fa-whatsapp"></i>
            Hubungi Admin via WhatsApp
          </a>
          
          <a href="index.html#rooms" class="btn-action btn-back">
            <i class="fas fa-search"></i>
            Lihat Kamar Lainnya
          </a>
        </div>
        
        <div class="admin-info">
          <h4>
            <i class="fas fa-headset"></i>
            Butuh Bantuan?
          </h4>
          <p>Hubungi admin kami untuk informasi lebih lanjut</p>
          
          <div class="admin-contact">
            <div class="contact-item">
              <i class="fas fa-phone"></i>
              <span>(021) 1234-5678</span>
            </div>
            <div class="contact-item">
              <i class="fas fa-envelope"></i>
              <span>support@mykos.id</span>
            </div>
            <div class="contact-item">
              <i class="fas fa-clock"></i>
              <span>08:00 - 17:00 (Senin-Jumat)</span>
            </div>
          </div>
        </div>
        
        <div class="booking-terms">
          <h5><i class="fas fa-file-contract"></i> Syarat & Ketentuan</h5>
          <ul style="color: #666; font-size: 0.9rem; padding-left: 20px; margin-top: 10px;">
          <li>Sudah memiliki akun, jika belum silahkan daftar terlebih dahulu</li>
            <li>Minimal sewa ${room.min_sewa || '1'} bulan</li>
            <li>Pembayaran sebelum tanggal 5 setiap bulan</li>
          </ul>
        </div>
      </div>
    </div>
  `;

    // Initialize event listeners
    initEventListeners();
}

// Initialize event listeners
function initEventListeners() {
    // Thumbnail click handler
    const thumbnails = document.querySelectorAll('.thumbnail');
    thumbnails.forEach(thumb => {
        thumb.addEventListener('click', () => {
            const index = thumb.getAttribute('data-index');
            const mainImage = document.getElementById('main-room-image');
            const imageCounter = document.querySelector('.image-counter');

            if (mainImage && imageCounter) {
                const photos = currentRoom.foto_path.split(',').map(p => p.trim());
                mainImage.src = photos[index];
                imageCounter.textContent = `${parseInt(index) + 1}/${photos.length}`;

                // Update active thumbnail
                thumbnails.forEach(t => t.classList.remove('active'));
                thumb.classList.add('active');
            }
        });
    });

    // Image modal
    const mainImage = document.getElementById('main-room-image');
    if (mainImage) {
        mainImage.addEventListener('click', () => {
            openImageModal(mainImage.src, currentRoom.nama);
        });
    }

    // Book Now button
    const bookNowBtn = document.getElementById('btn-book-now');
    if (bookNowBtn) {
        bookNowBtn.addEventListener('click', handleBookNow);
    }

    // Contact Admin button
    const contactAdminBtn = document.getElementById('btn-contact-admin');
    if (contactAdminBtn) {
        contactAdminBtn.addEventListener('click', handleContactAdmin);
    }

    // Modal close button
    closeModalBtn.addEventListener('click', () => {
        imageModal.classList.remove('active');
    });

    // Close modal when clicking outside
    imageModal.addEventListener('click', (e) => {
        if (e.target === imageModal) {
            imageModal.classList.remove('active');
        }
    });
}

// Show error message
function showError(message) {
    roomDetailContent.innerHTML = `
    <div class="error-state">
      <i class="fas fa-exclamation-triangle"></i>
      <h3>Terjadi Kesalahan</h3>
      <p>${message}</p>
      <a href="index.html" class="btn-action btn-back" style="margin-top: 20px;">
        <i class="fas fa-arrow-left"></i> Kembali ke Beranda
      </a>
    </div>
  `;
}

// Open image modal
function openImageModal(src, title) {
    modalImage.src = src;
    modalTitle.textContent = title;
    imageModal.classList.add('active');
}

// Handle Book Now button
function handleBookNow(e) {
    e.preventDefault();

    if (!currentUser) {
        // Redirect to login with return URL
        localStorage.setItem('returnUrl', `detail-kamar.html?room=${currentRoom.id}`);
        window.location.href = 'login.html';
        return;
    }

    if (currentUser.role !== 'penghuni') {
        alert('Hanya akun penghuni yang bisa memesan kamar.');
        return;
    }

    // Ask for rental duration
    const bulanStr = prompt(`Ingin sewa berapa bulan? (Minimal ${currentRoom.min_sewa || '1'} bulan)`);
    if (!bulanStr) return;

    const bulan = Number(bulanStr);
    const minSewa = Number(currentRoom.min_sewa) || 1;

    if (!bulan || bulan < minSewa || !Number.isInteger(bulan)) {
        alert(`Jumlah bulan tidak valid. Minimal ${minSewa} bulan.`);
        return;
    }

    // Create booking
    createBooking(bulan);
}

// Create booking
async function createBooking(bulan) {
    try {
        const response = await fetchJSON('/api/tenant/bookings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                roomId: Number(currentRoom.id),
                bulan: bulan
            })
        });

        showSuccessMessage('Booking berhasil dibuat! Anda akan diarahkan ke dashboard untuk pembayaran.');

        // Redirect after 2 seconds
        setTimeout(() => {
            window.location.href = 'tenant.html';
        }, 2000);

    } catch (error) {
        console.error('Booking error:', error);
        alert(`Gagal membuat booking: ${error.message || 'Terjadi kesalahan'}`);
    }
}

// Handle Contact Admin button
function handleContactAdmin(e) {
    e.preventDefault();

    const phoneNumber = '6289612745096'; // Ganti dengan nomor WhatsApp admin
    const roomName = encodeURIComponent(currentRoom.nama);
    const roomPrice = formatCurrency(currentRoom.harga_per_bulan);
    const roomSize = currentRoom.ukuran || '3x4';
    const roomCapacity = currentRoom.kapasitas;

    const message = `Halo admin MyKos, saya tertarik dengan kamar berikut:
  
> *${roomName}*
> Harga: ${roomPrice}/bulan
> Ukuran: ${roomSize} m²
> Kapasitas: ${roomCapacity} orang

Bisa minta informasi lebih detail tentang kamar ini?`;

    const whatsappURL = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
    window.open(whatsappURL, '_blank');
}

// Show success message
function showSuccessMessage(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message active';
    successDiv.innerHTML = `
    <i class="fas fa-check-circle"></i>
    <span>${message}</span>
  `;

    roomDetailContent.insertBefore(successDiv, roomDetailContent.firstChild);

    // Remove after 5 seconds
    setTimeout(() => {
        successDiv.remove();
    }, 5000);
}

// Initialize page
async function init() {
    await loadCurrentUser();
    await loadRoomDetail();
}

// Start when page loads
document.addEventListener('DOMContentLoaded', init);