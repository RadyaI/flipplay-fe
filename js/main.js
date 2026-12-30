let activeTab = 'catalog';
let currentPage = 1;
let currentSearch = '';
let currentTypeFilter = 'all';
let loadedMediaList = [];
let collectionList = [];
let collectionIdSet = new Set();
let activeModalMedia = null;
let heroCollageSeeded = false;
let searchDebounceTimer = null;

// Variasi aksen & kemiringan khas zine/scrapbook (tetap statis agar terdeteksi Tailwind CLI)
const CARD_ACCENTS = [
  'bg-fp-yellow',
  'bg-fp-pink',
  'bg-fp-blue',
  'bg-fp-mint',
  'bg-fp-lavender',
  'bg-fp-orange',
];

const CARD_TILTS = [
  'md:-rotate-1',
  'md:rotate-1',
  'md:rotate-0',
  'md:-rotate-1',
];

const POLAROID_SLOTS = [
  {
    frameClass: 'bg-fp-paper -rotate-3 sm:-rotate-6 z-10',
    tapeHtml: '<span class="washi-tape bg-fp-pink/90 -top-2.5 left-1/2 -translate-x-1/2 rotate-1"></span>',
    labelBg: 'bg-fp-yellow',
  },
  {
    frameClass: 'bg-fp-pink rotate-3 sm:rotate-5 mt-3 sm:mt-4 z-10',
    tapeHtml: '',
    labelBg: 'bg-fp-paper',
  },
  {
    frameClass: 'bg-fp-blue rotate-2 sm:rotate-3 -mt-3 sm:-mt-5 z-20',
    tapeHtml: '<span class="washi-tape bg-fp-lavender/90 -top-3 left-3 -rotate-30"></span>',
    labelBg: 'bg-fp-paper',
  },
  {
    frameClass: 'bg-fp-mint -rotate-2 sm:-rotate-3 -mt-4 sm:-mt-6 z-30',
    tapeHtml: '<span class="washi-tape bg-fp-yellow/90 -top-2.5 right-4 rotate-6"></span>',
    labelBg: 'bg-fp-paper',
  },
];

// ==========================================
// Helper Render Bersama
// ==========================================

function formatMediaDuration(media) {
  if (media.type === 'series') {
    return media.total_episodes ? `${media.total_episodes} EPS` : 'SERIES';
  }
  return media.duration_minutes ? `${media.duration_minutes} MIN` : 'MOVIE';
}

function renderThumbnailHtml(media, extraClass = '') {
  if (media.thumbnail_url) {
    return `
      <img
        src="${escapeHtml(media.thumbnail_url)}"
        alt="${escapeHtml(media.title)}"
        loading="lazy"
        class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105 ${extraClass}"
      />
    `;
  }

  return `
    <div class="w-full h-full flex flex-col items-center justify-center bg-halftone-cream text-fp-ink p-4 text-center">
      <div class="w-11 h-11 mb-2 border-[2.5px] border-fp-ink bg-fp-yellow neo-shadow-xs flex items-center justify-center">
        <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5v10.5H3.75V6.75zm4.5 0v10.5m7.5-10.5v10.5M3.75 12h16.5" />
        </svg>
      </div>
      <span class="font-mono text-[10px] font-bold uppercase tracking-widest bg-fp-paper border-2 border-fp-ink px-2 py-0.5">
        NO COVER
      </span>
    </div>
  `;
}

