// bayar.js - Enhanced with better UX

const userInfoSpan = document.getElementById('user-info');
const btnLogout = document.getElementById('btn-logout');
const bookingSummary = document.getElementById('booking-summary');
const formUploadBukti = document.getElementById('form-upload-bukti');
const inputBookingId = document.getElementById('input-booking-id');
const infoExtend = document.getElementById('info-extend');
const extendText = document.getElementById('extend-text');

let currentUser = null;
let currentBookingId = null;
let extendMonth = null;

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || 'Request error');
  }
  return data;
}

function getParamsFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const bookingId = params.get('bookingId');
  const extend = params.get('extend');

  return {
    bookingId: bookingId ? Number(bookingId) : null,
    extend: extend ? Number(extend) : null
  };
}

async function checkAuth() {
  try {
    currentUser = await fetchJSON('/api/auth/me');
  } catch {
    currentUser = null;
  }

  if (!currentUser) {
    alert('Silakan login terlebih dahulu.');
    window.location = 'login.html';
    return false;
  }

  if (currentUser.role !== 'penghuni') {
    alert('Halaman ini hanya untuk penghuni.');
    window.location = 'index.html';
    return false;
  }

  userInfoSpan.innerHTML = `<i class="fas fa-user-circle"></i> Login sebagai: <strong>${currentUser.name}</strong> (${currentUser.role})`;
  return true;
}

btnLogout?.addEventListener('click', async () => {
  if (!confirm('Yakin ingin logout?')) return;
  
  try {
    await fetchJSON('/api/auth/logout', { method: 'POST' });
  } catch {}
  window.location = 'index.html';
});

async function loadBookingDetail() {
  const params = getParamsFromQuery();
  currentBookingId = params.bookingId;
  extendMonth = params.extend;

  if (!currentBookingId) {
    alert('Booking ID tidak ditemukan di URL.');
    window.location = 'tenant.html';
    return;
  }

  inputBookingId.value = currentBookingId;

  // Handle perpanjangan info
  if (extendMonth && infoExtend) {
    infoExtend.style.display = 'flex';
    extendText.textContent = `Perpanjangan sewa ${extendMonth} bulan`;
  }

  try {
    const bookings = await fetchJSON('/api/tenant/bookings');
    const booking = bookings.find((x) => x.id === currentBookingId);

    if (!booking) {
      alert('Booking tidak ditemukan atau bukan milik Anda.');
      window.location = 'tenant.html';
      return;
    }

    // Format booking summary dengan styling
    bookingSummary.innerHTML = `
      <div style="margin-bottom: 10px;">
        <strong>ID Booking:</strong> ${booking.id}
      </div>
      <div style="margin-bottom: 10px;">
        <strong>Kamar:</strong> ${booking.room_nama}
      </div>
      <div style="margin-bottom: 10px;">
        <strong>Status:</strong> <span style="background-color: #fff3cd; color: #856404; padding: 3px 8px; border-radius: 4px;">${booking.status}</span>
      </div>
      <div>
        <strong>Tanggal Berakhir:</strong> ${booking.end_date || '-'}
      </div>
    `;
    
  } catch (err) {
    console.error('Error loading booking:', err);
    bookingSummary.innerHTML = '<span style="color: #dc3545;">Gagal memuat data booking. Silakan coba lagi.</span>';
  }
}

// Handle file input display
document.querySelectorAll('.file-input').forEach(input => {
  input.addEventListener('change', function() {
    const fileName = this.files[0]?.name || 'Belum ada file dipilih';
    const label = this.closest('.file-input-container').querySelector('.file-input-label span');
    if (label) {
      label.textContent = fileName;
    }
  });
});

formUploadBukti.addEventListener('submit', async (e) => {
  e.preventDefault();

  if (!currentBookingId) {
    alert('Booking ID tidak valid.');
    return;
  }

  const fd = new FormData(formUploadBukti);
  const submitBtn = formUploadBukti.querySelector('button[type="submit"]');
  const originalBtnText = submitBtn.innerHTML;

  // Disable button dan show loading
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memproses...';

  try {
    // ==========================
    // CASE: PERPANJANGAN SEWA
    // ==========================
    if (extendMonth) {
      fd.append('bulan', extendMonth);

      const res = await fetch(
        `/api/tenant/bookings/${currentBookingId}/extend`,
        {
          method: 'POST',
          body: fd
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        alert(data.message || 'Gagal mengirim perpanjangan');
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnText;
        return;
      }

      alert(data.message || 'Perpanjangan berhasil dikirim. Menunggu verifikasi admin.');
      window.location = 'tenant.html';
      return;
    }

    // ==========================
    // CASE: BAYAR SEWA AWAL
    // ==========================
    const res = await fetch(
      `/api/tenant/bookings/${currentBookingId}/pay`,
      {
        method: 'POST',
        body: fd
      }
    );

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      alert(data.message || 'Gagal mengirim pembayaran');
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
      return;
    }

    alert(data.message || 'Pembayaran berhasil dikirim. Menunggu verifikasi admin.');
    window.location = 'tenant.html';
  } catch (err) {
    console.error('Error submitting payment:', err);
    alert('Gagal kirim pembayaran: ' + (err.message || 'Terjadi kesalahan'));
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnText;
  }
});

async function init() {
  const ok = await checkAuth();
  if (!ok) return;
  await loadBookingDetail();
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', init);