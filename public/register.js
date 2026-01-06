// register.js - Dengan validasi password 6 karakter

const formRegister = document.getElementById('form-register');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');
const passwordInput = document.getElementById('password');
const passwordToggle = document.getElementById('password-toggle');
const strengthBar = document.getElementById('strength-bar');
const strengthText = document.getElementById('strength-text');
const btnRegister = formRegister.querySelector('button[type="submit"]');

// Helper function untuk fetch JSON (tetap sama)
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || 'Request error');
  }
  return data;
}

// Toggle password visibility
passwordToggle.addEventListener('click', function() {
  const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
  passwordInput.setAttribute('type', type);
  
  // Toggle icon
  const icon = this.querySelector('i');
  if (type === 'text') {
    icon.classList.remove('fa-eye');
    icon.classList.add('fa-eye-slash');
  } else {
    icon.classList.remove('fa-eye-slash');
    icon.classList.add('fa-eye');
  }
});

// Validasi password real-time
passwordInput.addEventListener('input', function() {
  const password = this.value;
  
  // Update strength indicator
  if (password.length === 0) {
    strengthBar.className = 'strength-bar';
    strengthText.textContent = 'Kekuatan password';
  } else if (password.length < 6) {
    strengthBar.className = 'strength-bar weak';
    strengthText.textContent = 'Lemah (minimal 6 karakter)';
  } else if (password.length < 8) {
    strengthBar.className = 'strength-bar medium';
    strengthText.textContent = 'Cukup';
  } else {
    strengthBar.className = 'strength-bar strong';
    strengthText.textContent = 'Kuat';
  }
  
  // Sembunyikan error jika password sudah cukup panjang
  if (password.length >= 6) {
    hideError();
  }
});

// Fungsi untuk menampilkan error
function showError(message) {
  errorText.textContent = message;
  errorMessage.style.display = 'flex';
}

// Fungsi untuk menyembunyikan error
function hideError() {
  errorMessage.style.display = 'none';
}

// Validasi form sebelum submit
function validateForm() {
  const name = document.getElementById('name').value.trim();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  
  // Reset error
  hideError();
  
  // Validasi nama
  if (!name) {
    showError('Nama tidak boleh kosong');
    document.getElementById('name').focus();
    return false;
  }
  
  // Validasi username
  if (!username) {
    showError('Username tidak boleh kosong');
    document.getElementById('username').focus();
    return false;
  }
  
  // Validasi password minimal 6 karakter
  if (password.length < 6) {
    showError('Password minimal 6 karakter');
    document.getElementById('password').focus();
    return false;
  }
  
  return true;
}

// Form submission (dengan validasi)
formRegister.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Validasi form
  if (!validateForm()) {
    return;
  }

  const fd = new FormData(formRegister);
  const payload = {
    name: fd.get('name'),
    username: fd.get('username'),
    password: fd.get('password')
  };

  // Disable button dan show loading state
  const originalText = btnRegister.innerHTML;
  btnRegister.disabled = true;
  btnRegister.innerHTML = '<i class="fas fa-spinner loading"></i> Memproses...';

  try {
    const data = await fetchJSON('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    alert(data.message || 'Registrasi berhasil! Silakan login.');
    // Setelah daftar, kembali ke halaman login
    window.location = '/login.html';
  } catch (err) {
    alert('Gagal daftar: ' + err.message);
    // Reset button state
    btnRegister.disabled = false;
    btnRegister.innerHTML = originalText;
  }
});

// Validasi real-time saat user mengetik
document.querySelectorAll('#form-register input').forEach(input => {
  input.addEventListener('input', function() {
    // Sembunyikan error saat user mulai memperbaiki
    if (this.id === 'password' && this.value.length >= 6) {
      hideError();
    }
  });
});