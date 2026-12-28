/* ===== ADMIN — MONTAGES VIDÉO =====
   Dépend de admin.js (escHtml) et de supabase-client.js (_sb).
   Table : builds — Bucket : build-videos (voir SUPABASE_SETUP.md §9) */

const BUILD_BUCKET   = 'build-videos';
const BUILD_MAX_SIZE = 50 * 1024 * 1024;

let _buildEditingId   = null;
let _buildDeleteId    = null;
let _buildVideoUrl    = null;   // vidéo actuellement associée au formulaire
let _buildVideoPath   = null;
let _buildOriginalPath = null;  // vidéo enregistrée avant modification
let _buildUploading   = false;

function buildError(msg) {
  document.getElementById('build-save-error').textContent = msg || '';
}

function buildPreview(url) {
  const el = document.getElementById('build-video-preview');
  el.innerHTML = url
    ? `<video src="${url}" muted loop playsinline autoplay></video>`
    : `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" opacity=".4"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg><span>Aucune vidéo</span>`;
}

/* ── Liste ── */
function renderBuilds(builds) {
  const grid  = document.getElementById('builds-grid');
  const count = document.getElementById('builds-count');
  count.textContent = builds.length
    ? `${builds.length} montage${builds.length > 1 ? 's' : ''}`
    : '';

  if (!builds.length) {
    grid.innerHTML = `<div class="admin-empty"><p>Aucun montage pour l'instant.</p><p>Clique sur « Ajouter un montage » pour publier ta première vidéo.</p></div>`;
    return;
  }

  grid.innerHTML = builds.map(b => `
    <div class="admin-card">
      <div class="admin-card__video">
        <video src="${b.video_url}" muted loop playsinline preload="metadata"
               onmouseenter="this.play()" onmouseleave="this.pause()"></video>
      </div>
      <div class="admin-card__body">
        <div class="admin-card__name">${escHtml(b.title)}</div>
        <div class="admin-card__meta">
          <span class="admin-card__cat">Ordre ${b.sort_order ?? 0}</span>
        </div>
        ${b.description ? `<p class="admin-card__desc">${escHtml(b.description)}</p>` : ''}
      </div>
      <div class="admin-card__actions">
        <button class="admin-btn admin-btn--ghost admin-btn--sm" onclick="openBuildModal('${b.id}')">Modifier</button>
        <a class="admin-btn admin-btn--ghost admin-btn--sm" href="montages.html" target="_blank" rel="noopener">Voir</a>
        <button class="admin-btn admin-btn--sm admin-btn--danger" onclick="askDeleteBuild('${b.id}')">Supprimer</button>
      </div>
    </div>`).join('');
}

async function loadBuilds() {
  const { data, error } = await _sb
    .from('builds')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    document.getElementById('builds-grid').innerHTML =
      `<div class="admin-empty"><p>Impossible de charger les montages.</p>
       <p>Si c'est la première fois, exécute le script SQL « Montages vidéo » (SUPABASE_SETUP.md, section 9) dans Supabase.</p></div>`;
    return;
  }
  renderBuilds(data || []);
}

/* ── Envoi de la vidéo ── */
document.getElementById('b-video').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  buildError('');

  if (file.size > BUILD_MAX_SIZE) {
    buildError('Vidéo trop lourde (50 Mo max). Compresse-la ou raccourcis-la.');
    return;
  }

  const status = document.getElementById('build-video-status');
  const saveBtn = document.getElementById('build-modal-save');
  status.textContent = 'Envoi en cours…';
  saveBtn.disabled = true;
  _buildUploading = true;

  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await _sb.storage.from(BUILD_BUCKET).upload(path, file, {
    upsert: false,
    contentType: file.type || 'video/mp4'
  });

  _buildUploading = false;
  saveBtn.disabled = false;

  if (error) {
    status.textContent = '';
    buildError('Erreur d\'envoi : ' + error.message);
    return;
  }

  // Une vidéo envoyée juste avant (pas encore enregistrée) devient inutile
  if (_buildVideoPath && _buildVideoPath !== _buildOriginalPath) {
    _sb.storage.from(BUILD_BUCKET).remove([_buildVideoPath]);
  }

  _buildVideoPath = path;
  _buildVideoUrl  = _sb.storage.from(BUILD_BUCKET).getPublicUrl(path).data.publicUrl;
  status.textContent = 'Vidéo envoyée ✓';
  buildPreview(_buildVideoUrl);
});

