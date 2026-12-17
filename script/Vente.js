const ARROW = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

let PRODUCTS = [];

function specsEntries(p) {
  if (!p.specs) return [];
  if (Array.isArray(p.specs)) {
    return p.specs.filter(s => s.label).map(s => [s.label, s.value]);
  }
  return Object.entries(p.specs);
}

function renderCard(p) {
  const badge = p.badge
    ? `<span class="product-card__badge product-card__badge--${p.badge_type || 'new'}">${p.badge}</span>`
    : '';

  const priceNote = p.price_label
    ? `<span class="product-card__price-note">${p.price_label}</span>`
    : '';

  /* specs: support both object {CPU:"...", RAM:"..."} and legacy array [{label,value}] */
  let specsHtml = '';
  if (p.specs) {
    if (Array.isArray(p.specs)) {
      specsHtml = p.specs.map(s =>
        !s.label
          ? `<div class="product-card__spec product-card__spec--full">${s.value}</div>`
          : `<div class="product-card__spec">
               <span class="product-card__spec-label">${s.label}</span>
               <span class="product-card__spec-value">${s.value}</span>
             </div>`
      ).join('');
    } else {
      specsHtml = Object.entries(p.specs).map(([k, v]) =>
        `<div class="product-card__spec">
           <span class="product-card__spec-label">${k}</span>
           <span class="product-card__spec-value">${v}</span>
         </div>`
      ).join('');
    }
  }

  const imgSrc = p.image_url || (p.image ? `images/${p.image}` : null);
  const imgs   = [p.image_url, p.image_url_2, p.image_url_3].filter(Boolean);
  let media;
  if (p.model) {
    media = `<model-viewer src="images/${p.model}" alt="${p.name}" auto-rotate auto-rotate-delay="0" rotation-per-second="30deg" shadow-intensity="1" exposure="1.1"></model-viewer>`;
  } else if (imgs.length > 1) {
    media = `<div class="product-card__slideshow">${imgs.map((u, i) =>
      `<img src="${u}" alt="${p.name}" loading="lazy"${i === 0 ? ' class="active"' : ''} />`
    ).join('')}</div>`;
  } else if (imgSrc) {
    media = `<img src="${imgSrc}" alt="${p.name}" loading="lazy" />`;
  } else {
    media = `<div class="product-card__no-img"></div>`;
  }

  return `
    <div class="product-card" data-category="${p.category}" data-id="${p.id}">
      <div class="product-card__inner">
        <div class="product-card__front">
          <div class="product-card__img-wrap">
            ${badge}
            ${media}
          </div>
          <div class="product-card__info">
            <div class="product-card__category">${p.category_label || p.category || ''}</div>
            <div class="product-card__name">${p.name}</div>
            <div class="product-card__price-row">
              <span class="product-card__price">${p.price}</span>
              ${priceNote}
            </div>
            <p class="product-card__hint">${p.hint || ''}</p>
          </div>
        </div>
        <div class="product-card__back">
          <div class="product-card__back-top">
            <div class="product-card__back-cat">${p.back_cat || p.category_label || p.category || ''}</div>
            <div class="product-card__back-name">${p.back_name || p.name}</div>
          </div>
          ${specsHtml
            ? `<div class="product-card__specs">${specsHtml}</div>`
            : `<p class="product-card__back-hint">${p.hint || ''}</p>`}
          <div class="product-card__back-price">${p.back_price || p.price}</div>
          <div class="product-card__back-actions">
            <a href="contact.html?sujet=${encodeURIComponent(p.contact_subject || p.name)}" class="btn-card-primary">
              ${p.cta_label || 'Commander'} ${ARROW}
            </a>
            <a href="contact.html" class="btn-card-outline">Poser une question</a>
          </div>
        </div>
      </div>
    </div>`;
}

