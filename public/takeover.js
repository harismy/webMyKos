// takeover.js - Take Over Kamar dengan Tema Tenant (Single File)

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
const formTakeover = document.getElementById('form-takeover');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const fileInput = document.getElementById('ktp-baru');
const filePreview = document.getElementById('file-preview');
const fileName = document.getElementById('file-name');
const customAlertSuccess = document.getElementById('custom-alert-success');
const customAlertError = document.getElementById('custom-alert-error');
const alertOverlay = document.getElementById('alert-overlay');
const alertOkBtn = document.getElementById('alert-ok-btn');
const errorOkBtn = document.getElementById('error-ok-btn');
const alertErrorMessage = document.getElementById('alert-error-message');
const bookingIdInput = document.getElementById('booking-id');
const kamarInfoDetails = document.getElementById('info-kamar-details');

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
      window.location.href = 'tenant.html#kamar';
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
// Load Booking Data
// ======================

// Get URL parameters
const params = new URLSearchParams(window.location.search);
const bookingId = params.get('bookingId');

async function loadBookingData() {
  if (!bookingId) {
    showError('Booking ID tidak valid');
    return;
  }

  try {
    // Fetch booking data
    const bookings = await fetchJSON('/api/tenant/bookings');
    const booking = bookings.find(b => b.id == bookingId);
    
    if (!booking) {
      showError('Data booking tidak ditemukan');
      return;
    }

    // Update hidden input
    if (bookingIdInput) {
      bookingIdInput.value = bookingId;
    }

    // Update kamar info
    if (kamarInfoDetails) {
      kamarInfoDetails.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
          <div>
            <strong>Kamar:</strong><br>
            ${booking.room_nama || '-'}
          </div>
          <div>
            <strong>Harga/Bulan:</strong><br>
            ${formatCurrency(booking.total_nominal || 0)}
          </div>
          <div>
            <strong>Status:</strong><br>
            ${booking.status === 'disetujui' ? 'Aktif' : booking.status}
          </div>
          <div>
            <strong>Berakhir:</strong><br>
            ${booking.end_date || '-'}
          </div>
        </div>
        <div style="margin-top: 15px; padding: 10px; background: #e8f4fd; border-radius: 6px; border-left: 4px solid var(--secondary-color);">
          <strong><i class="fas fa-info-circle"></i> Informasi:</strong><br>
          Kamar ini akan dialihkan ke penghuni baru setelah take over disetujui admin.
        </div>
      `;
    }

    // Hide loading, show form
    if (loadingState) loadingState.style.display = 'none';
    if (formTakeover) formTakeover.style.display = 'block';

  } catch (error) {
    console.error('Error loading booking data:', error);
    showError('Gagal memuat data booking. Silakan coba lagi.');
  }
}

// Show Error State
function showError(message) {
  if (loadingState) loadingState.style.display = 'none';
  if (formTakeover) formTakeover.style.display = 'none';
  if (errorState) {
    errorState.style.display = 'block';
    if (errorMessage) errorMessage.textContent = message;
  }
}

// ======================
// Form Submission Functions
// ======================

function setupFormSubmission() {
  if (!formTakeover) return;

  formTakeover.addEventListener('submit', async e => {
    e.preventDefault();

    if (!bookingId) {
      showAlert('error', 'Booking ID tidak valid');
      return;
    }

    // Get submit button
    const submitBtn = formTakeover.querySelector('button[type="submit"]');
    if (!submitBtn) return;

    // Disable submit button and show loading
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Mengirim...';
    submitBtn.disabled = true;

    try {
      const fd = new FormData(formTakeover);
      
      // Validate password length
      const password = document.getElementById('password').value;
      if (password.length < 6) {
        showAlert('error', 'Password minimal 6 karakter');
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
        return;
      }

      // Validate file
      if (fileInput) {
        if (!fileInput.files[0]) {
          showAlert('error', 'Silakan upload KTP penghuni baru');
          submitBtn.innerHTML = originalText;
          submitBtn.disabled = false;
          return;
        }

        // Validate file size (max 5MB)
        const fileSize = fileInput.files[0].size / 1024 / 1024; // in MB
        if (fileSize > 5) {
          showAlert('error', 'Ukuran file KTP maksimal 5MB');
          submitBtn.innerHTML = originalText;
          submitBtn.disabled = false;
          return;
        }
      }

      // Send request
      const res = await fetch(`/api/tenant/bookings/${bookingId}/takeover`, {
        method: 'POST',
        body: fd
      });

      if (res.ok) {
        const data = await res.json();
        // Show success message
        showAlert('success', data.message);
        
      } else {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Gagal mengajukan take over');
      }
      
    } catch (error) {
      console.error('Error submitting takeover:', error);
      showAlert('error', error.message || 'Terjadi kesalahan saat mengajukan take over. Silakan coba lagi.');
      
    } finally {
      // Re-enable submit button
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
    }
  });
}

// ======================
// Validation Functions
// ======================

function setupFormValidation() {
  const nameInput = document.getElementById('name');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const telpInput = document.getElementById('no_telp');

  // Real-time validation
  if (passwordInput) {
    passwordInput.addEventListener('input', function() {
      if (this.value.length < 6 && this.value.length > 0) {
        this.style.borderColor = 'var(--danger-color)';
      } else {
        this.style.borderColor = this.value ? 'var(--success-color)' : '#e0e0e0';
      }
    });
  }

  // Phone number validation
  if (telpInput) {
    telpInput.addEventListener('input', function() {
      const telpValue = this.value.replace(/\D/g, '');
      this.value = telpValue;
      
      if (telpValue.length >= 10) {
        this.style.borderColor = 'var(--success-color)';
      } else if (telpValue.length > 0) {
        this.style.borderColor = 'var(--danger-color)';
      } else {
        this.style.borderColor = '#e0e0e0';
      }
    });
  }
}

// ======================
// Initialization
// ======================

async function init() {
  console.log('Initializing takeover page...');
  
  // Setup UI components
  setupNavigation();
  setupFilePreview();
  setupAlertEvents();
  setupFormSubmission();
  setupFormValidation();
  
  // Check authentication
  const user = await checkAuth();
  if (!user) return;
  
  console.log('User authenticated:', user.name);
  
  // Load booking data
  if (bookingId) {
    loadBookingData();
  } else {
    showError('Parameter booking tidak ditemukan. Silakan kembali ke halaman kamar.');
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
window.loadBookingData = loadBookingData;
window.showError = showError;
window.showAlert = showAlert;
window.closeAlert = closeAlert;