/**
 * ShopFlow Application Controller
 */
(function (global) {
  'use strict';

  var CATEGORIES = ['All', 'Audio', 'Peripherals', 'Workspace', 'Accessories'];

  var state = {
    route: 'catalog',
    category: 'All',
    search: '',
    sort: 'featured',
    orderSearch: '',
    adminTab: 'products',
    dbTable: 'products'
  };

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(global.ShopDB.KEYS.THEME, theme);
    var isDark = theme === 'dark';
    document.getElementById('icon-sun').classList.toggle('hidden', !isDark);
    document.getElementById('icon-moon').classList.toggle('hidden', isDark);
  }

  function showAlert(id, msg) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('hidden', !msg);
  }

  function updateAuthHeader() {
    var user = global.ShopAPI.getCurrentUser();
    var authSlot = document.getElementById('auth-header-slot');
    var userSlot = document.getElementById('user-header-slot');
    var adminNavBtn = document.getElementById('nav-admin-btn');

    if (user) {
      authSlot.classList.add('hidden');
      userSlot.classList.remove('hidden');
      document.getElementById('header-avatar').textContent = user.name.slice(0, 2).toUpperCase();
      document.getElementById('header-user-name').textContent = user.name;
      var roleEl = document.getElementById('header-user-role');
      roleEl.textContent = user.role;
      roleEl.className = 'role-pill role-' + user.role;
      adminNavBtn.classList.toggle('hidden', user.role !== 'admin');
    } else {
      authSlot.classList.remove('hidden');
      userSlot.classList.add('hidden');
      adminNavBtn.classList.add('hidden');
      if (state.route === 'admin') {
        state.route = 'catalog';
      }
    }
  }

  async function renderAll() {
    updateAuthHeader();
    var user = global.ShopAPI.getCurrentUser();

    document.querySelectorAll('.nav-link').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-route') === state.route);
    });

    document.getElementById('view-catalog').classList.toggle('hidden', state.route !== 'catalog');
    document.getElementById('view-orders').classList.toggle('hidden', state.route !== 'orders');
    document.getElementById('view-admin').classList.toggle('hidden', state.route !== 'admin');
    document.getElementById('view-api-inspector').classList.toggle('hidden', state.route !== 'api-inspector');

    var cartBreakdown = global.ShopAPI.getCartBreakdown();
    global.ShopUI.renderCart(cartBreakdown);

    if (state.route === 'catalog') {
      global.ShopUI.renderCategoryChips(CATEGORIES, state.category);
      var products = await global.ShopAPI.getProducts({
        category: state.category,
        search: state.search,
        sort: state.sort
      });
      global.ShopUI.renderCatalog(products);
    } else if (state.route === 'orders') {
      var orders = await global.ShopAPI.getOrders(state.orderSearch);
      global.ShopUI.renderOrders(orders, user);
    } else if (state.route === 'admin') {
      if (!user || user.role !== 'admin') {
        state.route = 'catalog';
        return renderAll();
      }
      var allProducts = await global.ShopAPI.getProducts({});
      var allOrders = await global.ShopAPI.getOrders('');
      global.ShopUI.renderAdminDashboard(allProducts, allOrders);
      document.getElementById('admin-products-panel').classList.toggle('hidden', state.adminTab !== 'products');
      document.getElementById('admin-orders-panel').classList.toggle('hidden', state.adminTab !== 'orders');
      document.querySelectorAll('.admin-tab').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-admin-tab') === state.adminTab);
      });
    } else if (state.route === 'api-inspector') {
      global.ShopUI.renderApiInspector(global.ShopAPI.getApiLogs(), state.dbTable);
    }
  }

  function openCartDrawer(open) {
    document.getElementById('cart-drawer').classList.toggle('hidden', !open);
    document.getElementById('cart-backdrop').classList.toggle('hidden', !open);
  }

  function openAuthModal(open) {
    showAlert('login-error', '');
    showAlert('register-error', '');
    document.getElementById('auth-modal').classList.toggle('hidden', !open);
  }

  function openCheckoutModal(open) {
    if (open) {
      var user = global.ShopAPI.getCurrentUser();
      if (!user) {
        openCartDrawer(false);
        openAuthModal(true);
        global.ShopUI.showToast('Please sign in to place your order.', 'info');
        return;
      }
      var breakdown = global.ShopAPI.getCartBreakdown();
      document.getElementById('chk-name').value = user.name;
      document.getElementById('chk-email').value = user.email;
      document.getElementById('chk-items-count').textContent = String(breakdown.itemCount);
      document.getElementById('chk-total-amount').textContent = '$' + breakdown.total.toFixed(2);
      showAlert('checkout-error', '');
    }
    document.getElementById('checkout-modal').classList.toggle('hidden', !open);
  }

  async function openProductModal(productId) {
    showAlert('product-form-error', '');
    if (productId) {
      var products = await global.ShopAPI.getProducts({});
      var prod = products.find(function (p) { return p.id === productId; });
      if (!prod) return;
      document.getElementById('product-modal-title').textContent = 'Edit Product';
      document.getElementById('prod-id').value = prod.id;
      document.getElementById('prod-name').value = prod.name;
      document.getElementById('prod-sku').value = prod.sku;
      document.getElementById('prod-category').value = prod.category;
      document.getElementById('prod-price').value = prod.price;
      document.getElementById('prod-stock').value = prod.stock;
      document.getElementById('prod-description').value = prod.description || '';
    } else {
      document.getElementById('product-modal-title').textContent = 'Add Product';
      document.getElementById('prod-id').value = '';
      document.getElementById('product-form').reset();
    }
    document.getElementById('product-modal').classList.remove('hidden');
  }

  function closeProductModal() {
    document.getElementById('product-modal').classList.add('hidden');
  }

  function bindEvents() {
    // Mobile nav toggle
    document.getElementById('mobile-menu-btn').addEventListener('click', function () {
      document.getElementById('main-nav').classList.toggle('open');
    });

    // Navigation routes
    document.querySelectorAll('[data-route]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        state.route = el.getAttribute('data-route');
        document.getElementById('main-nav').classList.remove('open');
        window.scrollTo(0, 0);
        renderAll();
      });
    });

    // Theme toggle
    document.getElementById('theme-toggle-btn').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(cur === 'light' ? 'dark' : 'light');
    });

    // Hero buttons
    document.getElementById('hero-shop-btn').addEventListener('click', function () {
      document.getElementById('catalog-controls').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('hero-demo-admin-btn').addEventListener('click', async function () {
      var user = await global.ShopAPI.loginDemo('admin@shopflow.dev');
      state.route = 'admin';
      window.scrollTo(0, 0);
      await renderAll();
      global.ShopUI.showToast('Signed in as Admin (' + user.name + ')', 'success');
    });

    document.getElementById('hero-demo-user-btn').addEventListener('click', async function () {
      var user = await global.ShopAPI.loginDemo('user@shopflow.dev');
      await renderAll();
      global.ShopUI.showToast('Signed in as Customer (' + user.name + ')', 'success');
    });

    // Auth modal & tabs
    document.getElementById('open-auth-btn').addEventListener('click', function () { openAuthModal(true); });
    document.getElementById('orders-signin-btn').addEventListener('click', function () { openAuthModal(true); });
    document.getElementById('close-auth-modal-btn').addEventListener('click', function () { openAuthModal(false); });

    document.getElementById('auth-tab-login').addEventListener('click', function () {
      this.classList.add('active');
      document.getElementById('auth-tab-register').classList.remove('active');
      document.getElementById('login-form').classList.remove('hidden');
      document.getElementById('register-form').classList.add('hidden');
    });

    document.getElementById('auth-tab-register').addEventListener('click', function () {
      this.classList.add('active');
      document.getElementById('auth-tab-login').classList.remove('active');
      document.getElementById('register-form').classList.remove('hidden');
      document.getElementById('login-form').classList.add('hidden');
    });

    document.querySelectorAll('[data-demo-email]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var user = await global.ShopAPI.loginDemo(btn.getAttribute('data-demo-email'));
        openAuthModal(false);
        await renderAll();
        global.ShopUI.showToast('Signed in as ' + user.name + ' (' + user.role + ')', 'success');
      });
    });

    document.getElementById('login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAlert('login-error', '');
      try {
        var user = await global.ShopAPI.login(
          document.getElementById('login-email').value,
          document.getElementById('login-password').value
        );
        openAuthModal(false);
        await renderAll();
        global.ShopUI.showToast('Welcome back, ' + user.name + '!', 'success');
      } catch (err) {
        showAlert('login-error', err.message);
      }
    });

    document.getElementById('register-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAlert('register-error', '');
      try {
        var user = await global.ShopAPI.register({
          name: document.getElementById('register-name').value,
          email: document.getElementById('register-email').value,
          password: document.getElementById('register-password').value,
          role: document.getElementById('register-role').value
        });
        openAuthModal(false);
        await renderAll();
        global.ShopUI.showToast('Account created for ' + user.name + '!', 'success');
      } catch (err) {
        showAlert('register-error', err.message);
      }
    });

    document.getElementById('logout-btn').addEventListener('click', function () {
      global.ShopAPI.logout();
      renderAll();
      global.ShopUI.showToast('Signed out.', 'info');
    });

    // Catalog search, categories, sort
    document.getElementById('catalog-search').addEventListener('input', function (e) {
      state.search = e.target.value;
      renderAll();
    });

    document.getElementById('category-chips').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-category]');
      if (!btn) return;
      state.category = btn.getAttribute('data-category');
      renderAll();
    });

    document.getElementById('catalog-sort').addEventListener('change', function (e) {
      state.sort = e.target.value;
      renderAll();
    });

    // Product grid actions
    document.getElementById('product-grid').addEventListener('click', async function (e) {
      var addBtn = e.target.closest('[data-action="add-cart"]');
      if (addBtn) {
        try {
          var breakdown = global.ShopAPI.addToCart(addBtn.getAttribute('data-id'), 1);
          global.ShopUI.renderCart(breakdown);
          global.ShopUI.showToast('Added to cart!', 'success');
        } catch (err) {
          global.ShopUI.showToast(err.message, 'error');
        }
        return;
      }

      var viewEl = e.target.closest('[data-action="view-product"]');
      if (viewEl) {
        var products = await global.ShopAPI.getProducts({});
        var prod = products.find(function (p) { return p.id === viewEl.getAttribute('data-id'); });
        if (prod) {
          global.ShopUI.renderProductDetail(prod);
          document.getElementById('product-detail-modal').classList.remove('hidden');
        }
      }
    });

    // Product detail modal
    document.getElementById('close-detail-modal-btn').addEventListener('click', function () {
      document.getElementById('product-detail-modal').classList.add('hidden');
    });
    document.getElementById('detail-modal-body').addEventListener('click', function (e) {
      var addId = e.target.getAttribute('data-detail-add');
      if (!addId) return;
      try {
        var breakdown = global.ShopAPI.addToCart(addId, 1);
        global.ShopUI.renderCart(breakdown);
        document.getElementById('product-detail-modal').classList.add('hidden');
        openCartDrawer(true);
        global.ShopUI.showToast('Added to cart!', 'success');
      } catch (err) {
        global.ShopUI.showToast(err.message, 'error');
      }
    });

    // Cart drawer
    document.getElementById('cart-open-btn').addEventListener('click', function () { openCartDrawer(true); });
    document.getElementById('cart-close-btn').addEventListener('click', function () { openCartDrawer(false); });
    document.getElementById('cart-backdrop').addEventListener('click', function () { openCartDrawer(false); });

    document.getElementById('cart-items-container').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cart-delta]');
      if (!btn) return;
      try {
        var breakdown = global.ShopAPI.addToCart(btn.getAttribute('data-id'), Number(btn.getAttribute('data-cart-delta')));
        global.ShopUI.renderCart(breakdown);
      } catch (err) {
        global.ShopUI.showToast(err.message, 'error');
      }
    });

    document.getElementById('apply-promo-btn').addEventListener('click', function () {
      var feedback = document.getElementById('promo-feedback');
      try {
        var breakdown = global.ShopAPI.applyPromoCode(document.getElementById('promo-input').value);
        global.ShopUI.renderCart(breakdown);
        feedback.style.color = 'var(--success)';
        feedback.textContent = 'Promo SAVE10 applied (10% off)!';
      } catch (err) {
        global.ShopUI.renderCart(global.ShopAPI.getCartBreakdown());
        feedback.style.color = 'var(--danger)';
        feedback.textContent = err.message;
      }
    });

    document.getElementById('proceed-checkout-btn').addEventListener('click', function () {
      openCartDrawer(false);
      openCheckoutModal(true);
    });

    // Checkout modal
    document.getElementById('close-checkout-btn').addEventListener('click', function () { openCheckoutModal(false); });
    document.getElementById('cancel-checkout-btn').addEventListener('click', function () {
      openCheckoutModal(false);
      openCartDrawer(true);
    });

    document.getElementById('checkout-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAlert('checkout-error', '');
      try {
        var order = await global.ShopAPI.placeOrder({
          name: document.getElementById('chk-name').value,
          email: document.getElementById('chk-email').value,
          address: document.getElementById('chk-address').value,
          city: document.getElementById('chk-city').value,
          zip: document.getElementById('chk-zip').value,
          paymentMethod: document.getElementById('chk-payment').value
        });
        openCheckoutModal(false);
        state.route = 'orders';
        state.orderSearch = '';
        document.getElementById('order-search-input').value = '';
        window.scrollTo(0, 0);
        await renderAll();
        global.ShopUI.showToast('Order ' + order.id + ' placed!', 'success');
      } catch (err) {
        showAlert('checkout-error', err.message);
      }
    });

    // Order tracking lookup & cancel
    document.getElementById('order-search-input').addEventListener('input', function (e) {
      state.orderSearch = e.target.value;
      renderAll();
    });

    document.getElementById('orders-list').addEventListener('click', async function (e) {
      var btn = e.target.closest('[data-action="cancel-order"]');
      if (!btn) return;
      try {
        await global.ShopAPI.updateOrderStatus(btn.getAttribute('data-id'), 'cancelled');
        await renderAll();
        global.ShopUI.showToast('Order cancelled.', 'info');
      } catch (err) {
        global.ShopUI.showToast(err.message, 'error');
      }
    });

    // Admin tabs & CRUD
    document.querySelectorAll('.admin-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.adminTab = tab.getAttribute('data-admin-tab');
        renderAll();
      });
    });

    document.getElementById('admin-add-product-btn').addEventListener('click', function () {
      openProductModal(null);
    });
    document.getElementById('close-product-modal-btn').addEventListener('click', closeProductModal);
    document.getElementById('cancel-product-modal-btn').addEventListener('click', closeProductModal);

    document.getElementById('product-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      showAlert('product-form-error', '');
      var prodId = document.getElementById('prod-id').value;
      var payload = {
        name: document.getElementById('prod-name').value,
        sku: document.getElementById('prod-sku').value,
        category: document.getElementById('prod-category').value,
        price: document.getElementById('prod-price').value,
        stock: document.getElementById('prod-stock').value,
        description: document.getElementById('prod-description').value
      };

      try {
        if (prodId) {
          await global.ShopAPI.updateProduct(prodId, payload);
          global.ShopUI.showToast('Product updated.', 'success');
        } else {
          await global.ShopAPI.createProduct(payload);
          global.ShopUI.showToast('Product added to catalog!', 'success');
        }
        closeProductModal();
        await renderAll();
      } catch (err) {
        showAlert('product-form-error', err.message);
      }
    });

    document.getElementById('view-admin').addEventListener('click', async function (e) {
      var editBtn = e.target.closest('[data-action="edit-product"]');
      if (editBtn) {
        openProductModal(editBtn.getAttribute('data-id'));
        return;
      }
      var delBtn = e.target.closest('[data-action="delete-product"]');
      if (delBtn) {
        try {
          var deleted = await global.ShopAPI.deleteProduct(delBtn.getAttribute('data-id'));
          await renderAll();
          global.ShopUI.showToast('Removed "' + deleted.name + '"', 'info');
        } catch (err) {
          global.ShopUI.showToast(err.message, 'error');
        }
      }
    });

    document.getElementById('view-admin').addEventListener('change', async function (e) {
      var select = e.target.closest('[data-action="admin-order-status"]');
      if (!select) return;
      try {
        await global.ShopAPI.updateOrderStatus(select.getAttribute('data-id'), select.value);
        await renderAll();
        global.ShopUI.showToast('Order status updated to ' + select.value.toUpperCase(), 'success');
      } catch (err) {
        global.ShopUI.showToast(err.message, 'error');
        renderAll();
      }
    });

    // API & DB Inspector
    document.getElementById('db-table-select').addEventListener('change', function (e) {
      state.dbTable = e.target.value;
      renderAll();
    });
    document.getElementById('clear-api-log-btn').addEventListener('click', function () {
      global.ShopAPI.clearApiLogs();
      renderAll();
    });
  }

  async function bootstrap() {
    applyTheme(localStorage.getItem(global.ShopDB.KEYS.THEME) || 'light');
    await global.ShopDB.seedIfEmpty();
    bindEvents();
    await renderAll();
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
