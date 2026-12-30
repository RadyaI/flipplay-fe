const isCreatorAllowed = requireCreatorRole();

let creatorPage = 1;
let creatorSearch = '';
let creatorMediaList = [];
let editingMediaId = null;
let pendingDeleteId = null;
let creatorSearchTimer = null;

const CREATOR_ACCENTS = [
  'bg-fp-yellow',
  'bg-fp-pink',
  'bg-fp-blue',
  'bg-fp-mint',
  'bg-fp-lavender',
  'bg-fp-orange',
];

function toggleConditionalFields() {
  const typeSelect = document.getElementById('media-type');
  const episodesWrapper = document.getElementById('episodes-wrapper');
  const durationWrapper = document.getElementById('duration-wrapper');

  if (!typeSelect || !episodesWrapper || !durationWrapper) return;

  if (typeSelect.value === 'movie') {
    episodesWrapper.classList.add('hidden');
    durationWrapper.classList.remove('hidden');
  } else {
    episodesWrapper.classList.remove('hidden');
    durationWrapper.classList.add('hidden');
  }
}

function updateThumbnailPreview(src, labelText = '') {
  const previewWrap = document.getElementById('thumbnail-preview-wrap');
  const previewImg = document.getElementById('thumbnail-preview-img');
  const previewLabel = document.getElementById('thumbnail-preview-label');

  if (!previewWrap || !previewImg) return;

  if (src) {
    previewImg.src = src;
    if (previewLabel) previewLabel.textContent = labelText;
    previewWrap.classList.remove('hidden');
  } else {
    previewImg.removeAttribute('src');
    if (previewLabel) previewLabel.textContent = '';
    previewWrap.classList.add('hidden');
  }
}

function handleThumbnailChange(event) {
  const file = event.target.files?.[0];
  const errorEl = document.getElementById('error-thumbnail_path');

  if (errorEl) {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }

  if (!file) {
    if (editingMediaId) {
      const current = creatorMediaList.find((m) => m.id === editingMediaId);
      updateThumbnailPreview(current?.thumbnail_url || '', 'Thumbnail saat ini (biarkan kosong jika tidak diganti)');
    } else {
      updateThumbnailPreview('');
    }
    return;
  }

  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
  if (file.size > 10 * 1024 * 1024 && errorEl) {
    errorEl.textContent = `Ukuran file ${sizeMb} MB melebihi batas maksimal 10 MB.`;
    errorEl.classList.remove('hidden');
  }

  const previewUrl = URL.createObjectURL(file);
  updateThumbnailPreview(previewUrl, `${file.name} (${sizeMb} MB)`);
}

function resetMediaForm() {
  const form = document.getElementById('media-form');
  const formTitle = document.getElementById('form-mode-title');
  const formBadge = document.getElementById('form-mode-badge');
  const submitBtn = document.getElementById('media-submit-btn');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');

  editingMediaId = null;
  form?.reset();
  clearFieldErrors(form);
  showFormAlert('creator-form-alert', '');
  updateThumbnailPreview('');
  toggleConditionalFields();

  if (formTitle) formTitle.textContent = 'Tambah Konten Baru';
  if (formBadge) {
    formBadge.textContent = 'MODE: CREATE';
    formBadge.className = 'neo-sticker text-[10px] px-2.5 py-1 bg-fp-mint text-fp-ink -rotate-1';
  }
  if (submitBtn) {
    delete submitBtn.dataset.originalHtml;
    submitBtn.textContent = 'Publikasikan Konten';
  }
  cancelEditBtn?.classList.add('hidden');
}

