// main.js

const tbodyPublicRooms = document.getElementById('tbody-public-rooms');
const tbodyTenantBookings = document.getElementById('tbody-tenant-bookings');
const tbodyAdminRooms = document.getElementById('tbody-admin-rooms');
const tbodyAdminPayments = document.getElementById('tbody-admin-payments');
const financeSummary = document.getElementById('finance-summary');

const sectionPublic = document.getElementById('section-public');
const sectionAuth = document.getElementById('section-auth');
const sectionTenant = document.getElementById('section-tenant');
const sectionAdmin = document.getElementById('section-admin');
const sectionFinance = document.getElementById('section-finance');

const userInfoSpan = document.getElementById('user-info');
const btnLogout = document.getElementById('btn-logout');

const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');
const formAdminAddRoom = document.getElementById('form-admin-add-room');
const formFinanceFilter = document.getElementById('form-finance-filter');

let currentUser = null;

function showSectionAccordingToRole() {
  sectionTenant.style.display = 'none';
  sectionAdmin.style.display = 'none';
  sectionFinance.style.display = 'none';

  // public & auth selalu kelihatan
  sectionPublic.style.display = 'block';
  sectionAuth.style.display = currentUser ? 'none' : 'block';

  if (!currentUser) return;

  if (currentUser.role === 'penghuni') {
    sectionTenant.style.display = 'block';
  } else if (currentUser.role === 'admin') {
    sectionAdmin.style.display = 'block';
  } else if (currentUser.role === 'keuangan') {
    sectionFinance.style.display = 'block';
  }
}

async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    const msg = await res.text();
    console.error('Error', res.status, msg);
    throw new Error(msg);
  }
  return res.json();
}

// -------- AUTH --------
async function loadCurrentUser() {
  try {
    currentUser = await fetchJSON('/api/auth/me');
  } catch (e) {
    currentUser = null;
  }

  if (currentUser) {
    userInfoSpan.textContent = `Login sebagai: ${currentUser.name} (${currentUser.role})`;
    btnLogout.style.display = 'inline';
  } else {
    userInfoSpan.textContent = 'Belum login';
    btnLogout.style.display = 'none';
  }

  showSectionAccordingToRole();

  if (currentUser?.role === 'penghuni') {
    await loadTenantBookings();
  }
  if (currentUser?.role === 'admin') {
    await loadAdminRooms();
    await loadAdminPayments();
  }
}

// register penghuni
formRegister.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(formRegister);
  const payload = {
    name: fd.get('name'),
    username: fd.get('username'),
    password: fd.get('password')
  };

  await fetchJSON('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  formRegister.reset();
  await loadCurrentUser();
});

// login
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(formLogin);
  const payload = {
    username: fd.get('username'),
    password: fd.get('password')
  };

  await fetchJSON('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  formLogin.reset();
  await loadCurrentUser();
});

// logout
btnLogout.addEventListener('click', async () => {
  await fetchJSON('/api/auth/logout', { method: 'POST' });
  currentUser = null;
  await loadCurrentUser();
});

// -------- PUBLIC: ROOMS --------
async function loadPublicRooms() {
  const rooms = await fetchJSON('/api/public/rooms');
  tbodyPublicRooms.innerHTML = '';

  rooms.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.nama}</td>
      <td>${r.harga_per_bulan}</td>
      <td>${r.kapasitas}</td>
      <td>${r.status}</td>
      <td>
        ${
          r.status === 'tersedia'
            ? `<button data-id="${r.id}" class="btn-pilih-kamar">Pilih Kamar</button>`
            : ''
        }
      </td>
    `;
    tbodyPublicRooms.appendChild(tr);
  });

  document.querySelectorAll('.btn-pilih-kamar').forEach((btn) => {
    btn.addEventListener('click', () => handlePilihKamar(btn.getAttribute('data-id')));
  });
}

async function handlePilihKamar(roomId) {
  if (!currentUser) {
    alert('Silakan register / login sebagai penghuni dulu.');
    return;
  }
  if (currentUser.role !== 'penghuni') {
    alert('Hanya penghuni yang bisa memesan kamar.');
    return;
  }

  const bulanStr = prompt('Ingin sewa berapa bulan?');
  if (!bulanStr) return;

  const bulan = Number(bulanStr);
  if (!bulan || bulan <= 0) {
    alert('Jumlah bulan tidak valid');
    return;
  }

  await fetchJSON('/api/tenant/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomId: Number(roomId), bulan })
  });

  alert('Booking dibuat. Silakan lakukan pembayaran di dashboard penghuni.');
  await loadTenantBookings();
}

// -------- PENGHUNI: BOOKING & PAY --------
async function loadTenantBookings() {
  const bookings = await fetchJSON('/api/tenant/bookings');
  tbodyTenantBookings.innerHTML = '';

  bookings.forEach((b) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${b.id}</td>
      <td>${b.room_nama}</td>
      <td>${b.bulan}</td>
      <td>${b.total_nominal}</td>
      <td>${b.status}</td>
      <td>
        ${
          b.status === 'menunggu_pembayaran'
            ? `<button data-id="${b.id}" class="btn-bayar">Bayar</button>`
            : ''
        }
      </td>
    `;
    tbodyTenantBookings.appendChild(tr);
  });

  document.querySelectorAll('.btn-bayar').forEach((btn) => {
    btn.addEventListener('click', () => handleBayarBooking(btn.getAttribute('data-id')));
  });
}

