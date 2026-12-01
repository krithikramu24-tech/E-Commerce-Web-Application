/**
 * ShopFlow Client-Side Database Engine
 * Persists normalized tables (products, users, orders, cart, session, api_logs)
 * in localStorage with initial seed data.
 */
(function (global) {
  'use strict';

  var KEYS = {
    PRODUCTS: 'shopflow_db_products_v1',
    USERS: 'shopflow_db_users_v1',
    ORDERS: 'shopflow_db_orders_v1',
    CART: 'shopflow_db_cart_v1',
    SESSION: 'shopflow_db_session_v1',
    API_LOGS: 'shopflow_db_apilogs_v1',
    THEME: 'shopflow_theme_v1'
  };

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function readTable(key, fallback) {
    return safeParse(localStorage.getItem(key), fallback);
  }

  function writeTable(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function generateId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function fallbackHash(str) {
    var hash = 2166136261;
    for (var i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return 'fh_' + (hash >>> 0).toString(16);
  }

  async function hashPassword(password) {
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      try {
        var bytes = new global.TextEncoder().encode('shopflow_salt:' + password);
        var digest = await global.crypto.subtle.digest('SHA-256', bytes);
        return 'sha256_' + Array.from(new Uint8Array(digest)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      } catch (err) {
        return fallbackHash('shopflow_salt:' + password);
      }
    }
    return fallbackHash('shopflow_salt:' + password);
  }

  async function seedIfEmpty() {
    if (!readTable(KEYS.USERS, null)) {
      var demoHash = await hashPassword('Demo@123');
      writeTable(KEYS.USERS, [
        {
          id: 'usr_admin_1',
          name: 'Elena Vance',
          email: 'admin@shopflow.dev',
          role: 'admin',
          passwordHash: demoHash,
          createdAt: new Date().toISOString()
        },
        {
          id: 'usr_cust_1',
          name: 'Marcus Chen',
          email: 'user@shopflow.dev',
          role: 'user',
          passwordHash: demoHash,
          createdAt: new Date().toISOString()
        }
      ]);
    }

    if (!readTable(KEYS.PRODUCTS, null)) {
      writeTable(KEYS.PRODUCTS, [
        {
          id: 'prd_01',
          sku: 'SF-AUD-01',
          name: 'Studio ANC Wireless Headphones',
          category: 'Audio',
          price: 189.00,
          stock: 14,
          description: 'Active noise-canceling over-ear headphones with 40-hour battery life and multipoint Bluetooth.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_02',
          sku: 'SF-PER-02',
          name: 'Tactile 75% Mechanical Keyboard',
          category: 'Peripherals',
          price: 129.50,
          stock: 9,
          description: 'Hot-swappable aluminum mechanical keyboard with PBT keycaps and per-key white backlight.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_03',
          sku: 'SF-PER-03',
          name: 'Precision Ergonomic Wireless Mouse',
          category: 'Peripherals',
          price: 74.00,
          stock: 22,
          description: 'Sculpted wireless mouse with electromagnetic scroll wheel and USB-C fast charging.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_04',
          sku: 'SF-WRK-04',
          name: 'Anodized Aluminum Monitor Stand',
          category: 'Workspace',
          price: 68.00,
          stock: 4,
          description: 'Raises displays to ergonomic eye level with integrated under-shelf desk organizer space.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_05',
          sku: 'SF-ACC-05',
          name: '8-in-1 USB-C Thunderbolt Dock',
          category: 'Accessories',
          price: 89.99,
          stock: 17,
          description: 'Dual 4K HDMI, 100W Power Delivery pass-through, Gigabit Ethernet, and SD card reader.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_06',
          sku: 'SF-WRK-06',
          name: 'Asymmetric LED Desk Light Bar',
          category: 'Workspace',
          price: 54.00,
          stock: 11,
          description: 'Glare-free monitor light bar with stepless color temperature and brightness dial.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_07',
          sku: 'SF-AUD-07',
          name: 'Cardioid USB Podcast Microphone',
          category: 'Audio',
          price: 112.00,
          stock: 3,
          description: 'Broadcast-grade condenser mic with zero-latency headphone monitoring and desktop boom stand.',
          createdAt: new Date().toISOString()
        },
        {
          id: 'prd_08',
          sku: 'SF-ACC-08',
          name: 'Merino Felt & Leather Desk Mat',
          category: 'Accessories',
          price: 39.00,
          stock: 30,
          description: 'Soft acoustic wool-felt desk pad with non-slip backing for quiet typing and mousing.',
          createdAt: new Date().toISOString()
        }
      ]);
    }

    if (!readTable(KEYS.ORDERS, null)) {
      var twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString();
      var sixHoursAgo = new Date(Date.now() - 6 * 3600000).toISOString();
      writeTable(KEYS.ORDERS, [
        {
          id: 'ORD-1001',
          userId: 'usr_cust_1',
          customerName: 'Marcus Chen',
          customerEmail: 'user@shopflow.dev',
          shippingAddress: '420 Mission St, San Francisco, 94105',
          paymentMethod: 'Card ending 4242',
          items: [
            { productId: 'prd_01', name: 'Studio ANC Wireless Headphones', price: 189.00, qty: 1 }
          ],
          subtotal: 189.00,
          discount: 0,
          shipping: 0,
          tax: 15.12,
          total: 204.12,
          status: 'shipped',
          createdAt: twoDaysAgo,
          updatedAt: sixHoursAgo
        },
        {
          id: 'ORD-1002',
          userId: 'usr_cust_1',
          customerName: 'Marcus Chen',
          customerEmail: 'user@shopflow.dev',
          shippingAddress: '420 Mission St, San Francisco, 94105',
          paymentMethod: 'Instant UPI',
          items: [
            { productId: 'prd_03', name: 'Precision Ergonomic Wireless Mouse', price: 74.00, qty: 1 },
            { productId: 'prd_08', name: 'Merino Felt & Leather Desk Mat', price: 39.00, qty: 1 }
          ],
          subtotal: 113.00,
          discount: 0,
          shipping: 12.00,
          tax: 9.04,
          total: 134.04,
          status: 'processing',
          createdAt: sixHoursAgo,
          updatedAt: sixHoursAgo
        }
      ]);
    }

    if (!readTable(KEYS.CART, null)) {
      writeTable(KEYS.CART, { items: [], promoCode: '' });
    }

    if (!readTable(KEYS.API_LOGS, null)) {
      writeTable(KEYS.API_LOGS, []);
    }
  }

  global.ShopDB = {
    KEYS: KEYS,
    readTable: readTable,
    writeTable: writeTable,
    generateId: generateId,
    hashPassword: hashPassword,
    seedIfEmpty: seedIfEmpty
  };
})(window);