function renderSkeletonCards(containerId, count = 8) {
  const grid = document.getElementById(containerId);
  if (!grid) return;

  grid.innerHTML = Array.from({ length: count })
    .map(
      (_, index) => `
      <div class="neo-card overflow-hidden ${CARD_TILTS[index % CARD_TILTS.length]}">
        <div class="h-8 border-b-[3px] border-fp-ink ${CARD_ACCENTS[index % CARD_ACCENTS.length]} px-3 flex items-center justify-between">
          <div class="h-3 w-14 bg-fp-paper border-2 border-fp-ink"></div>
          <div class="h-3 w-10 bg-fp-paper border-2 border-fp-ink"></div>
        </div>
        <div class="aspect-[16/10] border-b-[3px] border-fp-ink neo-skeleton"></div>
        <div class="p-4 space-y-3">
          <div class="h-5 w-4/5 border-2 border-fp-ink neo-skeleton"></div>
          <div class="h-3.5 w-1/2 border-2 border-fp-ink neo-skeleton"></div>
          <div class="pt-3 border-t-2 border-dashed border-fp-ink/30 flex items-center justify-between">
            <div class="h-4 w-12 border-2 border-fp-ink neo-skeleton"></div>
            <div class="h-7 w-24 border-2 border-fp-ink neo-skeleton"></div>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

// Mengisi 4 frame Polaroid kolase di Hero pakai thumbnail asli dari API
function renderHeroCollage() {
  const container = document.getElementById('hero-polaroid-collage');
  if (!container || heroCollageSeeded || loadedMediaList.length === 0) return;

  const withThumb = loadedMediaList.filter((m) => m.thumbnail_url);
  const withoutThumb = loadedMediaList.filter((m) => !m.thumbnail_url);
  const showcase = [...withThumb, ...withoutThumb].slice(0, 4);

  if (showcase.length === 0) return;
  heroCollageSeeded = true;

  container.innerHTML = showcase
    .map((media, idx) => {
      const slot = POLAROID_SLOTS[idx % POLAROID_SLOTS.length];
      return `
        <button
          type="button"
          data-collage-media-id="${media.id}"
          class="polaroid-frame relative text-left cursor-pointer hover:rotate-0 hover:scale-[1.03] transition-transform ${slot.frameClass}"
        >
          ${slot.tapeHtml}
          <div class="aspect-[4/3] w-full overflow-hidden border-[2.5px] border-fp-ink bg-fp-cream">
            ${renderThumbnailHtml(media)}
          </div>
          <div class="mt-2 px-1 flex items-center justify-between gap-2">
            <span class="font-display font-extrabold text-[11px] uppercase tracking-tight text-fp-ink truncate">
              ${escapeHtml(media.title)}
            </span>
            <span class="font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 border-[1.5px] border-fp-ink shrink-0 ${slot.labelBg}">
              ${escapeHtml(media.type)}
            </span>
          </div>
        </button>
      `;
    })
    .join('');

  container.querySelectorAll('[data-collage-media-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.collageMediaId);
      const selected = showcase.find((m) => m.id === id);
      if (selected) openMediaModal(selected);
    });
  });
}

// ==========================================
// Tab Switcher: Katalog vs Koleksiku
// ==========================================

function switchTab(tab) {
  if (tab === 'collection' && !isLoggedIn()) {
    setFlashMessage('Silakan login terlebih dahulu untuk membuka Koleksiku.', 'warning');
    window.location.href = 'login.html';
    return;
  }

  activeTab = tab;

  const catalogSection = document.getElementById('catalog-section');
  const collectionSection = document.getElementById('collection-section');
  const catalogControls = document.getElementById('catalog-controls');

  if (tab === 'collection') {
    catalogSection?.classList.add('hidden');
    catalogControls?.classList.add('hidden');
    collectionSection?.classList.remove('hidden');
    loadCollection(true);
  } else {
    collectionSection?.classList.add('hidden');
    catalogSection?.classList.remove('hidden');
    catalogControls?.classList.remove('hidden');
  }

  // Hanya ubah class visual tanpa menyentuh hidden/inline-flex milik auth.js
  document.querySelectorAll('[data-tab-switch]').forEach((btn) => {
    const isActive = btn.dataset.tabSwitch === tab;
    if (btn.dataset.tabStyle === 'nav') {
      btn.classList.toggle('bg-fp-yellow', isActive);
      btn.classList.toggle('border-fp-ink', isActive);
      btn.classList.toggle('neo-shadow-xs', isActive);
      btn.classList.toggle('bg-transparent', !isActive);
      btn.classList.toggle('border-transparent', !isActive);
    } else {
      btn.classList.toggle('bg-fp-pink', isActive);
      btn.classList.toggle('bg-fp-paper', !isActive);
    }
  });
}

// ==========================================
// Katalog Publik (GET /api/media)
// ==========================================

function renderMediaCards() {
  const grid = document.getElementById('media-grid');
  const emptyState = document.getElementById('media-empty-state');
  if (!grid) return;

  const filtered = currentTypeFilter === 'all'
    ? loadedMediaList
    : loadedMediaList.filter((item) => item.type === currentTypeFilter);

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyState?.classList.remove('hidden');
    return;
  }

  emptyState?.classList.add('hidden');

  grid.innerHTML = filtered
    .map((media, index) => {
      const isSeries = media.type === 'series';
      const inCollection = collectionIdSet.has(media.id);
      const accentBar = CARD_ACCENTS[index % CARD_ACCENTS.length];
      const tiltClass = CARD_TILTS[index % CARD_TILTS.length];
      const indexStamp = `NO.${String(media.id).padStart(2, '0')}`;

      const typeBadgeClass = isSeries ? 'bg-fp-yellow' : 'bg-fp-blue';
      const collectionBtnClass = inCollection
        ? 'bg-fp-mint hover:bg-fp-yellow text-fp-ink'
        : 'bg-fp-yellow hover:bg-fp-pink text-fp-ink';

      return `
        <article
          data-media-id="${media.id}"
          class="group cursor-pointer neo-card neo-card-hover ${tiltClass} hover:rotate-0 flex flex-col overflow-hidden"
        >
          <!-- Comic Header Strip -->
          <div class="flex items-center justify-between px-3 py-1.5 border-b-[3px] border-fp-ink ${accentBar}">
            <span class="font-mono text-[10px] font-bold uppercase tracking-wider text-fp-ink">
              ${escapeHtml(indexStamp)}
            </span>
            <span class="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-2 border-fp-ink bg-fp-paper text-fp-ink">
              ${escapeHtml(media.type)}
            </span>
          </div>

          <!-- Thumbnail Box -->
          <div class="relative aspect-[16/10] bg-fp-cream border-b-[3px] border-fp-ink overflow-hidden p-1.5">
            <div class="relative w-full h-full border-2 border-fp-ink overflow-hidden bg-fp-paper">
              ${renderThumbnailHtml(media)}
              <span class="absolute top-2 left-2 font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-2 border-fp-ink neo-shadow-xs -rotate-2 ${typeBadgeClass} text-fp-ink">
                ${escapeHtml(media.type)}
              </span>
              <span class="absolute bottom-2 right-2 font-mono text-[10px] font-bold px-2 py-0.5 bg-fp-ink text-fp-cream border-2 border-fp-ink">
                ${escapeHtml(formatMediaDuration(media))}
              </span>
            </div>
          </div>

          <!-- Content -->
          <div class="p-4 flex flex-col flex-1 justify-between gap-3 bg-fp-paper">
            <div>
              <h3 class="font-display font-extrabold text-lg leading-tight text-fp-ink group-hover:underline decoration-[3px] decoration-fp-pink underline-offset-2 line-clamp-1">
                ${escapeHtml(media.title)}
              </h3>
              <p class="font-body text-xs font-medium text-fp-muted mt-1.5 line-clamp-1">
                ${escapeHtml(media.genre)}
              </p>
            </div>

            <div class="flex items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-fp-ink/30">
              <span class="font-mono text-xs font-bold px-2 py-0.5 border-2 border-fp-ink bg-fp-cream text-fp-ink">
                ${escapeHtml(media.release_year)}
              </span>

              <button
                type="button"
                data-collection-action="${inCollection ? 'open' : 'add'}"
                data-media-id="${media.id}"
                class="neo-btn-sm px-3 py-1.5 text-[11px] uppercase ${collectionBtnClass}"
              >
                ${inCollection ? '✓ Koleksi' : '+ Koleksi'}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('article[data-media-id]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = Number(card.dataset.mediaId);
      const selected = loadedMediaList.find((m) => m.id === id);
      if (selected) openMediaModal(selected);
    });
  });

  grid.querySelectorAll('button[data-collection-action]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mediaId = Number(btn.dataset.mediaId);
      if (btn.dataset.collectionAction === 'open') {
        switchTab('collection');
      } else {
        addToCollection(mediaId, btn);
      }
    });
  });
}