async function handleBayarBooking(bookingId) {
  const nominalStr = prompt('Masukkan nominal yang Anda transfer:');
  if (!nominalStr) return;
  const nominal = Number(nominalStr);
  if (!nominal || nominal <= 0) {
    alert('Nominal tidak valid');
    return;
  }

  const bukti = prompt('Tuliskan keterangan bukti transfer (misal: tanggal, bank, dll):') || '';

  await fetchJSON(`/api/tenant/bookings/${bookingId}/pay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nominal, bukti_text: bukti })
  });

  alert('Bukti pembayaran terkirim. Menunggu ACC admin.');
  await loadTenantBookings();
}

// -------- ADMIN: ROOMS + PAYMENTS --------
formAdminAddRoom.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(formAdminAddRoom);
  const payload = {
    nama: fd.get('nama'),
    harga_per_bulan: fd.get('harga_per_bulan'),
    kapasitas: fd.get('kapasitas'),
    fasilitas: fd.get('fasilitas')
  };

  await fetchJSON('/api/admin/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  formAdminAddRoom.reset();
  await loadAdminRooms();
  await loadPublicRooms();
});

async function loadAdminRooms() {
  const rooms = await fetchJSON('/api/admin/rooms');
  tbodyAdminRooms.innerHTML = '';
  rooms.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.id}</td>
      <td>${r.nama}</td>
      <td>${r.harga_per_bulan}</td>
      <td>${r.kapasitas}</td>
      <td>${r.status}</td>
    `;
    tbodyAdminRooms.appendChild(tr);
  });
}

async function loadAdminPayments() {
  const payments = await fetchJSON('/api/admin/payments');
  tbodyAdminPayments.innerHTML = '';
  payments.forEach((p) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.id}</td>
      <td>${p.nama_penghuni}</td>
      <td>${p.nama_kamar}</td>
      <td>${p.nominal}</td>
      <td>${p.bukti_text}</td>
      <td>${p.status}</td>
      <td>
        ${
          p.status === 'pending'
            ? `<button data-id="${p.id}" class="btn-approve">ACC</button>`
            : ''
        }
      </td>
    `;
    tbodyAdminPayments.appendChild(tr);
  });

  document.querySelectorAll('.btn-approve').forEach((btn) => {
    btn.addEventListener('click', () => handleApprovePayment(btn.getAttribute('data-id')));
  });
}

async function handleApprovePayment(paymentId) {
  await fetchJSON(`/api/admin/payments/${paymentId}/approve`, { method: 'POST' });
  alert('Pembayaran di-ACC. Booking disetujui dan kamar jadi terisi.');
  await loadAdminPayments();
  await loadAdminRooms();
  await loadPublicRooms();
}

// -------- KEUANGAN: STATS --------
formFinanceFilter.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(formFinanceFilter);
  const year = fd.get('year');
  const month = fd.get('month');

  const params = [];
  if (year) params.push(`year=${year}`);
  if (month) params.push(`month=${month}`);
  const query = params.length ? `?${params.join('&')}` : '';

  const stats = await fetchJSON(`/api/finance/stats${query}`);
  financeSummary.textContent = `
    Total transaksi: ${stats.total_transaksi}
    | Jumlah transaksi: ${stats.jumlah_transaksi}
    | Penghuni aktif: ${stats.penghuni_aktif}
    | Penghuni tidak aktif: ${stats.penghuni_tidak_aktif}
  `;
});

// -------- INIT --------
async function init() {
  await loadPublicRooms();
  await loadCurrentUser();
}

init();
