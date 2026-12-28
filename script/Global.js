// ===== DARK MODE =====
const html = document.documentElement;

// Appliquer le thème sauvegardé, ou le mode sombre par défaut
const savedTheme = localStorage.getItem('fsmedia-theme');
const initialTheme = savedTheme || 'dark';
html.setAttribute('data-theme', initialTheme);

const themeBtn = document.querySelector('.navbar__theme');
if (themeBtn) {
  themeBtn.addEventListener('click', () => {
    const current = html.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem('fsmedia-theme', next);
  });
}


const navbar = document.querySelector('.navbar');

if (navbar) {
  const handleScroll = () => {
    if (window.scrollY > 20) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  };

  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll(); // init
}

// ===== MOBILE BURGER MENU — drawer built after auth IIFE =====
const burger = document.querySelector('.navbar__burger');

// ===== SCROLL REVEAL =====
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('revealed');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('[data-reveal]').forEach(el => {
  revealObserver.observe(el);
});

// ===== ACTIVE NAV LINK =====
const currentPage = window.location.pathname.split('/').pop();
document.querySelectorAll('.navbar__links a').forEach(link => {
  const href = link.getAttribute('href').split('/').pop();
  if (href === currentPage || (currentPage === '' && href === 'index.html')) {
    link.classList.add('active');
  }
});

// ===== AUTH STATE =====
(function () {
  const user = JSON.parse(localStorage.getItem('fsmedia_user') || 'null');
  const authBtn = document.querySelector('.navbar__auth');
  if (!authBtn) return;

  if (user) {
    // Remplacer le bouton Connexion par un menu utilisateur
    const menu = document.createElement('div');
    menu.className = 'navbar__user';
    menu.innerHTML = `
      <button class="navbar__user-btn" aria-expanded="false">
        ${user.photo
          ? `<img src="${user.photo}" alt="Avatar" style="width:22px;height:22px;border-radius:50%;object-fit:cover;flex-shrink:0;">`
          : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`}
        <span>${user.pseudo || user.prenom}</span>
        <svg class="navbar__user-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </button>
      <div class="navbar__user-dropdown">
        <a href="compte.html">Mon compte</a>
        <button class="navbar__logout-btn">Se déconnecter</button>
      </div>`;

    authBtn.replaceWith(menu);

    // Toggle dropdown
    const btn      = menu.querySelector('.navbar__user-btn');
    const dropdown = menu.querySelector('.navbar__user-dropdown');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
    document.addEventListener('click', () => menu.classList.remove('open'));

    // Déconnexion
    menu.querySelector('.navbar__logout-btn').addEventListener('click', async () => {
      await _sb.auth.signOut();
      localStorage.removeItem('fsmedia_user');
      window.location.href = 'index.html';
    });
  }

  // Vérification session Supabase en arrière-plan + check admin
  _sb.auth.getSession().then(({ data: { session } }) => {
    if (!session && localStorage.getItem('fsmedia_user')) {
      localStorage.removeItem('fsmedia_user');
      window.location.reload();
      return;
    }
    if (!session || !user) return;
    // Check admin → injecte le lien dans le dropdown desktop
    _sb.from('admins').select('email').eq('email', session.user.email).single()
      .then(({ data }) => {
        if (!data) return;
        const dropdown = document.querySelector('.navbar__user-dropdown');
        if (!dropdown || dropdown.querySelector('.navbar__admin-link')) return;
        const adminLink = document.createElement('a');
        adminLink.href = 'admin.html';
        adminLink.className = 'navbar__admin-link';
        adminLink.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>Admin`;
        dropdown.insertBefore(adminLink, dropdown.querySelector('.navbar__logout-btn'));
      });
  });
})();

