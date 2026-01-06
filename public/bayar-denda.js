// bayar-denda.js - Pembayaran Denda dengan Tema Tenant (Single File)

// ======================
// DOM Elements
// ======================
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');
const overlay = document.getElementById('overlay');
const menuItems = document.querySelectorAll('.menu-item');
const pageTitle = document.getElementById('page-title');
const userInfoSidebar = document.getElementById('user-info-sidebar');
const btnLogoutSidebar = document.getElementById('btn-logout-sidebar');
const loadingState = document.getElementById('loading-state');
const formDenda = document.getElementById('form-denda');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const fileInput = document.getElementById('bukti-transfer');
const filePreview = document.getElementById('file-preview');
const fileName = document.getElementById('file-name');
const customAlertSuccess = document.getElementById('custom-alert-success');
const customAlertError = document.getElementById('custom-alert-error');
const alertOverlay = document.getElementById('alert-overlay');
const alertOkBtn = document.getElementById('alert-ok-btn');
const errorOkBtn = document.getElementById('error-ok-btn');
const alertErrorMessage = document.getElementById('alert-error-message');

// ======================
// Helper Functions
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

// ======================
// Navigation Functions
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
    item.addEventListener('click', () => {
      if (window.innerWidth < 992) {
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
      }
    });
  });
}

// ======================
// Authentication Functions
// ======================

async function checkAuth() {
  try {
    const response = await fetch('/api/auth/me');
    if (!response.ok) {
      throw new Error('Not authenticated');
    }
    const user = await response.json();
    
    if (user.role !== 'penghuni') {
      throw new Error('Access denied');
    }
    
    // Update user info in sidebar
    if (userInfoSidebar) {
      userInfoSidebar.innerHTML = `
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
          <i class="fas fa-user-circle" style="font-size: 2rem;"></i>
          <div>
            <strong>${user.name}</strong><br>
            <small style="color: rgba(255,255,255,0.7);">${user.email || user.phone || ''}</small>
          </div>
        </div>
      `;
    }
    
    // Logout handling
    if (btnLogoutSidebar) {
      btnLogoutSidebar.addEventListener('click', async () => {
        if (!confirm('Yakin ingin logout?')) return;
        
        try {
          await fetch('/api/auth/logout', { method: 'POST' });
        } catch (error) {
          console.error('Logout error:', error);
        }
        window.location = 'index.html';
      });
    }
    
    return user;
  } catch (error) {
    alert('Silakan login terlebih dahulu sebagai penghuni.');
    window.location = 'index.html';
    return null;
  }
}

// ======================
// File Preview Functions
// ======================

function setupFilePreview() {
  if (fileInput && filePreview && fileName) {
    fileInput.addEventListener('change', function(e) {
      if (this.files && this.files[0]) {
        const file = this.files[0];
        fileName.textContent = file.name;
        filePreview.classList.add('active');
        
        // Validate file size (max 5MB)
        const fileSize = file.size / 1024 / 1024; // in MB
        if (fileSize > 5) {
          showAlert('error', 'Ukuran file maksimal 5MB');
          this.value = ''; // Clear file input
          filePreview.classList.remove('active');
        }
      } else {
        filePreview.classList.remove('active');
      }
    });
  }
}

// ======================
// Custom Alert Functions
// ======================

function showAlert(type, message) {
  if (type === 'success') {
    if (customAlertSuccess) {
      customAlertSuccess.classList.add('active');
    }
    if (alertOverlay) {
      alertOverlay.classList.add('active');
    }
  } else if (type === 'error') {
    if (customAlertError) {
      if (message && alertErrorMessage) {
        alertErrorMessage.textContent = message;
      }
      customAlertError.classList.add('active');
    }
    if (alertOverlay) {
      alertOverlay.classList.add('active');
    }
  }
}

function closeAlert() {
  if (customAlertSuccess) {
    customAlertSuccess.classList.remove('active');
  }
  if (customAlertError) {
    customAlertError.classList.remove('active');
  }
  if (alertOverlay) {
    alertOverlay.classList.remove('active');
  }
}

function setupAlertEvents() {
  if (alertOkBtn) {
    alertOkBtn.addEventListener('click', () => {
      closeAlert();
      window.location.href = 'tenant.html#denda';
    });
  }
  
  if (errorOkBtn) {
    errorOkBtn.addEventListener('click', closeAlert);
  }
  
  if (alertOverlay) {
    alertOverlay.addEventListener('click', closeAlert);
  }
}

// ======================
// Page Title Functions
// ======================

function updatePageTitle() {
  if (pageTitle) {
    pageTitle.textContent = 'Bayar Denda Kerusakan Fasilitas';
  }
}

// ======================
// Load Tagihan Functions
// ======================