function renderPagination(meta) {
  const paginationEl = document.getElementById('pagination');
  if (!paginationEl) return;

  paginationEl.innerHTML = '';
  if (!meta || meta.last_page <= 1) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'inline-flex flex-wrap items-center justify-center gap-3 bg-fp-paper border-[3px] border-fp-ink neo-shadow p-2';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.textContent = '← PREV';
  prevBtn.disabled = meta.current_page <= 1;
  prevBtn.className = `neo-btn-sm px-4 py-2 text-xs uppercase ${
    meta.current_page <= 1
      ? 'bg-fp-cream text-fp-muted'
      : 'bg-fp-yellow hover:bg-fp-pink text-fp-ink'
  }`;
  prevBtn.addEventListener('click', () => loadMedia(meta.current_page - 1));

  const info = document.createElement('span');
  info.className = 'font-mono text-xs font-bold text-fp-ink px-3 py-1.5 border-2 border-fp-ink bg-fp-cream';
  info.textContent = `HAL ${meta.current_page} / ${meta.last_page}`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.textContent = 'NEXT →';
  nextBtn.disabled = meta.current_page >= meta.last_page;
  nextBtn.className = `neo-btn-sm px-4 py-2 text-xs uppercase ${
    meta.current_page >= meta.last_page
      ? 'bg-fp-cream text-fp-muted'
      : 'bg-fp-yellow hover:bg-fp-pink text-fp-ink'
  }`;
  nextBtn.addEventListener('click', () => loadMedia(meta.current_page + 1));

  wrapper.append(prevBtn, info, nextBtn);
  paginationEl.appendChild(wrapper);
}