function startEditMedia(mediaId) {
  const media = creatorMediaList.find((m) => m.id === mediaId);
  const form = document.getElementById('media-form');
  if (!media || !form) return;

  editingMediaId = media.id;
  clearFieldErrors(form);
  showFormAlert('creator-form-alert', '');

  form.title.value = media.title ?? '';
  form.type.value = media.type ?? 'series';
  form.genre.value = media.genre ?? '';
  form.release_year.value = media.release_year ?? '';
  form.total_episodes.value = media.total_episodes ?? '';
  form.duration_minutes.value = media.duration_minutes ?? '';
  form.thumbnail_path.value = '';

  toggleConditionalFields();

  if (media.thumbnail_url) {
    updateThumbnailPreview(media.thumbnail_url, 'Thumbnail saat ini (opsional, pilih file baru untuk mengganti)');
  } else {
    updateThumbnailPreview('');
  }

  const formTitle = document.getElementById('form-mode-title');
  const formBadge = document.getElementById('form-mode-badge');
  const submitBtn = document.getElementById('media-submit-btn');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');

  if (formTitle) formTitle.textContent = `Edit: ${media.title}`;
  if (formBadge) {
    formBadge.textContent = 'MODE: EDIT';
    formBadge.className = 'neo-sticker text-[10px] px-2.5 py-1 bg-fp-orange text-fp-ink rotate-1';
  }
  if (submitBtn) {
    delete submitBtn.dataset.originalHtml;
    submitBtn.textContent = 'Simpan Perubahan';
  }
  cancelEditBtn?.classList.remove('hidden');

  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function handleMediaFormSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const submitBtn = document.getElementById('media-submit-btn');

  clearFieldErrors(form);
  showFormAlert('creator-form-alert', '');
  setButtonLoading(submitBtn, true, editingMediaId ? 'Menyimpan...' : 'Mengunggah...');

  const formData = new FormData(form);
  const selectedType = form.type.value;

  if (selectedType === 'series') {
    formData.delete('duration_minutes');
  } else if (selectedType === 'movie') {
    formData.delete('total_episodes');
  }

  const fileInput = form.querySelector('input[name="thumbnail_path"]');
  if (!fileInput?.files?.length) {
    formData.delete('thumbnail_path');
  }

  let endpoint = '/media';
  if (editingMediaId) {
    endpoint = `/media/${editingMediaId}`;
    formData.append('_method', 'PATCH');
  }

  try {
    await apiFetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    showToast(
      editingMediaId ? 'Konten berhasil diperbarui.' : 'Konten baru berhasil ditambahkan!',
      'success'
    );
    resetMediaForm();
    loadCreatorMedia(editingMediaId ? creatorPage : 1);
  } catch (error) {
    if (error.status === 422 && error.body?.errors) {
      showFieldErrors(form, error.body.errors);
      showFormAlert('creator-form-alert', 'Periksa kembali input yang ditandai merah.', 'error');
    } else if (error.status === 403) {
      const msg = error.body?.message || 'Akses ditolak (403). Hanya akun creator yang dapat mengelola konten.';
      showFormAlert('creator-form-alert', msg, 'error');
      showToast(msg, 'error');
    } else if (error.status !== 401) {
      showFormAlert('creator-form-alert', error.message || 'Gagal menyimpan konten.', 'error');
    }
  } finally {
    setButtonLoading(submitBtn, false);
  }
}

