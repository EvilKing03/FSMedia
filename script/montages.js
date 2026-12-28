/* ===== MONTAGES VIDÉO (page Montages + aperçu accueil) =====
   Remplit chaque conteneur [data-builds] avec les vidéos de la table "builds".
   data-limit="3" → n'affiche que les N premières (aperçu accueil). */

(function () {
  const containers = document.querySelectorAll('[data-builds]');
  if (!containers.length || typeof _sb === 'undefined') return;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const canHover = window.matchMedia('(hover: hover)').matches;
  let builds = [];

  /* ── Lecteur plein écran ── */
  const player = document.createElement('div');
  player.className = 'build-player';
  player.setAttribute('role', 'dialog');
  player.setAttribute('aria-modal', 'true');
  player.setAttribute('aria-hidden', 'true');
  player.innerHTML = `
    <div class="build-player__inner">
      <button class="build-player__close" aria-label="Fermer">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
      <video controls playsinline></video>
      <div class="build-player__info"><h3></h3><p></p></div>
    </div>`;
  document.body.appendChild(player);

  const pVideo = player.querySelector('video');
  const pTitle = player.querySelector('h3');
  const pDesc  = player.querySelector('p');
  let lastFocus = null;

  function openPlayer(b) {
    lastFocus = document.activeElement;
    pVideo.src = b.video_url;
    pTitle.textContent = b.title || '';
    pDesc.textContent = b.description || '';
    pDesc.hidden = !b.description;
    player.classList.add('open');
    player.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    pVideo.play().catch(() => {});
    player.querySelector('.build-player__close').focus();
  }

  function closePlayer() {
    pVideo.pause();
    pVideo.removeAttribute('src');
    pVideo.load();
    player.classList.remove('open');
    player.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  player.querySelector('.build-player__close').addEventListener('click', closePlayer);
  player.addEventListener('click', (e) => { if (e.target === player) closePlayer(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && player.classList.contains('open')) closePlayer();
  });

  /* ── Cartes ── */
  function cardHtml(b, i) {
    return `
      <article class="build-card">
        <button class="build-card__media" data-index="${i}" aria-label="Voir la vidéo : ${esc(b.title)}">
          <video src="${esc(b.video_url)}#t=0.1" muted loop playsinline preload="metadata"></video>
          <span class="build-card__play" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>
          </span>
        </button>
        <div class="build-card__body">
          <h3 class="build-card__title">${esc(b.title)}</h3>
          ${b.description ? `<p class="build-card__desc">${esc(b.description)}</p>` : ''}
        </div>
      </article>`;
  }

  function emptyHtml() {
    return `
      <div class="builds__empty">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
        <p>Les premières vidéos de montage arrivent bientôt.</p>
      </div>`;
  }

  function render(container) {
    const limit = parseInt(container.dataset.limit, 10) || 0;
    const list = limit ? builds.slice(0, limit) : builds;

    // Aperçu accueil : on masque toute la section s'il n'y a rien à montrer
    const hideTarget = container.dataset.hideEmpty ? container.closest(container.dataset.hideEmpty) : null;
    if (!list.length) {
      if (hideTarget) { hideTarget.hidden = true; return; }
      container.innerHTML = emptyHtml();
      return;
    }
    if (hideTarget) hideTarget.hidden = false;

    container.innerHTML = list.map(b => cardHtml(b, builds.indexOf(b))).join('');

    container.querySelectorAll('.build-card__media').forEach(btn => {
      const video = btn.querySelector('video');
      btn.addEventListener('click', () => openPlayer(builds[+btn.dataset.index]));
      if (canHover) {
        btn.addEventListener('mouseenter', () => video.play().catch(() => {}));
        btn.addEventListener('mouseleave', () => video.pause());
      }
    });
  }

  async function load() {
    const { data, error } = await _sb
      .from('builds')
      .select('id,title,description,video_url,sort_order,created_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });

    builds = error ? [] : (data || []);
    containers.forEach(render);
  }

  load();
})();
