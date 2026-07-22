/* ============================================================
   DELHI MUSLIM RESTAURANT — Main Script
   Vanilla JS — Menu, Cart, WhatsApp Checkout, UI interactions
   ============================================================ */

(() => {
  'use strict';

  /* ---------------- Config ---------------- */
  const WHATSAPP_NUMBER = '923122753117'; // 03122753117 in international format (Pakistan +92)
  const CART_STORAGE_KEY = 'dmr_cart_v1';

  const CATEGORY_LABELS = {
    all: 'All',
    bbq: 'BBQ',
    karahi: 'Karahi',
    fastfood: 'Fast Food',
    fry: 'Fry ',
    special: 'Special Items',
    rolls: 'Rolls',
    extras: 'Extras'
  };

  /* ---------------- State ---------------- */
  let MENU_ITEMS = [];
  let cart = loadCart();
  let activeCategory = 'all';
  let searchTerm = '';
  const cardQuantities = {}; // id -> pending quantity before add-to-cart

  /* ---------------- Utilities ---------------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const formatRs = (n) => `Rs ${Number(n).toLocaleString('en-PK')}`;

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) { /* ignore quota errors */ }
  }

  /* ---------------- Fetch Menu Data ---------------- */
  async function loadMenuData() {
    try {
      const res = await fetch('menu-data.json');
      MENU_ITEMS = await res.json();
    } catch (err) {
      console.error('Failed to load menu data', err);
      MENU_ITEMS = [];
    }
    MENU_ITEMS.forEach(item => { cardQuantities[item.id] = 1; });
    renderCategoryTabs();
    renderMenu();
    initRevealObserver();
  }

  /* ---------------- Header Scroll ---------------- */
  function initHeaderScroll() {
    const header = $('.site-header');
    const onScroll = () => {
      if (window.scrollY > 40) header.classList.add('scrolled');
      else header.classList.remove('scrolled');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- Mobile Nav ---------------- */
  function initMobileNav() {
    const burger = $('#hamburgerBtn');
    const drawer = $('#mobileNav');
    const scrim = $('#navScrim');

    function open() {
      burger.classList.add('open');
      drawer.classList.add('open');
      scrim.classList.add('show');
      document.body.classList.add('no-scroll');
    }
    function close() {
      burger.classList.remove('open');
      drawer.classList.remove('open');
      scrim.classList.remove('show');
      document.body.classList.remove('no-scroll');
    }
    burger.addEventListener('click', () => {
      burger.classList.contains('open') ? close() : open();
    });
    scrim.addEventListener('click', close);
    $$('#mobileNav a').forEach(a => a.addEventListener('click', close));
  }

  /* ---------------- Category Tabs ---------------- */
  function renderCategoryTabs() {
    const wrap = $('#categoryTabs');
    const cats = ['all', ...new Set(MENU_ITEMS.map(i => i.category))];
    wrap.innerHTML = cats.map(cat => `
      <button class="cat-tab ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">
        ${CATEGORY_LABELS[cat] || cat}
      </button>
    `).join('');

    $$('.cat-tab', wrap).forEach(btn => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        $$('.cat-tab', wrap).forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderMenu();
      });
    });
  }

  /* ---------------- Search ---------------- */
  function initSearch() {
    const input = $('#menuSearch');
    input.addEventListener('input', () => {
      searchTerm = input.value.trim().toLowerCase();
      renderMenu();
    });
  }

  /* ---------------- Render Menu ---------------- */
  function renderMenu() {
    const grid = $('#menuGrid');
    const emptyState = $('#menuEmpty');

    let items = MENU_ITEMS;
    if (activeCategory !== 'all') {
      items = items.filter(i => i.category === activeCategory);
    }
    if (searchTerm) {
      items = items.filter(i =>
        i.name.toLowerCase().includes(searchTerm) ||
        i.description.toLowerCase().includes(searchTerm)
      );
    }

    if (!items.length) {
      grid.innerHTML = '';
      emptyState.classList.add('show');
      return;
    }
    emptyState.classList.remove('show');

    grid.innerHTML = items.map((item, idx) => cardTemplate(item, idx)).join('');

    // Bind interactions
    $$('.food-card', grid).forEach(card => {
      const id = Number(card.dataset.id);
      const minusBtn = $('.qty-minus', card);
      const plusBtn = $('.qty-plus', card);
      const qtyVal = $('.qty-val', card);
      const addBtn = $('.add-cart-btn', card);

      minusBtn.addEventListener('click', () => {
        cardQuantities[id] = Math.max(1, (cardQuantities[id] || 1) - 1);
        qtyVal.textContent = cardQuantities[id];
      });
      plusBtn.addEventListener('click', () => {
        cardQuantities[id] = Math.min(99, (cardQuantities[id] || 1) + 1);
        qtyVal.textContent = cardQuantities[id];
      });
      addBtn.addEventListener('click', (e) => {
        addToCart(id, cardQuantities[id] || 1);
        spawnRipple(e, addBtn);
        addBtn.classList.add('added');
        addBtn.textContent = 'Added ✓';
        setTimeout(() => {
          addBtn.classList.remove('added');
          addBtn.textContent = 'Add to Cart';
        }, 1100);
        cardQuantities[id] = 1;
        qtyVal.textContent = 1;
      });
    });

    initRevealObserver();
  }

  function cardTemplate(item, idx) {
    return `
      <article class="food-card reveal" data-id="${item.id}" style="transition-delay:${Math.min(idx % 8, 8) * 40}ms">
        <div class="food-img">
          <span class="food-cat-chip">${CATEGORY_LABELS[item.category] || item.category}</span>
          <img src="${item.image}" alt="${item.name}" loading="lazy" width="500" height="400">
        </div>
        <div class="food-body">
          <h3 class="food-name">${item.name}</h3>
          <p class="food-desc">${item.description}</p>
          <div class="food-price">${formatRs(item.price)} <small>/ plate</small></div>
          <div class="food-footer">
            <div class="qty-control" aria-label="Quantity selector">
              <button class="qty-minus" aria-label="Decrease quantity" type="button">−</button>
              <span class="qty-val">${cardQuantities[item.id] || 1}</span>
              <button class="qty-plus" aria-label="Increase quantity" type="button">+</button>
            </div>
            <button class="add-cart-btn ripple" type="button">Add to Cart</button>
          </div>
        </div>
      </article>
    `;
  }

  /* ---------------- Ripple Effect ---------------- */
  function spawnRipple(e, el) {
    const rect = el.getBoundingClientRect();
    const ripple = document.createElement('span');
    const size = Math.max(rect.width, rect.height);
    const x = (e.clientX || rect.left + rect.width / 2) - rect.left - size / 2;
    const y = (e.clientY || rect.top + rect.height / 2) - rect.top - size / 2;
    ripple.className = 'ripple-fx';
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    el.appendChild(ripple);
    setTimeout(() => ripple.remove(), 650);
  }

  /* ---------------- Cart Logic ---------------- */
  function addToCart(id, qty = 1) {
    const item = MENU_ITEMS.find(i => i.id === id);
    if (!item) return;
    if (cart[id]) {
      cart[id].qty += qty;
    } else {
      cart[id] = { ...item, qty };
    }
    saveCart();
    updateCartUI();

     // Automatically open cart
  document.getElementById("cartDrawer").classList.add("open");
  document.getElementById("cartOverlay").classList.add("show");
  document.body.classList.add("no-scroll");

    showToast(`${item.name} added to cart`);
  }

  function changeQty(id, delta) {
    if (!cart[id]) return;
    cart[id].qty += delta;
    if (cart[id].qty <= 0) delete cart[id];
    saveCart();
    updateCartUI();
  }

  function removeItem(id) {
    delete cart[id];
    saveCart();
    updateCartUI();
  }

  function clearCart() {
    cart = {};
    saveCart();
    updateCartUI();
  }

  function getCartCount() {
    return Object.values(cart).reduce((sum, i) => sum + i.qty, 0);
  }

  function getCartTotal() {
    return Object.values(cart).reduce((sum, i) => sum + i.qty * i.price, 0);
  }

  function updateCartUI() {
    // Badge
    const count = getCartCount();
    $$('.cart-badge').forEach(badge => {
      badge.textContent = count;
      badge.classList.toggle('show', count > 0);
    });

    // Items list
    const list = $('#cartItems');
    const emptyEl = $('#cartEmpty');
    const items = Object.values(cart);

    if (!items.length) {
      list.innerHTML = '';
      emptyEl.classList.add('show');
    } else {
      emptyEl.classList.remove('show');
      list.innerHTML = items.map(i => `
        <div class="cart-item" data-id="${i.id}">
          <img src="${i.image}" alt="${i.name}" loading="lazy" width="64" height="64">
          <div class="cart-item-info">
            <h5>${i.name}</h5>
            <div class="price">${formatRs(i.price)}</div>
            <div class="cart-item-row">
              <div class="qty-control">
                <button class="qty-minus" type="button" aria-label="Decrease">−</button>
                <span class="qty-val">${i.qty}</span>
                <button class="qty-plus" type="button" aria-label="Increase">+</button>
              </div>
              <button class="cart-item-remove" type="button">Remove</button>
            </div>
          </div>
        </div>
      `).join('');

      $$('.cart-item', list).forEach(row => {
        const id = Number(row.dataset.id);
        $('.qty-minus', row).addEventListener('click', () => changeQty(id, -1));
        $('.qty-plus', row).addEventListener('click', () => changeQty(id, 1));
        $('.cart-item-remove', row).addEventListener('click', () => removeItem(id));
      });
    }

    // Totals
    const subtotal = getCartTotal();
    $('#cartSubtotal').textContent = formatRs(subtotal);
    $('#cartTotal').textContent = formatRs(subtotal);
  }

  /* ---------------- Cart Drawer ---------------- */
  function initCartDrawer() {
    const drawer = $('#cartDrawer');
    const overlay = $('#cartOverlay');

    function open() {
      drawer.classList.add('open');
      overlay.classList.add('show');
      document.body.classList.add('no-scroll');
    }
    function close() {
      drawer.classList.remove('open');
      overlay.classList.remove('show');
      document.body.classList.remove('no-scroll');
    }

    $$('.js-open-cart').forEach(btn => btn.addEventListener('click', open));
    $('#cartCloseBtn').addEventListener('click', close);
    overlay.addEventListener('click', close);
    $('#cartClearBtn').addEventListener('click', () => {
      if (confirm('Clear all items from your cart?')) clearCart();
    });

    window.__closeCart = close;
  }

  /* ---------------- Checkout Modal + WhatsApp ---------------- */
  function initCheckout() {
    const modalOverlay = $('#checkoutModal');
    const openBtn = $('#checkoutBtn');
    const cancelBtn = $('#checkoutCancelBtn');
    const form = $('#checkoutForm');

    function openModal() {
      if (!Object.keys(cart).length) {
        showToast('Your cart is empty. Add some delicious items first!');
        return;
      }
      modalOverlay.classList.add('show');
    }
    function closeModal() {
      modalOverlay.classList.remove('show');
    }

    openBtn.addEventListener('click', openModal);
    cancelBtn.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#custName').value.trim();
      const phone = $('#custPhone').value.trim();
      const address = $('#custAddress').value.trim();

      const message = buildWhatsAppMessage(name, phone, address);
      const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank');
      closeModal();
      if (window.__closeCart) window.__closeCart();
    });
  }

  function buildWhatsAppMessage(name, phone, address) {
    const items = Object.values(cart);
    const lines = items.map((i, idx) =>
      `${idx + 1}. ${i.name} ×${i.qty} - Rs ${(i.qty * i.price).toLocaleString('en-PK')}`
    );
    const total = getCartTotal();

    return [
      'Hello Delhi Muslim Restaurant,',
      '',
      "I'd like to place an order.",
      '',
      ...lines,
      '',
      `Total: Rs ${total.toLocaleString('en-PK')}`,
      '',
      `Customer Name: ${name || '-'}`,
      `Phone: ${phone || '-'}`,
      `Delivery Address: ${address || '-'}`,
      '',
      'Please confirm my order.'
    ].join('\n');
  }

  /* ---------------- Floating WhatsApp Button (general inquiry) ---------------- */
  function initFloatingWhatsApp() {
    const btn = $('#waFloat');
    btn.addEventListener('click', () => {
      const msg = 'Hello Delhi Muslim Restaurant, I would like to know more about your menu.';
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank');
    });
  }

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function showToast(msg) {
    const toast = $('#toast');
    $('#toastMsg').textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  /* ---------------- Reveal on Scroll ---------------- */
  let revealObserver = null;
  function initRevealObserver() {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal, .reveal-scale').forEach(el => el.classList.add('in'));
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    }
    $$('.reveal:not(.in), .reveal-scale:not(.in)').forEach(el => revealObserver.observe(el));
  }

  /* ---------------- Reviews Carousel ---------------- */
  function initReviewsCarousel() {
    const track = $('#reviewsTrack');
    const dotsWrap = $('#reviewsDots');
    if (!track) return;
    const cards = $$('.review-card', track);
    let index = 0;
    let autoTimer = null;

    dotsWrap.innerHTML = cards.map((_, i) => `<button class="rdot ${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Go to review ${i + 1}"></button>`).join('');
    const dots = $$('.rdot', dotsWrap);

    function goTo(i) {
      index = (i + cards.length) % cards.length;
      const cardWidth = cards[0].getBoundingClientRect().width + 18;
      track.style.transform = `translateX(${-index * cardWidth}px)`;
      dots.forEach((d, di) => d.classList.toggle('active', di === index));
    }

    dots.forEach(d => d.addEventListener('click', () => { goTo(Number(d.dataset.i)); restartAuto(); }));

    function restartAuto() {
      clearInterval(autoTimer);
      autoTimer = setInterval(() => goTo(index + 1), 4500);
    }

    window.addEventListener('resize', () => goTo(index));
    restartAuto();
  }

  /* ---------------- Gallery Lightbox ---------------- */
  function initGalleryLightbox() {
    const lightbox = $('#lightbox');
    const lightboxImg = $('#lightboxImg');
    $$('.gallery-item').forEach(item => {
      item.addEventListener('click', () => {
        const img = $('img', item);
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightbox.classList.add('show');
      });
    });
    $('#lightboxClose').addEventListener('click', () => lightbox.classList.remove('show'));
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) lightbox.classList.remove('show');
    });
  }

  /* ---------------- Hero CTA ---------------- */
  function initHeroCta() {
    const btn = $('#heroOrderBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const target = document.getElementById('menu');
      const headerH = $('.site-header').offsetHeight;
      const y = target.getBoundingClientRect().top + window.scrollY - headerH + 1;
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  }

  /* ---------------- Smooth Anchor Scroll offset for sticky header ---------------- */
  function initAnchorLinks() {
    $$('a[href^="#"]').forEach(link => {
      link.addEventListener('click', (e) => {
        const id = link.getAttribute('href').slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (!target) return;
        e.preventDefault();
        const headerH = $('.site-header').offsetHeight;
        const y = target.getBoundingClientRect().top + window.scrollY - headerH + 1;
        window.scrollTo({ top: y, behavior: 'smooth' });
      });
    });
  }

  /* ---------------- Init ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initHeaderScroll();
    initMobileNav();
    initSearch();
    initCartDrawer();
    initCheckout();
    initFloatingWhatsApp();
    initReviewsCarousel();
    initGalleryLightbox();
    initAnchorLinks();
    initHeroCta();
    updateCartUI();
    loadMenuData();

    // Reveal for static sections present at load
    initRevealObserver();

    // Set current year in footer
    const yearEl = $('#currentYear');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  });
})();