function renderCreatorSkeleton(rows = 5) {
  const listEl = document.getElementById('creator-media-list');
  if (!listEl) return;

  listEl.innerHTML = Array.from({ length: rows })
    .map(
      (_, index) => `
      <div class="neo-card overflow-hidden">
        <div class="h-6 border-b-[3px] border-fp-ink ${CREATOR_ACCENTS[index % CREATOR_ACCENTS.length]}"></div>
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-fp-paper">
          <div class="flex items-center gap-4 flex-1">
            <div class="w-24 h-16 border-2 border-fp-ink neo-skeleton shrink-0"></div>
            <div class="flex-1 space-y-2">
              <div class="h-4 w-48 border-2 border-fp-ink neo-skeleton"></div>
              <div class="h-3 w-32 border-2 border-fp-ink neo-skeleton"></div>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="h-8 w-16 border-2 border-fp-ink neo-skeleton"></div>
            <div class="h-8 w-16 border-2 border-fp-ink neo-skeleton"></div>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function updateCreatorStats(meta) {
  const totalEl = document.getElementById('stat-total');
  const seriesEl = document.getElementById('stat-series');
  const movieEl = document.getElementById('stat-movie');

  const seriesCount = creatorMediaList.filter((m) => m.type === 'series').length;
  const movieCount = creatorMediaList.filter((m) => m.type === 'movie').length;

  if (totalEl) totalEl.textContent = String(meta?.total ?? creatorMediaList.length);
  if (seriesEl) seriesEl.textContent = String(seriesCount);
  if (movieEl) movieEl.textContent = String(movieCount);
}

function renderCreatorMediaList() {
  const listEl = document.getElementById('creator-media-list');
  const emptyEl = document.getElementById('creator-empty-state');
  if (!listEl) return;

  if (creatorMediaList.length === 0) {
    listEl.innerHTML = '';
    emptyEl?.classList.remove('hidden');
    return;
  }

  emptyEl?.classList.add('hidden');

  listEl.innerHTML = creatorMediaList
    .map((media, index) => {
      const metaDetail = media.type === 'series'
        ? `${media.total_episodes ?? '-'} EPS`
        : `${media.duration_minutes ?? '-'} MIN`;

      const accentBar = CREATOR_ACCENTS[index % CREATOR_ACCENTS.length];
      const indexStamp = `NO.${String(media.id).padStart(2, '0')}`;

      const thumbHtml = media.thumbnail_url
        ? `<img src="${escapeHtml(media.thumbnail_url)}" alt="${escapeHtml(media.title)}" loading="lazy" class="w-full h-full object-cover" />`
        : `<div class="w-full h-full flex items-center justify-center bg-halftone-cream font-mono text-[10px] font-bold text-fp-ink">NO IMG</div>`;

      const typeClass = media.type === 'series'
        ? 'bg-fp-yellow text-fp-ink'
        : 'bg-fp-blue text-fp-ink';

      return `
        <article class="neo-card neo-card-hover overflow-hidden">
          <!-- Comic Accent Strip -->
          <div class="flex items-center justify-between px-3.5 py-1.5 border-b-[3px] border-fp-ink ${accentBar}">
            <span class="font-mono text-[10px] font-bold uppercase tracking-wider text-fp-ink">
              ${escapeHtml(indexStamp)}
            </span>
            <span class="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 border-2 border-fp-ink ${typeClass}">
              ${escapeHtml(media.type)}
            </span>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-fp-paper">
            <div class="flex items-center gap-4 min-w-0">
              <div class="w-24 h-16 p-1 bg-fp-cream border-[2.5px] border-fp-ink neo-shadow-xs shrink-0 -rotate-1">
                <div class="w-full h-full border-[1.5px] border-fp-ink overflow-hidden bg-fp-paper">
                  ${thumbHtml}
                </div>
              </div>

              <div class="min-w-0">
                <h3 class="font-display font-extrabold text-base sm:text-lg leading-tight text-fp-ink truncate">
                  ${escapeHtml(media.title)}
                </h3>
                <p class="text-xs font-medium text-fp-muted mt-0.5 truncate">
                  ${escapeHtml(media.genre)}
                </p>
                <div class="flex flex-wrap items-center gap-2 mt-2 font-mono text-[10px] font-bold text-fp-ink">
                  <span class="px-1.5 py-0.5 border-2 border-fp-ink bg-fp-cream">
                    ${escapeHtml(media.release_year)}
                  </span>
                  <span class="px-1.5 py-0.5 border-2 border-fp-ink bg-fp-cream">
                    ${escapeHtml(metaDetail)}
                  </span>
                  ${media.thumbnail_url
          ? `<a href="${escapeHtml(media.thumbnail_url)}" target="_blank" rel="noopener" class="px-1.5 py-0.5 border-2 border-fp-ink bg-fp-lavender hover:bg-fp-yellow transition-colors underline decoration-2 underline-offset-2">COVER ↗</a>`
          : ''
        }
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
              <button
                type="button"
                data-edit-id="${media.id}"
                class="neo-btn-sm px-3.5 py-2 text-xs uppercase bg-fp-yellow hover:bg-fp-pink text-fp-ink"
              >
                Edit
              </button>
              <button
                type="button"
                data-delete-id="${media.id}"
                data-delete-title="${escapeHtml(media.title)}"
                class="neo-btn-sm px-3.5 py-2 text-xs uppercase bg-fp-red hover:bg-fp-ink text-white"
              >
                Hapus
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  listEl.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => startEditMedia(Number(btn.dataset.editId)));
  });

  listEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openDeleteModal(Number(btn.dataset.deleteId), btn.dataset.deleteTitle);
    });
  });
}

function renderCreatorPagination(meta) {
  const container = document.getElementById('creator-pagination');
  if (!container) return;

  container.innerHTML = '';
  if (!meta || meta.last_page <= 1) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'inline-flex flex-wrap items-center justify-center gap-3 bg-fp-paper border-[3px] border-fp-ink neo-shadow p-2';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.textContent = '← PREV';
  prevBtn.disabled = meta.current_page <= 1;
  prevBtn.className = `neo-btn-sm px-3.5 py-2 text-xs uppercase ${meta.current_page <= 1
      ? 'bg-fp-cream text-fp-muted'
      : 'bg-fp-yellow hover:bg-fp-pink text-fp-ink'
    }`;
  prevBtn.addEventListener('click', () => loadCreatorMedia(meta.current_page - 1));

  const info = document.createElement('span');
  info.className = 'font-mono text-xs font-bold text-fp-ink px-3 py-1.5 border-2 border-fp-ink bg-fp-cream';
  info.textContent = `HAL ${meta.current_page} / ${meta.last_page}`;

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.textContent = 'NEXT →';
  nextBtn.disabled = meta.current_page >= meta.last_page;
  nextBtn.className = `neo-btn-sm px-3.5 py-2 text-xs uppercase ${meta.current_page >= meta.last_page
      ? 'bg-fp-cream text-fp-muted'
      : 'bg-fp-yellow hover:bg-fp-pink text-fp-ink'
    }`;
  nextBtn.addEventListener('click', () => loadCreatorMedia(meta.current_page + 1));

  wrapper.append(prevBtn, info, nextBtn);
  container.appendChild(wrapper);
}

