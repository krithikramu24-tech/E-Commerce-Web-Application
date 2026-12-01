/**
 * ShopFlow UI Rendering Layer
 * Sanitizes all dynamic content via escapeHtml and renders product cards,
 * cart drawer, 4-stage order tracking cards, admin tables, and API/DB snapshots.
 */
(function (global) {
  'use strict';

  var CATEGORY_VISUALS = {
    Audio: {
      bg: 'linear-gradient(135deg, #dbeafe 0%, #ede9fe 100%)',
      color: '#3730a3',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>'
    },
    Peripherals: {
      bg: 'linear-gradient(135deg, #dcfce7 0%, #d1fae5 100%)',
      color: '#065f46',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/></svg>'
    },
    Workspace: {
      bg: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
      color: '#92400e',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>'
    },
    Accessories: {
      bg: 'linear-gradient(135deg, #fce7f3 0%, #e0e7ff 100%)',
      color: '#6b21a8',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>'
    }
  };

  var TRACKING_STEPS = [
    { key: 'placed', label: 'Order Placed' },
    { key: 'processing', label: 'Processing' },
    { key: 'shipped', label: 'Shipped' },
    { key: 'delivered', label: 'Delivered' }
  ];

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(num) {
    return '$' + Number(num || 0).toFixed(2);
  }

  function formatDate(isoStr) {
    if (!isoStr) return '';
    return new Date(isoStr).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getStockBadge(stock) {
    if (stock <= 0) return '<span class="stock-pill stock-out">Out of Stock</span>';
    if (stock <= 5) return '<span class="stock-pill stock-low">Low Stock (' + stock + ')</span>';
    return '<span class="stock-pill stock-ok">In Stock (' + stock + ')</span>';
  }

  function showToast(message, type) {
    var container = document.getElementById('toast-container');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function renderCategoryChips(categories, activeCategory) {
    var container = document.getElementById('category-chips');
    container.innerHTML = categories.map(function (cat) {
      var active = cat === activeCategory ? ' active' : '';
      return '<button type="button" class="chip-btn' + active + '" data-category="' + escapeHtml(cat) + '">' + escapeHtml(cat) + '</button>';
    }).join('');
  }

  function renderCatalog(products) {
    var grid = document.getElementById('product-grid');
    var empty = document.getElementById('catalog-empty');
    document.getElementById('hero-product-count').textContent = String(products.length);

    if (!products.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = products.map(function (prod) {
      var vis = CATEGORY_VISUALS[prod.category] || CATEGORY_VISUALS.Accessories;
      var out = prod.stock <= 0;
      return (
        '<article class="product-card">' +
          '<div class="product-visual" data-action="view-product" data-id="' + escapeHtml(prod.id) + '" style="background:' + vis.bg + ';color:' + vis.color + ';">' +
            '<span class="product-cat-tag">' + escapeHtml(prod.category) + '</span>' +
            vis.svg +
          '</div>' +
          '<div class="product-body">' +
            '<div class="product-meta-row">' +
              '<span class="product-sku">' + escapeHtml(prod.sku) + '</span>' +
              getStockBadge(prod.stock) +
            '</div>' +
            '<h3 class="product-title" data-action="view-product" data-id="' + escapeHtml(prod.id) + '">' + escapeHtml(prod.name) + '</h3>' +
            '<p class="product-desc">' + escapeHtml(prod.description) + '</p>' +
            '<div class="product-footer">' +
              '<span class="product-price">' + formatMoney(prod.price) + '</span>' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="add-cart" data-id="' + escapeHtml(prod.id) + '"' + (out ? ' disabled' : '') + '>' +
                (out ? 'Sold Out' : 'Add to Cart') +
              '</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderProductDetail(prod) {
    var vis = CATEGORY_VISUALS[prod.category] || CATEGORY_VISUALS.Accessories;
    var body = document.getElementById('detail-modal-body');
    document.getElementById('detail-prod-name').textContent = prod.name;

    body.innerHTML =
      '<div class="product-visual" style="background:' + vis.bg + ';color:' + vis.color + ';border-radius:12px;margin-bottom:16px;">' +
        '<span class="product-cat-tag">' + escapeHtml(prod.category) + '</span>' +
        vis.svg +
      '</div>' +
      '<div class="product-meta-row" style="margin-bottom:10px;">' +
        '<span class="product-sku">SKU: ' + escapeHtml(prod.sku) + '</span>' +
        getStockBadge(prod.stock) +
      '</div>' +
      '<p style="margin:0 0 16px;color:var(--text-secondary);">' + escapeHtml(prod.description || 'No description provided.') + '</p>' +
      '<div class="product-footer">' +
        '<strong style="font-size:1.35rem;">' + formatMoney(prod.price) + '</strong>' +
        '<button type="button" class="btn btn-primary" data-detail-add="' + escapeHtml(prod.id) + '"' + (prod.stock <= 0 ? ' disabled' : '') + '>' +
          (prod.stock <= 0 ? 'Out of Stock' : 'Add to Cart') +
        '</button>' +
      '</div>';
  }

  function renderCart(breakdown) {
    document.getElementById('cart-count-badge').textContent = String(breakdown.itemCount);
    var container = document.getElementById('cart-items-container');
    var checkoutBtn = document.getElementById('proceed-checkout-btn');

    if (!breakdown.items.length) {
      container.innerHTML = '<div class="empty-state"><p>Your shopping cart is empty. Add products from the catalog!</p></div>';
      checkoutBtn.disabled = true;
    } else {
      checkoutBtn.disabled = false;
      container.innerHTML = breakdown.items.map(function (item) {
        return (
          '<div class="cart-item">' +
            '<div class="cart-item-info">' +
              '<strong>' + escapeHtml(item.name) + '</strong>' +
              '<span>' + formatMoney(item.price) + ' each · ' + item.stock + ' left</span>' +
            '</div>' +
            '<div class="qty-controls">' +
              '<button type="button" class="qty-btn" data-cart-delta="-1" data-id="' + escapeHtml(item.productId) + '" aria-label="Decrease quantity">-</button>' +
              '<span>' + item.qty + '</span>' +
              '<button type="button" class="qty-btn" data-cart-delta="1" data-id="' + escapeHtml(item.productId) + '" aria-label="Increase quantity">+</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    }

    document.getElementById('cart-subtotal').textContent = formatMoney(breakdown.subtotal);
    document.getElementById('cart-discount').textContent = '-' + formatMoney(breakdown.discount);
    document.getElementById('cart-discount-row').classList.toggle('hidden', breakdown.discount <= 0);
    document.getElementById('cart-shipping').textContent = breakdown.shipping === 0 && breakdown.subtotal > 0 ? 'Free' : formatMoney(breakdown.shipping);
    document.getElementById('cart-tax').textContent = formatMoney(breakdown.tax);
    document.getElementById('cart-total').textContent = formatMoney(breakdown.total);
  }

  function renderOrders(orders, currentUser) {
    var listEl = document.getElementById('orders-list');
    var emptyEl = document.getElementById('orders-empty');
    var authPrompt = document.getElementById('orders-auth-prompt');

    authPrompt.classList.toggle('hidden', Boolean(currentUser));

    if (!orders.length) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      return;
    }

    emptyEl.classList.add('hidden');
    var statusKeys = TRACKING_STEPS.map(function (s) { return s.key; });

    listEl.innerHTML = orders.map(function (order) {
      var currentIdx = statusKeys.indexOf(order.status);
      var isCancelled = order.status === 'cancelled';

      var stepperHtml = isCancelled
        ? '<div class="form-alert" style="margin:0;">This order was cancelled.</div>'
        : '<div class="order-stepper">' +
            TRACKING_STEPS.map(function (step, idx) {
              var cls = '';
              if (idx < currentIdx || order.status === 'delivered') cls = 'done';
              else if (idx === currentIdx) cls = 'current';
              return '<div class="step-item ' + cls + '"><span>Step ' + (idx + 1) + '</span><strong>' + escapeHtml(step.label) + '</strong></div>';
            }).join('') +
          '</div>';

      var itemsHtml = order.items.map(function (it) {
        return '<span class="order-item-pill">' + escapeHtml(it.name) + ' &times; ' + it.qty + ' (' + formatMoney(it.price * it.qty) + ')</span>';
      }).join('');

      var canCancel = currentUser && order.status === 'placed' && (currentUser.role === 'admin' || order.userId === currentUser.id);

      return (
        '<article class="order-card">' +
          '<div class="order-card-head">' +
            '<div class="order-id-group">' +
              '<strong>' + escapeHtml(order.id) + '</strong>' +
              '<span class="status-pill status-' + escapeHtml(order.status) + '">' + escapeHtml(order.status) + '</span>' +
              '<span class="order-date">Placed ' + escapeHtml(formatDate(order.createdAt)) + '</span>' +
            '</div>' +
            '<strong>' + formatMoney(order.total) + '</strong>' +
          '</div>' +
          stepperHtml +
          '<div class="order-items-mini">' + itemsHtml + '</div>' +
          '<div class="order-card-foot">' +
            '<span>Ship to: ' + escapeHtml(order.shippingAddress) + ' · ' + escapeHtml(order.paymentMethod) + '</span>' +
            (canCancel ? '<button type="button" class="btn btn-ghost btn-sm text-danger" data-action="cancel-order" data-id="' + escapeHtml(order.id) + '">Cancel Order</button>' : '') +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderAdminDashboard(products, orders) {
    var activeOrders = orders.filter(function (o) { return o.status !== 'cancelled'; });
    var revenue = activeOrders.reduce(function (sum, o) { return sum + Number(o.total || 0); }, 0);
    var lowStock = products.filter(function (p) { return p.stock <= 5; }).length;

    document.getElementById('kpi-revenue').textContent = formatMoney(revenue);
    document.getElementById('kpi-orders').textContent = String(orders.length);
    document.getElementById('kpi-products').textContent = String(products.length);
    document.getElementById('kpi-low-stock').textContent = String(lowStock);

    var prodTbody = document.getElementById('admin-products-tbody');
    prodTbody.innerHTML = products.map(function (p) {
      return (
        '<tr>' +
          '<td><strong>' + escapeHtml(p.name) + '</strong></td>' +
          '<td><code>' + escapeHtml(p.sku) + '</code></td>' +
          '<td>' + escapeHtml(p.category) + '</td>' +
          '<td>' + formatMoney(p.price) + '</td>' +
          '<td>' + getStockBadge(p.stock) + '</td>' +
          '<td class="text-right">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="edit-product" data-id="' + escapeHtml(p.id) + '">Edit</button> ' +
            '<button type="button" class="btn btn-ghost btn-sm text-danger" data-action="delete-product" data-id="' + escapeHtml(p.id) + '">Delete</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    var ordTbody = document.getElementById('admin-orders-tbody');
    ordTbody.innerHTML = orders.map(function (o) {
      var itemCount = o.items.reduce(function (acc, it) { return acc + it.qty; }, 0);
      return (
        '<tr>' +
          '<td><strong>' + escapeHtml(o.id) + '</strong></td>' +
          '<td>' + escapeHtml(o.customerName) + '<br><small style="color:var(--text-muted);">' + escapeHtml(o.customerEmail) + '</small></td>' +
          '<td>' + itemCount + ' item' + (itemCount === 1 ? '' : 's') + '</td>' +
          '<td><strong>' + formatMoney(o.total) + '</strong></td>' +
          '<td>' + escapeHtml(formatDate(o.createdAt)) + '</td>' +
          '<td>' +
            '<select class="inline-select" data-action="admin-order-status" data-id="' + escapeHtml(o.id) + '">' +
              global.ShopAPI.ORDER_STATUSES.map(function (st) {
                return '<option value="' + st + '"' + (o.status === st ? ' selected' : '') + '>' + st.toUpperCase() + '</option>';
              }).join('') +
            '</select>' +
          '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderApiInspector(logs, selectedTable) {
    var logList = document.getElementById('api-log-list');
    if (!logs.length) {
      logList.innerHTML = '<li class="api-log-item">No API requests recorded yet. Browse, add to cart, or sign in!</li>';
    } else {
      logList.innerHTML = logs.map(function (l) {
        var statusCls = l.status >= 400 ? 'api-status-err' : 'api-status-ok';
        return (
          '<li class="api-log-item">' +
            '<div><span class="api-method">' + escapeHtml(l.method) + '</span>' +
            '<strong>' + escapeHtml(l.path) + '</strong> ' +
            '<span class="' + statusCls + '">[' + l.status + ']</span></div>' +
            '<div style="color:var(--text-muted);margin-top:3px;">' + escapeHtml(l.detail) + ' · ' + escapeHtml(formatDate(l.timestamp)) + '</div>' +
          '</li>'
        );
      }).join('');
    }

    var snapshotEl = document.getElementById('db-snapshot-pre');
    var data = [];
    if (selectedTable === 'products') {
      data = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    } else if (selectedTable === 'orders') {
      data = global.ShopDB.readTable(global.ShopDB.KEYS.ORDERS, []);
    } else {
      data = global.ShopDB.readTable(global.ShopDB.KEYS.USERS, []).map(function (u) {
        return { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt };
      });
    }
    snapshotEl.textContent = JSON.stringify(data, null, 2);
  }

  global.ShopUI = {
    showToast: showToast,
    renderCategoryChips: renderCategoryChips,
    renderCatalog: renderCatalog,
    renderProductDetail: renderProductDetail,
    renderCart: renderCart,
    renderOrders: renderOrders,
    renderAdminDashboard: renderAdminDashboard,
    renderApiInspector: renderApiInspector
  };
})(window);