async function loadMedia(page = 1) {
  currentPage = page;

  const statusEl = document.getElementById('catalog-status');
  const errorBox = document.getElementById('media-error-state');
  const errorMsg = document.getElementById('media-error-message');
  const emptyState = document.getElementById('media-empty-state');
  const totalCountEl = document.getElementById('catalog-total');

  errorBox?.classList.add('hidden');
  emptyState?.classList.add('hidden');
  if (statusEl) statusEl.textContent = 'MEMUAT KATALOG FLIPPLAY...';
  renderSkeletonCards('media-grid', 8);

  const params = new URLSearchParams({ page: String(page) });
  if (currentSearch.trim()) {
    params.set('search', currentSearch.trim());
  }

  try {
    const result = await apiFetch(`/media?${params.toString()}`);
    loadedMediaList = Array.isArray(result?.data) ? result.data : [];

    if (statusEl) statusEl.textContent = '';

    const total = result?.meta?.total ?? loadedMediaList.length;
    if (totalCountEl) {
      totalCountEl.textContent = String(total);
    }
    document.querySelectorAll('[data-catalog-total-label]').forEach((el) => {
      el.textContent = `${total} JUDUL`;
    });

    if (!currentSearch.trim() && page === 1) {
      renderHeroCollage();
    }

    renderMediaCards();
    renderPagination(result?.meta);
  } catch (error) {
    const grid = document.getElementById('media-grid');
    if (grid) grid.innerHTML = '';
    if (statusEl) statusEl.textContent = '';
    if (errorMsg) errorMsg.textContent = error.message || 'Gagal memuat katalog media.';
    errorBox?.classList.remove('hidden');
  }
}

// ==========================================
// Fitur Koleksiku (/api/users/{user}/collection)
// ==========================================

