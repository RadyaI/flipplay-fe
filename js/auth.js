// ==========================================
// Helper State Autentikasi, Visibilitas & Route Guard
// ==========================================

function getAuthState() {
  return {
    token: localStorage.getItem('token'),
    role: localStorage.getItem('userRole'),
    name: localStorage.getItem('userName'),
    id: localStorage.getItem('userId'),
  };
}

function isLoggedIn() {
  return Boolean(localStorage.getItem('token'));
}

function toggleVisibility(el, shouldShow) {
  if (!el) return;
  const displayClasses = (el.dataset.display || '').split(' ').filter(Boolean);

  if (shouldShow) {
    el.classList.remove('hidden');
    if (displayClasses.length) el.classList.add(...displayClasses);
  } else {
    el.classList.add('hidden');
    if (displayClasses.length) el.classList.remove(...displayClasses);
  }
}

async function ensureUserId() {
  const { token, id } = getAuthState();
  if (!token) return null;
  if (id) return Number(id);

  try {
    const result = await apiFetch('/auth/me');
    const user = result?.user;
    if (user?.id !== undefined) {
      localStorage.setItem('userId', String(user.id));
      localStorage.setItem('userRole', user.role || 'user');
      localStorage.setItem('userName', user.name || 'Pengguna');
      renderNavigation();
      return Number(user.id);
    }
  } catch (_) {
    return null;
  }

  return null;
}

function requireCreatorRole() {
  const { token, role } = getAuthState();

  if (!token) {
    setFlashMessage('Silakan login terlebih dahulu untuk mengakses Creator Studio.', 'warning');
    window.location.replace('login.html');
    return false;
  }

  if (role !== 'creator') {
    setFlashMessage('Akses ditolak (403). Halaman Creator Studio hanya untuk pengguna dengan role creator.', 'error');
    window.location.replace('login.html');
    return false;
  }

  return true;
}

// Request Auth
async function loginRequest(email, password) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
  } catch (_) {
    throw new Error('Gagal terhubung ke server API. Pastikan backend Laravel berjalan.');
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.message || 'Login gagal. Periksa kembali email dan password kamu.');
    error.status = response.status;
    error.body = result;
    throw error;
  }

  localStorage.setItem('token', result.token);
  localStorage.setItem('userRole', result.user?.role || 'user');
  localStorage.setItem('userName', result.user?.name || 'Pengguna');
  if (result.user?.id !== undefined) {
    localStorage.setItem('userId', String(result.user.id));
  }

  return result;
}

async function registerRequest(name, email, password) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name, email, password }),
    });
  } catch (_) {
    throw new Error('Gagal terhubung ke server API. Pastikan backend Laravel berjalan.');
  }

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(result.message || 'Registrasi gagal.');
    error.status = response.status;
    error.body = result;
    throw error;
  }

  return result;
}

async function logout() {
  const logoutBtns = document.querySelectorAll('[data-logout-btn]');
  logoutBtns.forEach((btn) => setButtonLoading(btn, true, 'Keluar...'));

  try {
    await apiFetch('/auth/logout', {
      method: 'POST',
      skipAuthRedirect: true,
    });
  } catch (_) {
    // Tetap bersihkan token lokal meskipun token di server sudah kedaluwarsa
  } finally {
    clearAuthStorage();
    setFlashMessage('Kamu berhasil logout dari FlipPlay.', 'info');
    window.location.href = 'login.html';
  }
}

async function verifyProtectedSession() {
  const btn = document.getElementById('verify-session-btn');
  setButtonLoading(btn, true, 'Mengecek...');

  try {
    const result = await apiFetch('/auth/me');
    const user = result?.user;
    if (user) {
      localStorage.setItem('userId', String(user.id));
      localStorage.setItem('userRole', user.role || 'user');
      localStorage.setItem('userName', user.name || 'Pengguna');
      renderNavigation();
      showToast(`Sesi aktif: ${user.name} (${user.role})`, 'success');
    }
  } catch (error) {
    if (error.status !== 401) {
      showToast(error.message || 'Gagal memverifikasi sesi.', 'error');
    }
  } finally {
    setButtonLoading(btn, false);
  }
}

// Sinkronisasi Navigasi Berdasarkan Role

function renderNavigation() {
  const { token, role, name } = getAuthState();
  const loggedIn = Boolean(token);
  const isCreator = loggedIn && role === 'creator';

  const creatorMenus = document.querySelectorAll('[data-creator-menu]');
  const authMenus = document.querySelectorAll('[data-auth-menu]');
  const guestActions = document.getElementById('nav-guest-actions');
  const userActions = document.getElementById('nav-user-actions');
  const userNameEl = document.getElementById('nav-user-name');
  const userRoleEl = document.getElementById('nav-user-role');

  // Menu & tombol Creator Studio HANYA tampil untuk role creator
  creatorMenus.forEach((el) => toggleVisibility(el, isCreator));

  // Menu khusus user yang sudah login (seperti Koleksiku)
  authMenus.forEach((el) => toggleVisibility(el, loggedIn));

  toggleVisibility(guestActions, !loggedIn);
  toggleVisibility(userActions, loggedIn);

  if (loggedIn) {
    if (userNameEl) userNameEl.textContent = name || 'Pengguna';
    if (userRoleEl) {
      userRoleEl.textContent = (role || 'user').toUpperCase();
      userRoleEl.className = isCreator
        ? 'font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-2 border-fp-ink bg-fp-pink text-fp-ink'
        : 'font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-2 border-fp-ink bg-fp-blue text-fp-ink';
    }
  }
}

function bindNavigationEvents() {
  document.querySelectorAll('[data-logout-btn]').forEach((btn) => {
    if (!btn.dataset.bound) {
      btn.addEventListener('click', logout);
      btn.dataset.bound = 'true';
    }
  });

  const verifyBtn = document.getElementById('verify-session-btn');
  if (verifyBtn && !verifyBtn.dataset.bound) {
    verifyBtn.addEventListener('click', verifyProtectedSession);
    verifyBtn.dataset.bound = 'true';
  }
}

// ==========================================
// Binding Form Login & Register
// ==========================================

function initLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  consumeFlashMessage();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');

    clearFieldErrors(form);
    showFormAlert('login-alert', '');
    setButtonLoading(submitBtn, true, 'Masuk...');

    const email = form.email.value.trim();
    const password = form.password.value;

    try {
      const result = await loginRequest(email, password);
      const role = result.user?.role || 'user';
      setFlashMessage(`Selamat datang kembali, ${result.user?.name || 'Pengguna'}! (${role})`, 'success');
      window.location.href = 'index.html';
    } catch (error) {
      if (error.status === 422 && error.body?.errors) {
        showFieldErrors(form, error.body.errors);
      } else {
        showFormAlert('login-alert', error.message || 'Email atau password salah.', 'error');
      }
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

function initRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  consumeFlashMessage();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');

    clearFieldErrors(form);
    showFormAlert('register-alert', '');
    setButtonLoading(submitBtn, true, 'Mendaftar...');

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;

    try {
      await registerRequest(name, email, password);
      setFlashMessage('Registrasi berhasil! Silakan login dengan akun barumu.', 'success');
      window.location.href = 'login.html';
    } catch (error) {
      if (error.status === 422 && error.body?.errors) {
        showFieldErrors(form, error.body.errors);
      } else {
        showFormAlert('register-alert', error.message || 'Gagal mendaftar. Coba lagi.', 'error');
      }
    } finally {
      setButtonLoading(submitBtn, false);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  bindNavigationEvents();
  initLoginForm();
  initRegisterForm();
});