async function loadCreatorMedia(page = 1) {
  creatorPage = page;

  const errorBox = document.getElementById('creator-list-error');
  const errorText = document.getElementById('creator-list-error-text');
  const emptyEl = document.getElementById('creator-empty-state');

  errorBox?.classList.add('hidden');
  emptyEl?.classList.add('hidden');
  renderCreatorSkeleton(5);

  const params = new URLSearchParams({ page: String(page) });
  if (creatorSearch.trim()) {
    params.set('search', creatorSearch.trim());
  }

  try {
    const result = await apiFetch(`/media?${params.toString()}`);
    creatorMediaList = Array.isArray(result?.data) ? result.data : [];

    updateCreatorStats(result?.meta);
    renderCreatorMediaList();
    renderCreatorPagination(result?.meta);
  } catch (error) {
    const listEl = document.getElementById('creator-media-list');
    if (listEl) listEl.innerHTML = '';
    if (errorText) errorText.textContent = error.message || 'Gagal memuat daftar media.';
    errorBox?.classList.remove('hidden');
  }
}

function openDeleteModal(mediaId, title) {
  pendingDeleteId = mediaId;
  const modal = document.getElementById('delete-confirm-modal');
  const titleEl = document.getElementById('delete-media-title');

  if (titleEl) titleEl.textContent = title || 'konten ini';
  modal?.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
}

function closeDeleteModal() {
  pendingDeleteId = null;
  document.getElementById('delete-confirm-modal')?.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
}

async function confirmDeleteMedia() {
  if (!pendingDeleteId) return;

  const confirmBtn = document.getElementById('confirm-delete-btn');
  setButtonLoading(confirmBtn, true, 'Menghapus...');

  try {
    await apiFetch(`/media/${pendingDeleteId}`, { method: 'DELETE' });

    if (editingMediaId === pendingDeleteId) {
      resetMediaForm();
    }

    closeDeleteModal();
    showToast('Konten berhasil dihapus.', 'success');
    loadCreatorMedia(creatorPage);
  } catch (error) {
    closeDeleteModal();
    if (error.status === 403) {
      showToast('Akses ditolak (403). Kamu tidak punya izin menghapus konten ini.', 'error');
    } else if (error.status === 404) {
      showToast('Konten tidak ditemukan, mungkin sudah terhapus sebelumnya.', 'warning');
      loadCreatorMedia(creatorPage);
    } else if (error.status !== 401) {
      showToast(error.message || 'Gagal menghapus konten.', 'error');
    }
  } finally {
    setButtonLoading(confirmBtn, false);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!isCreatorAllowed) return;

  renderNavigation();
  consumeFlashMessage();
  toggleConditionalFields();

  const form = document.getElementById('media-form');
  const typeSelect = document.getElementById('media-type');
  const thumbnailInput = document.getElementById('media-thumbnail');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');
  const searchInput = document.getElementById('creator-search-input');
  const retryBtn = document.getElementById('creator-retry-btn');
  const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
  const cancelDeleteBtn = document.getElementById('cancel-delete-btn');
  const deleteModal = document.getElementById('delete-confirm-modal');

  form?.addEventListener('submit', handleMediaFormSubmit);
  typeSelect?.addEventListener('change', toggleConditionalFields);
  thumbnailInput?.addEventListener('change', handleThumbnailChange);
  cancelEditBtn?.addEventListener('click', resetMediaForm);
  retryBtn?.addEventListener('click', () => loadCreatorMedia(creatorPage));

  searchInput?.addEventListener('input', (e) => {
    clearTimeout(creatorSearchTimer);
    creatorSearchTimer = setTimeout(() => {
      creatorSearch = e.target.value;
      loadCreatorMedia(1);
    }, 400);
  });

  confirmDeleteBtn?.addEventListener('click', confirmDeleteMedia);
  cancelDeleteBtn?.addEventListener('click', closeDeleteModal);
  deleteModal?.addEventListener('click', (e) => {
    if (e.target === deleteModal || e.target.dataset.modalOverlay !== undefined) {
      closeDeleteModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDeleteModal();
  });

  loadCreatorMedia(1);
});