function updateCollectionCounters() {
  document.querySelectorAll('[data-collection-count]').forEach((el) => {
    el.textContent = String(collectionList.length);
  });
}

async function loadCollection(showSkeleton = false) {
  if (!isLoggedIn()) return;

  const errorBox = document.getElementById('collection-error-state');
  const errorText = document.getElementById('collection-error-message');
  const emptyBox = document.getElementById('collection-empty-state');

  errorBox?.classList.add('hidden');
  emptyBox?.classList.add('hidden');

  if (showSkeleton) {
    renderSkeletonCards('collection-grid', 4);
  }

  const userId = await ensureUserId();
  if (!userId) return;

  try {
    const result = await apiFetch(`/users/${userId}/collection`);
    collectionList = Array.isArray(result?.data) ? result.data : [];
    collectionIdSet = new Set(collectionList.map((item) => item.id));

    updateCollectionCounters();
    renderCollectionCards();

    // Sinkronkan status tombol "+ Koleksi" di katalog dan modal detail
    if (loadedMediaList.length > 0) renderMediaCards();
    if (activeModalMedia) syncModalCollectionButton(activeModalMedia);
  } catch (error) {
    if (error.status === 401) return;

    const grid = document.getElementById('collection-grid');
    if (grid) grid.innerHTML = '';
    if (errorText) {
      errorText.textContent = error.status === 403
        ? 'Akses ditolak (403). Kamu tidak memiliki izin membuka koleksi ini.'
        : (error.message || 'Gagal memuat koleksi.');
    }
    errorBox?.classList.remove('hidden');
  }
}