/* ── Modal ── */
async function openBuildModal(id = null) {
  _buildEditingId = id;
  _buildVideoUrl = _buildVideoPath = _buildOriginalPath = null;
  buildError('');
  document.getElementById('build-video-status').textContent = '';
  document.getElementById('build-form').reset();
  document.getElementById('b-sort-order').value = 0;
  document.getElementById('build-modal-title').textContent = id ? 'Modifier le montage' : 'Ajouter un montage';
  buildPreview(null);

  if (id) {
    const { data: b, error } = await _sb.from('builds').select('*').eq('id', id).single();
    if (error || !b) { buildError('Montage introuvable.'); return; }
    document.getElementById('b-title').value       = b.title || '';
    document.getElementById('b-description').value = b.description || '';
    document.getElementById('b-sort-order').value  = b.sort_order ?? 0;
    _buildVideoUrl = b.video_url;
    _buildVideoPath = _buildOriginalPath = b.video_path || null;
    buildPreview(b.video_url);
  }

  document.getElementById('build-overlay').classList.add('open');
}

function closeBuildModal({ discardUpload = true } = {}) {
  // Annulation : supprimer la vidéo envoyée mais jamais enregistrée
  if (discardUpload && _buildVideoPath && _buildVideoPath !== _buildOriginalPath) {
    _sb.storage.from(BUILD_BUCKET).remove([_buildVideoPath]);
  }
  const preview = document.querySelector('#build-video-preview video');
  if (preview) preview.pause();
  document.getElementById('build-overlay').classList.remove('open');
  _buildEditingId = null;
}

document.getElementById('add-build-btn').addEventListener('click', () => openBuildModal());
document.getElementById('build-modal-close').addEventListener('click', () => closeBuildModal());
document.getElementById('build-modal-cancel').addEventListener('click', () => closeBuildModal());
document.getElementById('build-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'build-overlay') closeBuildModal();
});

/* ── Sauvegarde ── */
document.getElementById('build-modal-save').addEventListener('click', async () => {
  buildError('');
  if (_buildUploading) { buildError('Patiente, la vidéo est encore en cours d\'envoi.'); return; }

  const title = document.getElementById('b-title').value.trim();
  if (!title)          { buildError('Le titre est obligatoire.'); return; }
  if (!_buildVideoUrl) { buildError('Ajoute une vidéo.'); return; }

  const payload = {
    title,
    description: document.getElementById('b-description').value.trim() || null,
    video_url:   _buildVideoUrl,
    video_path:  _buildVideoPath,
    sort_order:  parseInt(document.getElementById('b-sort-order').value, 10) || 0
  };

  const label = document.getElementById('build-save-label');
  label.textContent = 'Sauvegarde…';

  const { error } = _buildEditingId
    ? await _sb.from('builds').update(payload).eq('id', _buildEditingId)
    : await _sb.from('builds').insert(payload);

  label.textContent = 'Sauvegarder';
  if (error) { buildError('Erreur : ' + error.message); return; }

  // Vidéo remplacée : supprimer l'ancienne
  if (_buildOriginalPath && _buildOriginalPath !== _buildVideoPath) {
    _sb.storage.from(BUILD_BUCKET).remove([_buildOriginalPath]);
  }

  closeBuildModal({ discardUpload: false });
  loadBuilds();
});

/* ── Suppression ── */
function askDeleteBuild(id) {
  _buildDeleteId = id;
  document.getElementById('build-confirm-overlay').classList.add('open');
}

document.getElementById('build-confirm-cancel').addEventListener('click', () => {
  _buildDeleteId = null;
  document.getElementById('build-confirm-overlay').classList.remove('open');
});

document.getElementById('build-confirm-delete').addEventListener('click', async () => {
  if (!_buildDeleteId) return;
  const { data: b } = await _sb.from('builds').select('video_path').eq('id', _buildDeleteId).single();
  const { error } = await _sb.from('builds').delete().eq('id', _buildDeleteId);
  document.getElementById('build-confirm-overlay').classList.remove('open');
  _buildDeleteId = null;
  if (error) { alert('Suppression impossible : ' + error.message); return; }
  if (b && b.video_path) _sb.storage.from(BUILD_BUCKET).remove([b.video_path]);
  loadBuilds();
});

/* ── Init ── */
(async () => {
  const { data: { session } } = await _sb.auth.getSession();
  if (session) loadBuilds();
})();
