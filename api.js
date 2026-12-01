/**
 * ShopFlow Simulated Backend REST API Layer
 * Implements async endpoints for auth, product CRUD, cart math, and order management
 * with strict role-based authorization checks and request logging.
 */
(function (global) {
  'use strict';

  var ORDER_STATUSES = ['placed', 'processing', 'shipped', 'delivered', 'cancelled'];

  function logApiCall(method, path, status, detail) {
    var logs = global.ShopDB.readTable(global.ShopDB.KEYS.API_LOGS, []);
    logs.unshift({
      id: global.ShopDB.generateId('api'),
      method: method,
      path: path,
      status: status,
      detail: detail || '',
      timestamp: new Date().toISOString()
    });
    if (logs.length > 35) {
      logs = logs.slice(0, 35);
    }
    global.ShopDB.writeTable(global.ShopDB.KEYS.API_LOGS, logs);
  }

  function getCurrentUser() {
    var session = global.ShopDB.readTable(global.ShopDB.KEYS.SESSION, null);
    if (!session || !session.userId) return null;
    var users = global.ShopDB.readTable(global.ShopDB.KEYS.USERS, []);
    return users.find(function (u) { return u.id === session.userId; }) || null;
  }

  function requireAuth() {
    var user = getCurrentUser();
    if (!user) {
      throw new Error('401 Unauthorized: Please sign in to continue.');
    }
    return user;
  }

  function requireAdmin() {
    var user = requireAuth();
    if (user.role !== 'admin') {
      throw new Error('403 Forbidden: Admin privileges are required.');
    }
    return user;
  }

  // ---- Auth Endpoints ----
  async function login(email, password) {
    var cleanEmail = (email || '').trim().toLowerCase();
    var users = global.ShopDB.readTable(global.ShopDB.KEYS.USERS, []);
    var user = users.find(function (u) { return u.email.toLowerCase() === cleanEmail; });

    if (!user) {
      logApiCall('POST', '/api/auth/login', 401, 'User not found');
      throw new Error('No account found for that email.');
    }

    var hash = await global.ShopDB.hashPassword(password || '');
    if (user.passwordHash !== hash) {
      logApiCall('POST', '/api/auth/login', 401, 'Invalid credentials');
      throw new Error('Incorrect password. Demo password is Demo@123.');
    }

    global.ShopDB.writeTable(global.ShopDB.KEYS.SESSION, { userId: user.id, role: user.role });
    logApiCall('POST', '/api/auth/login', 200, 'Signed in as ' + user.email);
    return user;
  }

  async function loginDemo(email) {
    var cleanEmail = (email || '').trim().toLowerCase();
    var users = global.ShopDB.readTable(global.ShopDB.KEYS.USERS, []);
    var user = users.find(function (u) { return u.email.toLowerCase() === cleanEmail; });
    if (!user) {
      logApiCall('POST', '/api/auth/demo', 404, 'Demo account missing');
      throw new Error('Demo user not found.');
    }
    global.ShopDB.writeTable(global.ShopDB.KEYS.SESSION, { userId: user.id, role: user.role });
    logApiCall('POST', '/api/auth/demo', 200, 'Demo sign-in (' + user.role + ')');
    return user;
  }

  async function register(payload) {
    var name = (payload.name || '').trim();
    var email = (payload.email || '').trim().toLowerCase();
    var password = payload.password || '';
    var role = payload.role === 'admin' ? 'admin' : 'user';

    if (name.length < 2) {
      logApiCall('POST', '/api/auth/register', 400, 'Name too short');
      throw new Error('Full name must be at least 2 characters.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      logApiCall('POST', '/api/auth/register', 400, 'Invalid email');
      throw new Error('Please enter a valid email address.');
    }
    if (password.length < 6) {
      logApiCall('POST', '/api/auth/register', 400, 'Weak password');
      throw new Error('Password must be at least 6 characters.');
    }

    var users = global.ShopDB.readTable(global.ShopDB.KEYS.USERS, []);
    if (users.some(function (u) { return u.email.toLowerCase() === email; })) {
      logApiCall('POST', '/api/auth/register', 409, 'Email conflict');
      throw new Error('An account with this email already exists.');
    }

    var newUser = {
      id: global.ShopDB.generateId('usr'),
      name: name,
      email: email,
      role: role,
      passwordHash: await global.ShopDB.hashPassword(password),
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    global.ShopDB.writeTable(global.ShopDB.KEYS.USERS, users);
    global.ShopDB.writeTable(global.ShopDB.KEYS.SESSION, { userId: newUser.id, role: newUser.role });
    logApiCall('POST', '/api/auth/register', 201, 'Created ' + role + ' account');
    return newUser;
  }

  function logout() {
    global.ShopDB.writeTable(global.ShopDB.KEYS.SESSION, null);
    logApiCall('POST', '/api/auth/logout', 200, 'Session cleared');
  }

  // ---- Product Endpoints ----
  async function getProducts(filters) {
    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    var opts = filters || {};

    var result = products.filter(function (p) {
      if (opts.category && opts.category !== 'All' && p.category !== opts.category) {
        return false;
      }
      if (opts.search) {
        var q = opts.search.trim().toLowerCase();
        var text = (p.name + ' ' + p.sku + ' ' + p.description).toLowerCase();
        if (text.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (opts.sort === 'price-asc') {
      result.sort(function (a, b) { return a.price - b.price; });
    } else if (opts.sort === 'price-desc') {
      result.sort(function (a, b) { return b.price - a.price; });
    } else if (opts.sort === 'stock-desc') {
      result.sort(function (a, b) { return b.stock - a.stock; });
    }

    return result;
  }

  async function createProduct(payload) {
    try {
      requireAdmin();
    } catch (err) {
      logApiCall('POST', '/api/products', 403, err.message);
      throw err;
    }

    var name = (payload.name || '').trim();
    var sku = (payload.sku || '').trim().toUpperCase();
    var price = Number(payload.price);
    var stock = parseInt(payload.stock, 10);

    if (!name || !sku || !(price > 0) || isNaN(stock) || stock < 0) {
      logApiCall('POST', '/api/products', 400, 'Invalid product fields');
      throw new Error('Valid name, SKU, positive price, and non-negative stock are required.');
    }

    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    if (products.some(function (p) { return p.sku.toUpperCase() === sku; })) {
      logApiCall('POST', '/api/products', 409, 'Duplicate SKU');
      throw new Error('A product with SKU "' + sku + '" already exists.');
    }

    var created = {
      id: global.ShopDB.generateId('prd'),
      sku: sku,
      name: name,
      category: payload.category || 'Accessories',
      price: Math.round(price * 100) / 100,
      stock: stock,
      description: (payload.description || '').trim(),
      createdAt: new Date().toISOString()
    };

    products.unshift(created);
    global.ShopDB.writeTable(global.ShopDB.KEYS.PRODUCTS, products);
    logApiCall('POST', '/api/products', 201, 'Created ' + created.sku);
    return created;
  }

  async function updateProduct(productId, payload) {
    try {
      requireAdmin();
    } catch (err) {
      logApiCall('PATCH', '/api/products/' + productId, 403, err.message);
      throw err;
    }

    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    var idx = products.findIndex(function (p) { return p.id === productId; });
    if (idx === -1) {
      logApiCall('PATCH', '/api/products/' + productId, 404, 'Not found');
      throw new Error('Product not found.');
    }

    var price = Number(payload.price);
    var stock = parseInt(payload.stock, 10);
    if (!(payload.name || '').trim() || !(payload.sku || '').trim() || !(price > 0) || isNaN(stock) || stock < 0) {
      logApiCall('PATCH', '/api/products/' + productId, 400, 'Invalid payload');
      throw new Error('Please provide valid product fields.');
    }

    products[idx] = Object.assign({}, products[idx], {
      name: payload.name.trim(),
      sku: payload.sku.trim().toUpperCase(),
      category: payload.category || products[idx].category,
      price: Math.round(price * 100) / 100,
      stock: stock,
      description: (payload.description || '').trim()
    });

    global.ShopDB.writeTable(global.ShopDB.KEYS.PRODUCTS, products);
    logApiCall('PATCH', '/api/products/' + productId, 200, 'Updated ' + products[idx].sku);
    return products[idx];
  }

  async function deleteProduct(productId) {
    try {
      requireAdmin();
    } catch (err) {
      logApiCall('DELETE', '/api/products/' + productId, 403, err.message);
      throw err;
    }

    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    var target = products.find(function (p) { return p.id === productId; });
    if (!target) {
      logApiCall('DELETE', '/api/products/' + productId, 404, 'Not found');
      throw new Error('Product not found.');
    }

    var next = products.filter(function (p) { return p.id !== productId; });
    global.ShopDB.writeTable(global.ShopDB.KEYS.PRODUCTS, next);

    // Clean removed product from cart
    var cart = getCart();
    cart.items = cart.items.filter(function (item) { return item.productId !== productId; });
    saveCart(cart);

    logApiCall('DELETE', '/api/products/' + productId, 200, 'Deleted ' + target.sku);
    return target;
  }

  // ---- Cart Operations ----
  function getCart() {
    return global.ShopDB.readTable(global.ShopDB.KEYS.CART, { items: [], promoCode: '' });
  }

  function saveCart(cart) {
    global.ShopDB.writeTable(global.ShopDB.KEYS.CART, cart);
  }

  function getCartBreakdown() {
    var cart = getCart();
    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    var detailedItems = [];
    var subtotal = 0;

    cart.items.forEach(function (entry) {
      var prod = products.find(function (p) { return p.id === entry.productId; });
      if (prod && prod.stock > 0) {
        var clampedQty = Math.min(entry.qty, prod.stock);
        subtotal += prod.price * clampedQty;
        detailedItems.push({
          productId: prod.id,
          name: prod.name,
          price: prod.price,
          stock: prod.stock,
          qty: clampedQty
        });
      }
    });

    subtotal = Math.round(subtotal * 100) / 100;
    var promoApplied = (cart.promoCode || '').toUpperCase() === 'SAVE10' && subtotal > 0;
    var discount = promoApplied ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
    var discountedSub = Math.max(0, subtotal - discount);
    var shipping = discountedSub === 0 ? 0 : (discountedSub >= 150 ? 0 : 12);
    var tax = Math.round(discountedSub * 0.08 * 100) / 100;
    var total = Math.round((discountedSub + shipping + tax) * 100) / 100;

    return {
      items: detailedItems,
      promoCode: promoApplied ? 'SAVE10' : '',
      subtotal: subtotal,
      discount: discount,
      shipping: shipping,
      tax: tax,
      total: total,
      itemCount: detailedItems.reduce(function (acc, it) { return acc + it.qty; }, 0)
    };
  }

  function addToCart(productId, deltaQty) {
    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    var prod = products.find(function (p) { return p.id === productId; });
    if (!prod || prod.stock <= 0) {
      throw new Error('This product is currently out of stock.');
    }

    var cart = getCart();
    var existing = cart.items.find(function (it) { return it.productId === productId; });
    var delta = deltaQty || 1;

    if (existing) {
      var nextQty = existing.qty + delta;
      if (nextQty <= 0) {
        cart.items = cart.items.filter(function (it) { return it.productId !== productId; });
      } else if (nextQty > prod.stock) {
        throw new Error('Only ' + prod.stock + ' units available in stock.');
      } else {
        existing.qty = nextQty;
      }
    } else if (delta > 0) {
      cart.items.push({ productId: productId, qty: Math.min(delta, prod.stock) });
    }

    saveCart(cart);
    logApiCall('POST', '/api/cart/items', 200, prod.sku + ' updated');
    return getCartBreakdown();
  }

  function applyPromoCode(code) {
    var clean = (code || '').trim().toUpperCase();
    var cart = getCart();
    if (clean !== 'SAVE10') {
      cart.promoCode = '';
      saveCart(cart);
      throw new Error('Invalid promo code. Try SAVE10 for 10% off.');
    }
    cart.promoCode = 'SAVE10';
    saveCart(cart);
    return getCartBreakdown();
  }

  // ---- Order Endpoints ----
  async function getOrders(query) {
    var user = getCurrentUser();
    var orders = global.ShopDB.readTable(global.ShopDB.KEYS.ORDERS, []);
    var search = (query || '').trim().toUpperCase();

    if (search) {
      return orders.filter(function (o) {
        var matchesId = o.id.toUpperCase().indexOf(search) !== -1;
        if (!matchesId) return false;
        if (!user) return true; // Allows guest order lookup by ID
        return user.role === 'admin' || o.userId === user.id;
      });
    }

    if (!user) return [];
    if (user.role === 'admin') return orders;
    return orders.filter(function (o) { return o.userId === user.id; });
  }

  async function placeOrder(shippingPayload) {
    var user;
    try {
      user = requireAuth();
    } catch (err) {
      logApiCall('POST', '/api/orders', 401, 'Sign-in required');
      throw err;
    }

    var breakdown = getCartBreakdown();
    if (!breakdown.items.length) {
      logApiCall('POST', '/api/orders', 400, 'Empty cart');
      throw new Error('Your shopping cart is empty.');
    }

    var name = (shippingPayload.name || '').trim();
    var email = (shippingPayload.email || '').trim();
    var address = (shippingPayload.address || '').trim();
    var city = (shippingPayload.city || '').trim();
    var zip = (shippingPayload.zip || '').trim();

    if (!name || !email || !address || !city || !zip) {
      logApiCall('POST', '/api/orders', 400, 'Incomplete shipping info');
      throw new Error('Please fill in all required shipping fields.');
    }

    // Verify & deduct inventory atomically
    var products = global.ShopDB.readTable(global.ShopDB.KEYS.PRODUCTS, []);
    breakdown.items.forEach(function (item) {
      var prod = products.find(function (p) { return p.id === item.productId; });
      if (!prod || prod.stock < item.qty) {
        logApiCall('POST', '/api/orders', 409, 'Insufficient stock');
        throw new Error('Insufficient stock for "' + item.name + '".');
      }
    });

    products = products.map(function (p) {
      var purchased = breakdown.items.find(function (it) { return it.productId === p.id; });
      if (purchased) {
        return Object.assign({}, p, { stock: p.stock - purchased.qty });
      }
      return p;
    });
    global.ShopDB.writeTable(global.ShopDB.KEYS.PRODUCTS, products);

    var orders = global.ShopDB.readTable(global.ShopDB.KEYS.ORDERS, []);
    var nextNum = 1001 + orders.length;
    var now = new Date().toISOString();

    var order = {
      id: 'ORD-' + nextNum,
      userId: user.id,
      customerName: name,
      customerEmail: email,
      shippingAddress: address + ', ' + city + ', ' + zip,
      paymentMethod: shippingPayload.paymentMethod || 'Card ending 4242',
      items: breakdown.items.map(function (it) {
        return { productId: it.productId, name: it.name, price: it.price, qty: it.qty };
      }),
      subtotal: breakdown.subtotal,
      discount: breakdown.discount,
      shipping: breakdown.shipping,
      tax: breakdown.tax,
      total: breakdown.total,
      status: 'placed',
      createdAt: now,
      updatedAt: now
    };

    orders.unshift(order);
    global.ShopDB.writeTable(global.ShopDB.KEYS.ORDERS, orders);
    saveCart({ items: [], promoCode: '' });

    logApiCall('POST', '/api/orders', 201, 'Created ' + order.id + ' ($' + order.total.toFixed(2) + ')');
    return order;
  }

  async function updateOrderStatus(orderId, nextStatus) {
    if (ORDER_STATUSES.indexOf(nextStatus) === -1) {
      throw new Error('Invalid order status.');
    }

    var user;
    try {
      user = requireAuth();
    } catch (err) {
      logApiCall('PATCH', '/api/orders/' + orderId, 401, err.message);
      throw err;
    }

    var orders = global.ShopDB.readTable(global.ShopDB.KEYS.ORDERS, []);
    var idx = orders.findIndex(function (o) { return o.id === orderId; });
    if (idx === -1) {
      logApiCall('PATCH', '/api/orders/' + orderId, 404, 'Not found');
      throw new Error('Order not found.');
    }

    var order = orders[idx];
    // Users may only cancel their own order while it is still 'placed'
    var userCancellingOwn = user.role === 'user' && order.userId === user.id && order.status === 'placed' && nextStatus === 'cancelled';
    if (user.role !== 'admin' && !userCancellingOwn) {
      logApiCall('PATCH', '/api/orders/' + orderId, 403, 'Forbidden status update');
      throw new Error('Only Admins can change order fulfillment status.');
    }

    orders[idx] = Object.assign({}, order, {
      status: nextStatus,
      updatedAt: new Date().toISOString()
    });
    global.ShopDB.writeTable(global.ShopDB.KEYS.ORDERS, orders);
    logApiCall('PATCH', '/api/orders/' + orderId, 200, 'Status -> ' + nextStatus);
    return orders[idx];
  }

  function getApiLogs() {
    return global.ShopDB.readTable(global.ShopDB.KEYS.API_LOGS, []);
  }

  function clearApiLogs() {
    global.ShopDB.writeTable(global.ShopDB.KEYS.API_LOGS, []);
  }

  global.ShopAPI = {
    ORDER_STATUSES: ORDER_STATUSES,
    getCurrentUser: getCurrentUser,
    login: login,
    loginDemo: loginDemo,
    register: register,
    logout: logout,
    getProducts: getProducts,
    createProduct: createProduct,
    updateProduct: updateProduct,
    deleteProduct: deleteProduct,
    getCartBreakdown: getCartBreakdown,
    addToCart: addToCart,
    applyPromoCode: applyPromoCode,
    getOrders: getOrders,
    placeOrder: placeOrder,
    updateOrderStatus: updateOrderStatus,
    getApiLogs: getApiLogs,
    clearApiLogs: clearApiLogs
  };
})(window);
