// login.js - Enhanced with better UX

const formLogin = document.getElementById('form-login');
const passwordToggle = document.getElementById('password-toggle');
const errorMessage = document.getElementById('error-message');
const successMessage = document.getElementById('success-message');
const btnLogin = document.getElementById('btn-login');
const loadingSpinner = document.getElementById('loading');
const loginText = btnLogin.querySelector('span');

// Helper function untuk fetch JSON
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
  const passwordInput = document.getElementById('password');
  const icon = this.querySelector('i');
  
  if (passwordInput.type === 'password') {
    passwordInput.type = 'text';
    icon.classList.remove('fa-eye');
    icon.classList.add('fa-eye-slash');
    this.setAttribute('aria-label', 'Sembunyikan password');
  } else {
    passwordInput.type = 'password';
    icon.classList.remove('fa-eye-slash');
    icon.classList.add('fa-eye');
    this.setAttribute('aria-label', 'Tampilkan password');
  }
});

// Forgot password functionality
document.getElementById('forgot-password').addEventListener('click', function(e) {
  e.preventDefault();
  const username = document.getElementById('username').value;
  
  if (!username) {
    showError('Masukkan username/email terlebih dahulu untuk reset password');
    document.getElementById('username').focus();
    return;
  }
  
  // Show info message (implementasi reset password bisa ditambahkan nanti)
  showSuccess('Fitur reset password akan dikirimkan ke email terdaftar');
  
  // Simulasi API call untuk reset password
  // setTimeout(() => {
  //   showSuccess('Link reset password telah dikirim ke email Anda');
  // }, 1000);
});

// Show error message
function showError(message) {
  errorMessage.querySelector('#error-text').textContent = message;
  errorMessage.classList.add('show');
  successMessage.classList.remove('show');
}

// Show success message
function showSuccess(message) {
  successMessage.querySelector('#success-text').textContent = message;
  successMessage.classList.add('show');
  errorMessage.classList.remove('show');
}

// Hide messages
function hideMessages() {
  errorMessage.classList.remove('show');
  successMessage.classList.remove('show');
}

// Form validation
function validateForm(username, password) {
  hideMessages();
  
  if (!username.trim()) {
    showError('Username tidak boleh kosong');
    document.getElementById('username').focus();
    return false;
  }
  
  if (!password.trim()) {
    showError('Password tidak boleh kosong');
    document.getElementById('password').focus();
    return false;
  }
  
  if (password.length < 6) {
    showError('Password minimal 6 karakter');
    document.getElementById('password').focus();
    return false;
  }
  
  return true;
}

// Handle form submission
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  const rememberMe = document.getElementById('remember').checked;
  
  // Validate form
  if (!validateForm(username, password)) return;
  
  // Disable button and show loading
  btnLogin.disabled = true;
  loginText.textContent = 'Memproses...';
  loadingSpinner.style.display = 'inline-block';
  
  // Prepare payload
  const payload = {
    username: username.trim(),
    password: password
  };
  
  // Add remember me if checked
  if (rememberMe) {
    payload.remember = true;
  }
  
  try {
    // Make API call
    const user = await fetchJSON('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    // Show success message
    showSuccess('Login berhasil! Mengarahkan...');
    
    // Wait a moment before redirecting
    setTimeout(() => {
      // Redirect based on role
      if (user.role === 'penghuni') {
        window.location.href = 'tenant.html';
      } else if (user.role === 'admin') {
        window.location.href = 'admin.html';
      } else if (user.role === 'keuangan') {
        window.location.href = 'finance.html';
      } else {
        // Fallback for other roles
        window.location.href = 'index.html';
      }
    }, 1000);
    
  } catch (err) {
    // Handle errors
    console.error('Login error:', err);
    
    // Show appropriate error message
    const errorMsg = err.message || 'Login gagal. Periksa username dan password Anda.';
    showError(errorMsg);
    
    // Reset button state
    btnLogin.disabled = false;
    loginText.textContent = 'Masuk';
    loadingSpinner.style.display = 'none';
    
    // Shake animation for error
    formLogin.classList.add('shake');
    setTimeout(() => {
      formLogin.classList.remove('shake');
    }, 500);
  }
});

// Enter key support
document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && !btnLogin.disabled) {
    // Trigger form submission if Enter is pressed in any input
    if (e.target.matches('input')) {
      e.preventDefault();
      formLogin.dispatchEvent(new Event('submit'));
    }
  }
});

// Auto-focus on username field when page loads
document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('username').focus();
  
  // Check if there's a redirect parameter in URL
  const urlParams = new URLSearchParams(window.location.search);
  const redirect = urlParams.get('redirect');
  
  if (redirect) {
    // Store the redirect URL for use after login
    sessionStorage.setItem('redirectAfterLogin', redirect);
  }
  
  // Check if user is already logged in
  fetchJSON('/api/auth/me')
    .then(user => {
      // User is already logged in, redirect based on role
      if (user.role === 'penghuni') {
        window.location.href = 'tenant.html';
      } else if (user.role === 'admin') {
        window.location.href = 'admin.html';
      } else if (user.role === 'keuangan') {
        window.location.href = 'finance.html';
      }
    })
    .catch(() => {
      // Not logged in, stay on login page
    });
});

// Add shake animation CSS
const style = document.createElement('style');
style.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
    20%, 40%, 60%, 80% { transform: translateX(5px); }
  }
  
  .shake {
    animation: shake 0.5s ease-in-out;
  }
`;
document.head.appendChild(style);