function renderCollectionCards() {
  const grid = document.getElementById('collection-grid');
  const emptyBox = document.getElementById('collection-empty-state');
  if (!grid) return;

  if (collectionList.length === 0) {
    grid.innerHTML = '';
    emptyBox?.classList.remove('hidden');
    return;
  }

  emptyBox?.classList.add('hidden');

  grid.innerHTML = collectionList
    .map((media, index) => {
      const isSeries = media.type === 'series';
      const watched = Number(media.watched_episodes ?? 0);
      const total = Number(media.total_episodes ?? 0);
      const percent = total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : 0;
      const accentBar = CARD_ACCENTS[(index + 1) % CARD_ACCENTS.length];
      const barColor = percent >= 100 ? 'bg-fp-mint' : 'bg-fp-yellow';

      const progressBlock = isSeries
        ? `
          <div class="mt-4 pt-4 border-t-2 border-dashed border-fp-ink/35">
            <div class="flex items-center justify-between gap-2 text-xs mb-2">
              <span class="font-mono font-bold uppercase text-fp-ink">PROGRESS</span>
              <span class="font-mono font-bold text-[11px] px-2 py-0.5 border-2 border-fp-ink ${percent >= 100 ? 'bg-fp-mint' : 'bg-fp-yellow'} text-fp-ink">
                ${watched}/${total || '?'} EPS (${percent}%)
              </span>
            </div>

            <div class="h-4 w-full bg-fp-cream border-[2.5px] border-fp-ink overflow-hidden mb-3">
              <div class="h-full ${barColor} bg-stripe-progress border-r-2 border-fp-ink transition-all duration-300" style="width: ${percent}%"></div>
            </div>

            <form data-progress-form data-media-id="${media.id}" novalidate class="flex items-center gap-2">
              <button
                type="button"
                data-step-delta="-1"
                aria-label="Kurangi episode"
                class="neo-btn-sm h-9 w-9 shrink-0 bg-fp-cream hover:bg-fp-pink text-fp-ink font-mono text-base flex items-center justify-center"
              >
                −
              </button>
              <input
                type="number"
                name="watched_episodes"
                value="${watched}"
                min="0"
                class="neo-input text-center font-mono font-bold text-xs py-1.5 px-2 h-9"
              />
              <button
                type="button"
                data-step-delta="1"
                aria-label="Tambah episode"
                class="neo-btn-sm h-9 w-9 shrink-0 bg-fp-cream hover:bg-fp-mint text-fp-ink font-mono text-base flex items-center justify-center"
              >
                +
              </button>
              <button
                type="submit"
                class="neo-btn-sm px-3.5 h-9 shrink-0 bg-fp-yellow hover:bg-fp-pink text-fp-ink text-xs uppercase"
              >
                Simpan
              </button>
            </form>
            <p id="collection-error-${media.id}" class="hidden font-mono text-xs font-bold text-fp-red mt-2 bg-[#fff2f2] border-2 border-fp-red px-2.5 py-1.5"></p>
          </div>
        `
        : `
          <div class="mt-4 pt-4 border-t-2 border-dashed border-fp-ink/35 flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-fp-muted">Movie (${escapeHtml(formatMediaDuration(media))})</span>
            <span class="font-mono text-[10px] font-bold uppercase px-2 py-0.5 bg-fp-blue border-2 border-fp-ink text-fp-ink">
              NO EPISODE
            </span>
          </div>
        `;

      return `
        <article class="group neo-card flex flex-col justify-between overflow-hidden">
          <div>
            <!-- Header Strip -->
            <div class="flex items-center justify-between px-3 py-1.5 border-b-[3px] border-fp-ink ${accentBar}">
              <span class="font-mono text-[10px] font-bold uppercase tracking-wider text-fp-ink">
                ${escapeHtml(media.type)}
              </span>
              <span class="font-mono text-[10px] font-bold px-2 py-0.5 bg-fp-paper border-2 border-fp-ink text-fp-ink">
                ${escapeHtml(media.release_year)}
              </span>
            </div>

            <div class="relative aspect-[16/9] bg-fp-cream border-b-[3px] border-fp-ink overflow-hidden p-1.5">
              <div class="w-full h-full border-2 border-fp-ink overflow-hidden bg-fp-paper">
                ${renderThumbnailHtml(media)}
              </div>
            </div>

            <div class="p-4 bg-fp-paper">
              <h3 class="font-display font-extrabold text-lg text-fp-ink line-clamp-1">${escapeHtml(media.title)}</h3>
              <p class="text-xs font-medium text-fp-muted mt-1 line-clamp-1">${escapeHtml(media.genre)}</p>
              ${progressBlock}
            </div>
          </div>

          <div class="px-4 pb-4 bg-fp-paper">
            <button
              type="button"
              data-remove-collection="${media.id}"
              class="neo-btn-sm w-full py-2.5 text-xs uppercase bg-fp-red hover:bg-fp-ink text-white"
            >
              Hapus dari Koleksi
            </button>
          </div>
        </article>
      `;
    })
    .join('');

  // Stepper - / + untuk input episode
  grid.querySelectorAll('form[data-progress-form]').forEach((form) => {
    const mediaId = Number(form.dataset.mediaId);
    const input = form.querySelector('input[name="watched_episodes"]');
    const submitBtn = form.querySelector('button[type="submit"]');

    form.querySelectorAll('[data-step-delta]').forEach((stepBtn) => {
      stepBtn.addEventListener('click', () => {
        const delta = Number(stepBtn.dataset.stepDelta);
        const current = Number(input.value || 0);
        input.value = String(Math.max(0, current + delta));
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      updateWatchProgress(mediaId, input.value, submitBtn);
    });
  });

  // Tombol hapus dari koleksi
  grid.querySelectorAll('[data-remove-collection]').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeFromCollection(Number(btn.dataset.removeCollection), btn);
    });
  });
}