// ===== DRAWER MOBILE =====
if (burger) {
  const navEl  = document.querySelector('.navbar');
  const user   = JSON.parse(localStorage.getItem('fsmedia_user') || 'null');

  // Construire le drawer
  const drawer = document.createElement('div');
  drawer.className = 'navbar__drawer';
  drawer.id = 'navbar-drawer';

  // Liens de navigation
  const links = [
    { href: 'index.html',      label: 'Accueil' },
    { href: 'vente.html',      label: 'Boutique' },
    { href: 'reparation.html', label: 'Réparation' },
    { href: 'conseil.html',    label: 'Conseil' },
    { href: 'montages.html',   label: 'Montages' },
    { href: 'entreprises.html', label: 'Entreprises' },
    { href: 'bottleneck.html', label: 'Bottleneck' },
    { href: 'admin.html',      label: 'Admin', admin: true },
  ];
  const currentPage = window.location.pathname.split('/').pop();
  links.forEach(({ href, label, admin }) => {
    const a = document.createElement('a');
    a.href  = href;
    a.className = 'drawer__link' + (href === currentPage ? ' active' : '') + (admin ? ' drawer__link--admin' : '');
    a.textContent = label;
    drawer.appendChild(a);
  });

  // Séparateur + actions
  const sep = document.createElement('div');
  sep.className = 'drawer__sep';
  drawer.appendChild(sep);

  const actions = document.createElement('div');
  actions.className = 'drawer__actions';

  if (user) {
    // Avatar miniature
    const avatarHtml = user.photo
      ? `<img src="${user.photo}" alt="Avatar" style="width:28px;height:28px;border-radius:50%;object-fit:cover;">`
      : `<span class="drawer__avatar-init">${((user.prenom?.[0] || '') + (user.nom?.[0] || '')).toUpperCase() || '?'}</span>`;

    actions.innerHTML = `
      <div class="drawer__user-row">
        ${avatarHtml}
        <span class="drawer__username">${user.pseudo || user.prenom}</span>
      </div>
      <div class="drawer__user-btns">
        <a href="compte.html" class="drawer__btn-compte">Mon compte</a>
        <button class="drawer__btn-logout">Se déconnecter</button>
        <a href="contact.html" class="drawer__btn-cta">Nous contacter</a>
      </div>`;

    actions.querySelector('.drawer__btn-logout').addEventListener('click', async () => {
      await _sb.auth.signOut();
      localStorage.removeItem('fsmedia_user');
      window.location.href = 'index.html';
    });
  } else {
    actions.innerHTML = `
      <a href="auth.html" class="drawer__btn-auth">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        Connexion
      </a>
      <a href="contact.html" class="drawer__btn-cta">Nous contacter</a>`;
  }

  drawer.appendChild(actions);
  navEl.after(drawer);

  // Toggle burger ↔ drawer
  function closeDrawer() {
    burger.classList.remove('open');
    drawer.classList.remove('open');
  }

  // Check admin via session Supabase — indépendant du localStorage
  _sb.auth.getSession().then(({ data: { session } }) => {
    if (!session) return;
    _sb.from('admins').select('email').eq('email', session.user.email).single()
      .then(({ data }) => {
        if (!data) return;
        if (drawer.querySelector('.drawer__btn-admin')) return;
        const adminLink = document.createElement('a');
        adminLink.href = 'admin.html';
        adminLink.className = 'drawer__btn-admin';
        adminLink.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>Admin`;
        adminLink.addEventListener('click', closeDrawer);
        // Injecter avant "Se déconnecter" si disponible, sinon en fin d'actions
        const logoutBtn = actions.querySelector('.drawer__btn-logout');
        if (logoutBtn) {
          logoutBtn.parentNode.insertBefore(adminLink, logoutBtn);
        } else {
          actions.insertBefore(adminLink, actions.querySelector('.drawer__btn-cta'));
        }
      });
  });

  burger.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = drawer.classList.toggle('open');
    burger.classList.toggle('open', isOpen);
  });

  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', closeDrawer));
  document.addEventListener('click', (e) => {
    if (!drawer.contains(e.target) && !burger.contains(e.target)) closeDrawer();
  });
}