async function init() {
  const grid = document.querySelector('.catalogue__grid');
  if (!grid) return;

  let products;
  try {
    const { data, error } = await _sb
      .from('products')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw error;
    products = data || [];
  } catch (err) {
    console.error('[Vente] Supabase error:', err);
    // Fallback vers le JSON local si Supabase n'est pas encore configuré
    try {
      const res = await fetch('data/products.json');
      if (!res.ok) throw new Error();
      const json = await res.json();
      products = json.products || [];
    } catch {
      grid.innerHTML = '<p class="catalogue__error">Impossible de charger les produits.<br>Veuillez réessayer ou nous contacter directement.</p>';
      return;
    }
  }

  products = products.filter(p => p.badge_type !== 'outofstock');
  PRODUCTS = products;

  grid.innerHTML = products.map(renderCard).join('');

  // ===== SLIDESHOWS =====
  document.querySelectorAll('.product-card__slideshow').forEach(slideshow => {
    const slides = slideshow.querySelectorAll('img');
    if (slides.length < 2) return;
    let current = 0;
    setInterval(() => {
      slides[current].classList.remove('active');
      current = (current + 1) % slides.length;
      slides[current].classList.add('active');
    }, 3500);
  });

  const filterBtns    = document.querySelectorAll('.filter-btn');
  const subfilterBtns = document.querySelectorAll('.subfilter-btn');
  const subfiltersEl  = document.getElementById('pc-subfilters');
  const productCards  = document.querySelectorAll('.product-card');
  const PC_CATS       = ['gaming', 'bureautique', 'reconditionne', 'surmesure'];

  function showCard(card) {
    card.style.display = 'block';
    card.style.opacity = '0';
    card.style.transform = 'translateY(16px)';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      card.style.transition = 'opacity 0.4s ease, transform 0.4s ease';
      card.style.opacity = '1';
      card.style.transform = 'translateY(0)';
    }));
  }

  function hideCard(card) {
    card.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    card.style.opacity = '0';
    card.style.transform = 'translateY(10px)';
    setTimeout(() => { card.style.display = 'none'; }, 260);
  }

  // ===== FILTRES PRINCIPAUX =====
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;

      if (filter === 'pc') {
        subfiltersEl.classList.add('visible');
        subfilterBtns.forEach(b => b.classList.remove('active'));
        subfilterBtns[0].classList.add('active');
        productCards.forEach(card => {
          PC_CATS.includes(card.dataset.category) ? showCard(card) : hideCard(card);
        });
      } else {
        subfiltersEl.classList.remove('visible');
        productCards.forEach(card => {
          const match = filter === 'all' || card.dataset.category === filter;
          match ? showCard(card) : hideCard(card);
        });
      }
    });
  });

  // ===== SOUS-FILTRES PC =====
  subfilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      subfilterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const sub = btn.dataset.subfilter;
      productCards.forEach(card => {
        const match = sub === 'all-pc'
          ? PC_CATS.includes(card.dataset.category)
          : card.dataset.category === sub;
        match ? showCard(card) : hideCard(card);
      });
    });
  });

  // ===== CLIC = FICHE PRODUIT (modale) =====
  productCards.forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.product-card__back-actions')) return;
      openProductModal(card.dataset.id);
    });
  });

  // ===== APPARITION AU SCROLL =====
  productCards.forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(24px)';
    card.style.transition = 'opacity 0.55s cubic-bezier(0.4,0,0.2,1), transform 0.55s cubic-bezier(0.4,0,0.2,1)';
  });

  const gridObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('.product-card').forEach((card, i) => {
          setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
          }, i * 80);
        });
        gridObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.05 });

  gridObserver.observe(grid);

  // ===== MODALE FICHE PRODUIT =====
  bindProductModal();
}

function bindProductModal() {
  const overlay = document.getElementById('product-overlay');
  const closeBtn = document.getElementById('product-modal-close');
  if (!overlay) return;

  closeBtn.addEventListener('click', closeProductModal);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeProductModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeProductModal();
  });
}

function openProductModal(id) {
  const p = PRODUCTS.find(x => String(x.id) === String(id));
  if (!p) return;

  const imgs = [p.image_url, p.image_url_2, p.image_url_3].filter(Boolean);
  const mainImg = imgs[0] || (p.image ? `images/${p.image}` : null);

  document.getElementById('pm-img-wrap').innerHTML = mainImg
    ? `<img src="${mainImg}" alt="${p.name}" id="pm-main-img" />`
    : `<div class="product-card__no-img"></div>`;

  const thumbs = document.getElementById('pm-thumbs');
  if (imgs.length > 1) {
    thumbs.innerHTML = imgs.map((u, i) =>
      `<button type="button" class="product-modal__thumb${i === 0 ? ' active' : ''}" data-src="${u}"><img src="${u}" alt="" /></button>`
    ).join('');
    thumbs.style.display = 'flex';
    thumbs.querySelectorAll('.product-modal__thumb').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById('pm-main-img').src = btn.dataset.src;
        thumbs.querySelectorAll('.product-modal__thumb').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  } else {
    thumbs.innerHTML = '';
    thumbs.style.display = 'none';
  }

  const badgeEl = document.getElementById('pm-badge');
  if (p.badge) {
    badgeEl.textContent = p.badge;
    badgeEl.className = `product-modal__badge product-card__badge--${p.badge_type || 'new'}`;
    badgeEl.style.display = '';
  } else {
    badgeEl.style.display = 'none';
  }

  document.getElementById('pm-cat').textContent = p.category_label || p.category || '';
  document.getElementById('pm-name').textContent = p.name;
  document.getElementById('pm-price').textContent = p.price || '';
  document.getElementById('pm-price-note').textContent = p.price_label || '';
  document.getElementById('pm-hint').textContent = p.hint || '';

  const specs = specsEntries(p);
  document.getElementById('pm-specs').innerHTML = specs.map(([k, v]) => `
    <div class="product-modal__spec">
      <span class="product-modal__spec-label">${k}</span>
      <span class="product-modal__spec-value">${v}</span>
    </div>`).join('');

  const orderLink = document.getElementById('pm-cta-order');
  orderLink.href = `contact.html?sujet=${encodeURIComponent(p.contact_subject || p.name)}`;
  orderLink.innerHTML = `${p.cta_label || 'Commander'} ${ARROW}`;

  document.getElementById('pm-full-link').href = `produit.html?id=${encodeURIComponent(p.id)}`;

  document.getElementById('product-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeProductModal() {
  document.getElementById('product-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

init();
