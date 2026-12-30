// ==========================================
// Helper Keamanan & UI Umum
// ==========================================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function setFlashMessage(text, type = 'info') {
  sessionStorage.setItem('flashMessage', JSON.stringify({ text, type }));
}

function consumeFlashMessage() {
  const raw = sessionStorage.getItem('flashMessage');
  if (!raw) return;

  sessionStorage.removeItem('flashMessage');
  try {
    const { text, type } = JSON.parse(raw);
    if (text) showToast(text, type);
  } catch (_) {
    // Abaikan jika format tidak valid
  }
}

function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-sm w-[calc(100%-2.5rem)]';
    document.body.appendChild(container);
  }

  const badgeConfig = {
    success: { cls: 'bg-fp-mint text-fp-ink', label: 'OK!' },
    error: { cls: 'bg-fp-red text-white', label: 'ERR' },
    warning: { cls: 'bg-fp-yellow text-fp-ink', label: 'WARN' },
    info: { cls: 'bg-fp-blue text-fp-ink', label: 'INFO' },
  };

  const badge = badgeConfig[type] || badgeConfig.info;

  const toast = document.createElement('div');
  toast.className = 'flex items-start gap-3 px-4 py-3 border-[3px] border-fp-ink bg-fp-paper text-fp-ink neo-shadow transition-all duration-200 translate-y-2 opacity-0';
  toast.innerHTML = `
    <span class="mt-0.5 shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-2 border-fp-ink neo-shadow-xs ${badge.cls}">
      ${badge.label}
    </span>
    <p class="text-xs sm:text-sm font-semibold leading-snug text-fp-ink flex-1">${escapeHtml(message)}</p>
    <button
      type="button"
      aria-label="Tutup"
      class="shrink-0 h-6 w-6 border-2 border-fp-ink bg-fp-cream hover:bg-fp-pink text-fp-ink font-mono text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
    >
      ✕
    </button>
  `;

  const closeToast = () => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 220);
  };

  toast.querySelector('button').addEventListener('click', closeToast);
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', 'translate-y-2');
  });

  setTimeout(closeToast, 4500);
}

function setButtonLoading(button, isLoading, loadingText = 'Memproses...') {
  if (!button) return;

  if (isLoading) {
    if (!button.dataset.originalHtml) {
      button.dataset.originalHtml = button.innerHTML;
    }
    button.disabled = true;
    button.classList.add('opacity-75', 'cursor-not-allowed');
    button.innerHTML = `
      <span class="inline-flex items-center justify-center gap-2">
        <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
        </svg>
        <span>${escapeHtml(loadingText)}</span>
      </span>
    `;
  } else {
    button.disabled = false;
    button.classList.remove('opacity-75', 'cursor-not-allowed');
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
    }
  }
}

function showFieldErrors(form, errors = {}) {
  if (!form || !errors) return;

  Object.entries(errors).forEach(([field, messages]) => {
    const errorEl = form.querySelector(`#error-${field}`);
    if (errorEl) {
      errorEl.textContent = Array.isArray(messages) ? messages[0] : String(messages);
      errorEl.classList.remove('hidden');
    }

    const inputEl = form.querySelector(`[name="${field}"]`);
    if (inputEl) {
      inputEl.classList.add('neo-input-error');
    }
  });
}

function clearFieldErrors(form) {
  if (!form) return;

  form.querySelectorAll('[id^="error-"]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });

  form.querySelectorAll('input, select, textarea').forEach((input) => {
    input.classList.remove('neo-input-error');
  });
}

function showFormAlert(containerId, message, type = 'error') {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (!message) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }

  const palette = type === 'success'
    ? 'bg-fp-mint text-fp-ink'
    : 'bg-[#ffd6d6] text-fp-ink';

  el.className = `border-[3px] border-fp-ink neo-shadow-sm px-4 py-3 text-xs sm:text-sm font-bold leading-relaxed ${palette}`;
  el.textContent = message;
  el.classList.remove('hidden');
}

// ==========================================
// Penanganan Sesi & Fungsi apiFetch Terpusat
// ==========================================

function clearAuthStorage() {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userId');
}

function handleExpiredSession(customMessage) {
  clearAuthStorage();
  setFlashMessage(
    customMessage || 'Sesi kamu telah berakhir atau token tidak valid. Silakan login kembali.',
    'error'
  );
  window.location.href = 'login.html';
}

async function apiFetch(endpoint, options = {}) {
  const { skipAuthRedirect = false, ...fetchOptions } = options;
  const token = localStorage.getItem('token');

  const headers = {
    Accept: 'application/json',
    ...fetchOptions.headers,
  };

  // Jangan set Content-Type manual jika mengirim FormData
  if (!(fetchOptions.body instanceof FormData) && fetchOptions.body) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });
  } catch (_) {
    const netError = new Error('Tidak dapat terhubung ke server API. Pastikan backend Laravel berjalan dan konfigurasi CORS sudah benar.');
    netError.status = 0;
    throw netError;
  }

  if (response.status === 401 && !skipAuthRedirect) {
    handleExpiredSession();
    const authError = new Error('Sesi berakhir, silakan login ulang.');
    authError.status = 401;
    throw authError;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const error = new Error(errorBody?.message || 'Terjadi kesalahan pada server.');
    error.status = response.status;
    error.body = errorBody;
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}