async function addToCollection(mediaId, buttonEl) {
  if (!isLoggedIn()) {
    setFlashMessage('Silakan login terlebih dahulu untuk menyimpan konten ke koleksi.', 'warning');
    window.location.href = 'login.html';
    return;
  }

  const userId = await ensureUserId();
  if (!userId) return;

  setButtonLoading(buttonEl, true, 'Menyimpan...');

  try {
    const result = await apiFetch(`/users/${userId}/collection`, {
      method: 'POST',
      body: JSON.stringify({ media_id: mediaId }),
    });

    showToast(result?.message || 'Media berhasil ditambahkan ke koleksi.', 'success');
    await loadCollection(false);
  } catch (error) {
    if (error.status === 401) return;

    if (error.status === 409) {
      showToast(error.message || 'Media sudah ada di koleksi.', 'warning');
      await loadCollection(false);
    } else if (error.status === 403) {
      showToast('Akses ditolak (403). Tidak dapat mengubah koleksi pengguna lain.', 'error');
    } else {
      showToast(error.message || 'Gagal menambahkan ke koleksi.', 'error');
    }
  } finally {
    setButtonLoading(buttonEl, false);
  }
}

async function removeFromCollection(mediaId, buttonEl) {
  const userId = await ensureUserId();
  if (!userId) return;

  setButtonLoading(buttonEl, true, 'Menghapus...');

  try {
    const result = await apiFetch(`/users/${userId}/collection/${mediaId}`, {
      method: 'DELETE',
    });

    showToast(result?.message || 'Media berhasil dihapus dari koleksi.', 'info');
    await loadCollection(false);
  } catch (error) {
    if (error.status === 401) return;

    if (error.status === 404) {
      showToast('Media tidak ada di koleksi.', 'warning');
      await loadCollection(false);
    } else if (error.status === 403) {
      showToast('Akses ditolak (403). Kamu tidak punya izin menghapus koleksi ini.', 'error');
    } else {
      showToast(error.message || 'Gagal menghapus dari koleksi.', 'error');
    }
  } finally {
    setButtonLoading(buttonEl, false);
  }
}