// Get URL parameters
const params = new URLSearchParams(window.location.search);
const bookingId = params.get('bookingId');
const extendMonth = parseInt(params.get('extendMonth') || '0');

async function loadTagihan() {
  if (!bookingId) {
    showError('Booking ID tidak valid');
    return;
  }

  try {
    // Fetch penalties data
    const data = await fetchJSON('/api/tenant/penalties');
    const penalty = data.find(x => x.booking_id == bookingId);
    
    if (!penalty) {
      showError('Data denda tidak ditemukan');
      return;
    }

    // Calculate amounts
    const hargaPerBulan = penalty.harga_per_bulan || 0;
    const totalBayar = (penalty.denda || 0);

    // Update hidden inputs
    const bookingIdInput = document.getElementById('booking_id');
    const extendMonthInput = document.getElementById('extend_month');
    
    if (bookingIdInput) bookingIdInput.value = bookingId;
    if (extendMonthInput) extendMonthInput.value = extendMonth;

    // Update UI elements
    const updateElement = (id, value) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value;
    };

    updateElement('info-kamar', penalty.nama_kamar || '-');
    updateElement('info-deskripsi', penalty.deskripsi_kerusakan || '-');
    updateElement('info-denda', formatCurrency(penalty.denda || 0));
    updateElement('info-harga-bulan', formatCurrency(hargaPerBulan));
    updateElement('info-total-bayar', formatCurrency(totalBayar));

    // Hide loading, show form
    if (loadingState) loadingState.style.display = 'none';
    if (formDenda) formDenda.style.display = 'block';

  } catch (error) {
    console.error('Error loading tagihan:', error);
    showError('Gagal memuat data denda. Silakan coba lagi.');
  }
}

// Show Error State
function showError(message) {
  if (loadingState) loadingState.style.display = 'none';
  if (formDenda) formDenda.style.display = 'none';
  if (errorState) {
    errorState.style.display = 'block';
    if (errorMessage) errorMessage.textContent = message;
  }
}

// ======================
// Form Submission Functions
// ======================

function setupFormSubmission() {
  if (!formDenda) return;

  formDenda.addEventListener('submit', async e => {
    e.preventDefault();

    if (!bookingId) {
      showAlert('error', 'Booking tidak valid');
      return;
    }

    // Get submit button
    const submitBtn = formDenda.querySelector('button[type="submit"]');
    if (!submitBtn) return;

    // Disable submit button and show loading
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';
    submitBtn.disabled = true;

    try {
      const fd = new FormData(formDenda);
      
      // Add required fields if not already present
      if (!fd.has('booking_id')) {
        fd.append('booking_id', bookingId);
      }
      if (!fd.has('extend_month')) {
        fd.append('extend_month', extendMonth);
      }

      // Validate file
      if (fileInput) {
        if (!fileInput.files[0]) {
          showAlert('error', 'Silakan pilih bukti pembayaran');
          submitBtn.innerHTML = originalText;
          submitBtn.disabled = false;
          return;
        }

        // Validate file size (max 5MB)
        const fileSize = fileInput.files[0].size / 1024 / 1024; // in MB
        if (fileSize > 5) {
          showAlert('error', 'Ukuran file maksimal 5MB');
          submitBtn.innerHTML = originalText;
          submitBtn.disabled = false;
          return;
        }
      }

      // Send request
      const res = await fetch('/api/tenant/penalties/pay', {
        method: 'POST',
        body: fd
      });

      if (res.ok) {
        // Show success message
        showAlert('success');
        
      } else {
        const errorText = await res.text();
        throw new Error(errorText || 'Gagal mengirim pembayaran denda');
      }
      
    } catch (error) {
      console.error('Error submitting payment:', error);
      showAlert('error', error.message || 'Terjadi kesalahan saat mengirim pembayaran. Silakan coba lagi.');
      
    } finally {
      // Re-enable submit button
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
    }
  });
}

// ======================
// Initialization
// ======================

async function init() {
  console.log('Initializing bayar-denda page...');
  
  // Setup UI components
  setupNavigation();
  setupFilePreview();
  setupAlertEvents();
  setupFormSubmission();
  updatePageTitle();
  
  // Check authentication
  const user = await checkAuth();
  if (!user) return;
  
  console.log('User authenticated:', user.name);
  
  // Load tagihan details
  if (bookingId) {
    loadTagihan();
  } else {
    showError('Parameter booking tidak ditemukan. Silakan kembali ke halaman denda.');
  }
}

// ======================
// Event Listeners for DOM Ready
// ======================

document.addEventListener('DOMContentLoaded', init);

// ======================
// Global Functions
// ======================

// Make functions available globally if needed
window.loadTagihan = loadTagihan;
window.showError = showError;
window.showAlert = showAlert;
window.closeAlert = closeAlert;