async function updateWatchProgress(mediaId, rawValue, submitBtn) {
  const userId = await ensureUserId();
  if (!userId) return;

  const errorEl = document.getElementById(`collection-error-${mediaId}`);
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }

  setButtonLoading(submitBtn, true, '...');

  try {
    const payload = rawValue === '' ? {} : { watched_episodes: Number(rawValue) };
    const result = await apiFetch(`/users/${userId}/collection/${mediaId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    showToast(result?.message || 'Progress nonton diperbarui.', 'success');
    await loadCollection(false);
  } catch (error) {
    if (error.status === 401) return;

    const msg = error.body?.errors?.watched_episodes?.[0] || error.message || 'Gagal memperbarui progress.';
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.classList.remove('hidden');
    }
    showToast(msg, 'error');
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

// ==========================================
// Modal Detail Media
// ==========================================

function syncModalCollectionButton(media) {
  const btn = document.getElementById('modal-collection-btn');
  if (!btn || !media) return;

  const inCollection = collectionIdSet.has(media.id);
  delete btn.dataset.originalHtml;

  if (inCollection) {
    btn.textContent = 'Hapus dari Koleksi';
    btn.className = 'neo-btn-sm px-4 py-2.5 text-xs uppercase bg-fp-red hover:bg-fp-ink text-white';
    btn.dataset.mode = 'remove';
  } else {
    btn.textContent = '+ Tambah ke Koleksi';
    btn.className = 'neo-btn-sm px-4 py-2.5 text-xs uppercase bg-fp-pink hover:bg-fp-yellow text-fp-ink';
    btn.dataset.mode = 'add';
  }
}

function openMediaModal(media) {
  const modal = document.getElementById('media-detail-modal');
  if (!modal) return;

  activeModalMedia = media;

  const thumbContainer = document.getElementById('modal-media-thumb');
  const titleEl = document.getElementById('modal-media-title');
  const typeEl = document.getElementById('modal-media-type');
  const genreEl = document.getElementById('modal-media-genre');
  const yearEl = document.getElementById('modal-media-year');
  const durationEl = document.getElementById('modal-media-duration');
  const urlLinkEl = document.getElementById('modal-media-url');

  if (thumbContainer) thumbContainer.innerHTML = renderThumbnailHtml(media);
  if (titleEl) titleEl.textContent = media.title;
  if (typeEl) {
    typeEl.textContent = media.type.toUpperCase();
    typeEl.className = `neo-sticker text-[10px] px-2.5 py-1 text-fp-ink ${
      media.type === 'series' ? 'bg-fp-yellow' : 'bg-fp-blue'
    }`;
  }
  if (genreEl) genreEl.textContent = media.genre;
  if (yearEl) yearEl.textContent = media.release_year;
  if (durationEl) durationEl.textContent = formatMediaDuration(media);

  if (urlLinkEl) {
    if (media.thumbnail_url) {
      urlLinkEl.href = media.thumbnail_url;
      urlLinkEl.classList.remove('hidden');
      urlLinkEl.classList.add('inline-flex');
    } else {
      urlLinkEl.classList.add('hidden');
      urlLinkEl.classList.remove('inline-flex');
    }
  }

  syncModalCollectionButton(media);

  modal.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeMediaModal() {
  const modal = document.getElementById('media-detail-modal');
  if (!modal) return;

  activeModalMedia = null;
  modal.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

// ==========================================
// Inisialisasi Halaman
// ==========================================

document.addEventListener('DOMContentLoaded', () => {
  renderNavigation();
  consumeFlashMessage();

  const searchInput = document.getElementById('search-input');
  const searchForm = document.getElementById('search-form');
  const retryBtn = document.getElementById('retry-load-btn');
  const retryCollectionBtn = document.getElementById('retry-collection-btn');
  const backToCatalogBtn = document.getElementById('empty-back-to-catalog');
  const modalCloseBtn = document.getElementById('close-detail-modal');
  const modalBackdrop = document.getElementById('media-detail-modal');
  const modalCollectionBtn = document.getElementById('modal-collection-btn');

  // Tab switchers (Katalog <-> Koleksiku)
  document.querySelectorAll('[data-tab-switch]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tabSwitch));
  });

  backToCatalogBtn?.addEventListener('click', () => switchTab('catalog'));

  searchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    currentSearch = searchInput?.value || '';
    loadMedia(1);
  });

  searchInput?.addEventListener('input', (e) => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      currentSearch = e.target.value;
      loadMedia(1);
    }, 400);
  });

  document.querySelectorAll('[data-type-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTypeFilter = btn.dataset.typeFilter;

      document.querySelectorAll('[data-type-filter]').forEach((item) => {
        const active = item.dataset.typeFilter === currentTypeFilter;
        const activeBg = currentTypeFilter === 'series'
          ? 'bg-fp-yellow'
          : currentTypeFilter === 'movie'
            ? 'bg-fp-blue'
            : 'bg-fp-pink';

        item.className = active
          ? `neo-btn-sm px-4 py-2 text-xs uppercase text-fp-ink ${activeBg}`
          : 'neo-btn-sm px-4 py-2 text-xs uppercase bg-fp-paper text-fp-ink hover:bg-fp-cream';
      });

      renderMediaCards();
    });
  });

  retryBtn?.addEventListener('click', () => loadMedia(currentPage));
  retryCollectionBtn?.addEventListener('click', () => loadCollection(true));

  modalCollectionBtn?.addEventListener('click', () => {
    if (!activeModalMedia) return;
    if (modalCollectionBtn.dataset.mode === 'remove') {
      removeFromCollection(activeModalMedia.id, modalCollectionBtn);
    } else {
      addToCollection(activeModalMedia.id, modalCollectionBtn);
    }
  });

  modalCloseBtn?.addEventListener('click', closeMediaModal);
  modalBackdrop?.addEventListener('click', (e) => {
    if (e.target === modalBackdrop || e.target.dataset.modalOverlay !== undefined) {
      closeMediaModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMediaModal();
  });

  loadMedia(1);
  if (isLoggedIn()) {
    loadCollection(false);
  }
});