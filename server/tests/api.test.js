import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../app.js';
import { bootstrapStore } from '../config/bootstrap.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { resetAllRateLimiters } from '../middleware/security.js';
import { UPLOADS_DIR } from '../utils/upload.js';

let app;
let adminToken;
let adminVaultToken;
let userToken;
let otherUserToken;
let productIds = [];
let codOrderId;
let codOrderNumber;
let upiOrderId;

describe('E-Commerce API & RBAC Integration Suite', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.MONGO_URI = '';
    process.env.JWT_SECRET = 'test_jwt_secret_12345';
    process.env.ADMIN_EMAIL = 'admin@teststore.local';
    process.env.ADMIN_PASSWORD = 'AdminPass123!';
    process.env.ADMIN_NAME = 'Root Admin';

    await connectDB();
    await bootstrapStore();
    app = createApp();
  });

  after(async () => {
    await disconnectDB();
    // Clean up any test files written to local uploads
    const files = await fs.readdir(UPLOADS_DIR).catch(() => []);
    for (const file of files) {
      if (file.startsWith('test-')) {
        await fs.unlink(path.join(UPLOADS_DIR, file)).catch(() => {});
      }
    }
  });

  it('health endpoint responds ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });

  it('bootstraps admin and forces public registration role to user', async () => {
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@teststore.local',
      password: 'AdminPass123!',
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.user.role, 'admin');
    adminToken = adminLogin.body.token;

    // Without X-Admin-Vault, admin endpoints must respond 423 Vault Locked
    const lockedRes = await request(app)
      .get('/api/settings/admin')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(lockedRes.status, 423);
    assert.equal(lockedRes.body.code, 'VAULT_LOCKED');

    // Unlock Admin Vault with default dev PIN
    const pinUnlockRes = await request(app)
      .post('/api/auth/admin/verify-pin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pin: '246810' });
    assert.equal(pinUnlockRes.status, 200);
    assert.ok(pinUnlockRes.body.vaultToken);
    adminVaultToken = pinUnlockRes.body.vaultToken;

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Customer',
      email: 'alice@example.com',
      password: 'UserPass123!',
      role: 'admin',
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.user.role, 'user');
    userToken = regRes.body.token;

    const regOther = await request(app).post('/api/auth/register').send({
      name: 'Bob Customer',
      email: 'bob@example.com',
      password: 'UserPass123!',
    });
    assert.equal(regOther.status, 201);
    otherUserToken = regOther.body.token;
  });

  it('enforces RBAC so regular users cannot access admin endpoints', async () => {
    const checks = [
      request(app).put('/api/settings').set('Authorization', `Bearer ${userToken}`).send({ storeName: 'Hacked' }),
      request(app).get('/api/settings/admin').set('Authorization', `Bearer ${userToken}`),
      request(app).post('/api/settings/undo').set('Authorization', `Bearer ${userToken}`).send({ section: 'brand' }),
      request(app).post('/api/products').set('Authorization', `Bearer ${userToken}`).send({ name: 'X' }),
      request(app).post('/api/products/autofill').set('Authorization', `Bearer ${userToken}`).send({ name: 'Shirt' }),
      request(app).post('/api/products/generate-3d').set('Authorization', `Bearer ${userToken}`).send({ imageUrl: 'https://example.com/a.png' }),
      request(app).post('/api/upload/fetch-url').set('Authorization', `Bearer ${userToken}`).send({ url: 'https://example.com/a.png' }),
      request(app).get('/api/orders/payment-sessions/active').set('Authorization', `Bearer ${userToken}`),
      request(app).get('/api/orders').set('Authorization', `Bearer ${userToken}`),
      request(app).get('/api/users').set('Authorization', `Bearer ${userToken}`),
      request(app).get('/api/newsletter').set('Authorization', `Bearer ${userToken}`),
    ];
    const results = await Promise.all(checks);
    for (const res of results) {
      assert.equal(res.status, 403);
    }
  });

  it('allows admin to configure store settings, UPI details, currency, and upload images', async () => {
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );

    const uploadRes = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .field('folder', 'test-qr')
      .attach('image', pngBytes, { filename: 'qr.png', contentType: 'image/png' });

    assert.equal(uploadRes.status, 201);
    assert.ok(uploadRes.body.url.startsWith('/uploads/'));

    const settingsRes = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        storeName: 'KARTVAULT INDIA',
        currencyCode: 'INR',
        currencySymbol: '₹',
        shippingFee: 50,
        freeShippingThreshold: 1000,
        enableCOD: true,
        enableUPI: true,
        upiId: 'kartvault@upi',
        upiPayUrl: 'upi://pay?pa=kartvault@upi&pn=KartVault',
        upiQrCodeUrl: uploadRes.body.url,
        bundleEnabled: true,
        bundleSize: 3,
        bundleDiscountAmount: 100,
      });

    assert.equal(settingsRes.status, 200);
    assert.equal(settingsRes.body.settings.upiId, 'kartvault@upi');
    assert.equal(settingsRes.body.settings.currencySymbol, '₹');
    assert.ok(settingsRes.body.canUndoSections.includes('brand'));
    assert.ok(settingsRes.body.canUndoSections.includes('payment'));

    // Verify per-section save + undo rollback
    const headingUpdate = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ heroHeading: 'SUMMER FLASH DROPS' });
    assert.equal(headingUpdate.status, 200);
    assert.equal(headingUpdate.body.settings.heroHeading, 'SUMMER FLASH DROPS');

    const undoRes = await request(app)
      .post('/api/settings/undo')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ section: 'headings' });
    assert.equal(undoRes.status, 200);
    assert.equal(undoRes.body.settings.heroHeading, 'FEATURED DROPS');
  });

  it('allows admin to create real products with accentColor and filters cleanly', async () => {
    const samples = [
      {
        name: 'Crimson Pulse Headphones',
        subtitle: 'Active Noise Cancelling',
        description: 'Studio grade wireless headphones.',
        category: 'Electronics',
        price: 400,
        stock: 5,
        imageUrl: 'https://example.com/headphones.png',
        accentColor: '#B91C1C',
        isFeatured: true,
      },
      {
        name: 'Amber Desk Lamp',
        subtitle: 'Warm LED',
        description: 'Minimal aluminum desk lamp.',
        category: 'Home',
        price: 300,
        stock: 4,
        imageUrl: 'https://example.com/lamp.png',
        accentColor: '#D97706',
        isFeatured: true,
      },
      {
        name: 'Forest Canvas Tote',
        subtitle: 'Heavyweight 16oz',
        description: 'Everyday utility tote bag.',
        category: 'Fashion',
        price: 200,
        stock: 6,
        imageUrl: 'https://example.com/tote.png',
        accentColor: '#15803D',
        isFeatured: false,
      },
    ];

    for (const item of samples) {
      const res = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
        .send(item);
      assert.equal(res.status, 201);
      productIds.push(res.body.product._id);
    }

    const featuredRes = await request(app).get('/api/products?featured=true');
    assert.equal(featuredRes.status, 200);
    assert.equal(featuredRes.body.products.length, 2);

    const searchRes = await request(app).get('/api/products?q=Canvas');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.products.length, 1);
  });

  it('supports reviews, wishlist, and guest-to-DB cart merging', async () => {
    const reviewRes = await request(app)
      .post(`/api/products/${productIds[0]}/reviews`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ rating: 5, comment: 'Crisp sound and great build!' });
    assert.equal(reviewRes.status, 201);
    assert.equal(reviewRes.body.product.ratingAverage, 5);

    const wishRes = await request(app)
      .post(`/api/wishlist/${productIds[0]}`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(wishRes.status, 200);
    assert.equal(wishRes.body.added, true);

    const mergeRes = await request(app)
      .post('/api/cart/merge')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: productIds[0], quantity: 2 }],
        bundles: [{ bundleId: 'b1', products: productIds, quantity: 1 }],
      });
    assert.equal(mergeRes.status, 200);
    assert.equal(mergeRes.body.cart.items[0].quantity, 2);
    assert.equal(mergeRes.body.cart.bundles.length, 1);
  });

  it('rejects insufficient stock and computes server-side bundle totals on checkout', async () => {
    const overStockRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: productIds[0], quantity: 99 }],
        shippingAddress: {
          fullName: 'Alice',
          phone: '9876543210',
          street: '12 Main St',
          city: 'Chennai',
          state: 'TN',
          postalCode: '600001',
        },
        paymentMethod: 'cod',
      });
    assert.equal(overStockRes.status, 400);

    // Order: 1x Headphones (400) + 1x 3-pack bundle (400+300+200 = 900 - 100 discount = 800)
    // Subtotal = 1300, Discount = 100, Discounted = 1200 (>= 1000 free shipping -> shipping 0), Total = 1200
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: productIds[0], quantity: 1 }],
        bundles: [{ bundleId: 'b1', products: productIds, quantity: 1 }],
        shippingAddress: {
          fullName: 'Alice Customer',
          phone: '9876543210',
          street: '12 Main St',
          city: 'Chennai',
          state: 'TN',
          postalCode: '600001',
        },
        paymentMethod: 'cod',
      });

    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.order.subtotal, 1300);
    assert.equal(orderRes.body.order.bundleDiscount, 100);
    assert.equal(orderRes.body.order.shippingFee, 0);
    assert.equal(orderRes.body.order.totalAmount, 1200);
    assert.equal(orderRes.body.order.status, 'Pending');

    codOrderId = orderRes.body.order._id;
    codOrderNumber = orderRes.body.order.orderNumber;

    // Headphones stock should drop from 5 -> 3 (1 standalone + 1 in bundle)
    const prodAfter = await request(app).get(`/api/products/${productIds[0]}`);
    assert.equal(prodAfter.body.product.stock, 3);
  });

  it('tracks order publicly, enforces owner isolation, restores stock on cancel, and verifies UPI orders', async () => {
    const trackRes = await request(app).get(
      `/api/orders/track?orderNumber=${codOrderNumber}&contact=9876543210`
    );
    assert.equal(trackRes.status, 200);
    assert.equal(trackRes.body.tracking.status, 'Pending');

    const otherView = await request(app)
      .get(`/api/orders/${codOrderId}`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    assert.equal(otherView.status, 403);

    const cancelRes = await request(app)
      .patch(`/api/orders/${codOrderId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ reason: 'Changed mind' });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.order.status, 'Cancelled');

    // Headphones stock restored back from 3 -> 5
    const prodRestored = await request(app).get(`/api/products/${productIds[0]}`);
    assert.equal(prodRestored.body.product.stock, 5);

    // Place a UPI order with UTR reference
    const upiRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: productIds[2], quantity: 1 }],
        shippingAddress: {
          fullName: 'Alice Customer',
          phone: '9876543210',
          street: '12 Main St',
          city: 'Chennai',
          state: 'TN',
          postalCode: '600001',
        },
        paymentMethod: 'upi',
        upiTransactionRef: 'UTR123456789',
      });
    assert.equal(upiRes.status, 201);
    assert.equal(upiRes.body.order.paymentStatus, 'verification_pending');
    assert.equal(upiRes.body.order.shippingFee, 50);
    assert.equal(upiRes.body.order.totalAmount, 250);
    upiOrderId = upiRes.body.order._id;

    // Admin verifies UPI & advances status
    const adminUpdate = await request(app)
      .patch(`/api/orders/${upiOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        status: 'Shipped',
        paymentStatus: 'paid',
        note: 'UTR verified and parcel dispatched via BlueDart.',
      });
    assert.equal(adminUpdate.status, 200);
    assert.equal(adminUpdate.body.order.status, 'Shipped');
    assert.equal(adminUpdate.body.order.paymentStatus, 'paid');
    assert.equal(adminUpdate.body.order.trackingHistory.length, 2);

    // Customer cannot cancel once Shipped
    const lateCancel = await request(app)
      .patch(`/api/orders/${upiOrderId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(lateCancel.status, 400);
  });

  it('persists newsletter subscribers and supports admin user management', async () => {
    const subRes = await request(app)
      .post('/api/newsletter/subscribe')
      .send({ email: 'fan@example.com' });
    assert.equal(subRes.status, 201);

    const listSubs = await request(app)
      .get('/api/newsletter')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(listSubs.status, 200);
    assert.equal(listSubs.body.subscribers.length, 1);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.body.users.length >= 3);
  });

  it('supports product autofill (without fake price), SSRF guard on fetch-url, and live PaymentSession auto-completion', async () => {
    const autoRes = await request(app)
      .post('/api/products/autofill')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ name: 'Shirt' });
    assert.equal(autoRes.status, 200);
    assert.equal(autoRes.body.autofill.category, 'Fashion');
    assert.equal(autoRes.body.autofill.gstPercent, 12);
    assert.equal(autoRes.body.autofill.price, undefined);

    const ssrfRes = await request(app)
      .post('/api/upload/fetch-url')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ url: 'http://127.0.0.1:5000/secret.png' });
    assert.equal(ssrfRes.status, 400);

    // Create live UPI PaymentSession as customer
    const sessionRes = await request(app)
      .post('/api/orders/payment-session')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: productIds[1], quantity: 1 }],
        shippingAddress: {
          fullName: 'Alice Customer',
          phone: '9876543210',
          street: '12 Main St',
          city: 'Chennai',
          state: 'TN',
          postalCode: '600001',
        },
      });
    assert.equal(sessionRes.status, 201);
    assert.equal(sessionRes.body.session.status, 'awaiting_payment');
    assert.ok(sessionRes.body.session.upiUri.includes('am=350.00'));
    const sessionId = sessionRes.body.session.sessionId;

    // Admin sees active session and confirms payment
    const activeList = await request(app)
      .get('/api/orders/payment-sessions/active')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(activeList.status, 200);
    assert.ok(activeList.body.sessions.some((s) => s.sessionId === sessionId));

    const confirmRes = await request(app)
      .post(`/api/orders/payment-session/${sessionId}/confirm`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ utrRef: 'UTR-AUTO-999' });
    assert.equal(confirmRes.status, 200);
    assert.equal(confirmRes.body.order.paymentStatus, 'paid');
    assert.equal(confirmRes.body.order.status, 'Confirmed');

    // Customer polling payment-session receives completedOrderId automatically
    const pollRes = await request(app)
      .get(`/api/orders/payment-session/${sessionId}`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(pollRes.status, 200);
    assert.equal(pollRes.body.session.status, 'paid');
    assert.equal(pollRes.body.session.completedOrderId, confirmRes.body.order._id);
  });

  it('keeps AI 3D provider secrets server-env only and enforces validation on generate-3d', async () => {
    process.env.TRIPO_API_KEY = 'server_only_tripo_env_key';

    const saveAiRes = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        ai3dProvider: 'tripo',
        tripoApiKey: 'rejected_client_key_attempt',
      });
    assert.equal(saveAiRes.status, 200);
    assert.equal(saveAiRes.body.settings.tripoApiKey, undefined);
    assert.equal(saveAiRes.body.ai3dConfigured.tripoApiKey, true);

    const pubRes = await request(app).get('/api/settings/public');
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.body.settings.tripoApiKey, undefined);
    assert.equal(pubRes.body.settings.hfToken, undefined);

    delete process.env.TRIPO_API_KEY;
    const afterEnvCleared = await request(app)
      .get('/api/settings/admin')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(afterEnvCleared.status, 200);
    assert.equal(afterEnvCleared.body.ai3dConfigured.tripoApiKey, false);

    const missingImg = await request(app)
      .post('/api/products/generate-3d')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({});
    assert.equal(missingImg.status, 400);

    // Non-blocking autoGenerate3d on save returns immediately with 'generating' status
    const asyncProdRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        name: 'Async 3D Demo Watch',
        description: 'Testing non-blocking 3D generation status.',
        category: 'Accessories',
        price: 1500,
        stock: 3,
        imageUrl: 'https://example.com/watch.png',
        autoGenerate3d: true,
      });
    assert.equal(asyncProdRes.status, 201);
    assert.equal(asyncProdRes.body.product.model3dStatus, 'generating');
    // Clean up test product
    await request(app)
      .delete(`/api/products/${asyncProdRes.body.product._id}`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);

    // Reset provider back to auto and clear demo secret
    await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ ai3dProvider: 'auto', tripoApiKey: null });
  });

  it('supports direct .glb upload and .glb-only product creation', async () => {
    const glbUploadRes = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .field('folder', 'models')
      .attach('image', Buffer.from('glTF\x02\x00\x00\x00'), {
        filename: 'direct-test.glb',
        contentType: 'application/octet-stream',
      });
    assert.equal(glbUploadRes.status, 201);
    assert.match(glbUploadRes.body.url, /\.glb$/);

    const glbProdRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        name: 'Direct GLB Sculpture',
        description: 'Product created directly with a .glb 3D model.',
        category: 'Home',
        price: 1200,
        stock: 3,
        model3dUrl: glbUploadRes.body.url,
      });
    assert.equal(glbProdRes.status, 201);
    assert.equal(glbProdRes.body.product.model3dUrl, glbUploadRes.body.url);
    assert.equal(glbProdRes.body.product.model3dStatus, 'ready');

    // Clean up test product & test upload
    await request(app)
      .delete(`/api/products/${glbProdRes.body.product._id}`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
  });

  it('tracks product size chart & color variant stock across cart, checkout, and cancel', async () => {
    const varProdRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        name: 'Variant Linen Shirt',
        description: 'Testing per-size and per-color quantities.',
        category: 'Fashion',
        price: 999,
        imageUrl: 'https://example.com/linen-shirt.png',
        sizes: [
          { label: 'XL', quantity: 5 },
          { label: 'L', quantity: 5 },
        ],
        colors: [
          { name: 'Red', hex: '#DC2626', quantity: 2 },
          { name: 'Blue', hex: '#2563EB', quantity: 1 },
        ],
      });
    assert.equal(varProdRes.status, 201);
    const varProdId = varProdRes.body.product._id;
    assert.equal(varProdRes.body.product.stock, 10);
    assert.equal(varProdRes.body.product.sizes.length, 2);
    assert.equal(varProdRes.body.product.colors.length, 2);

    const addr = {
      fullName: 'Test Buyer',
      phone: '9876543210',
      street: '10 Main Road',
      city: 'Mumbai',
      state: 'MH',
      postalCode: '400001',
    };

    // Exceeds color Red qty (2)
    const overColorRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: varProdId, selectedSize: 'XL', selectedColor: 'Red', quantity: 3 }],
        shippingAddress: addr,
        paymentMethod: 'cod',
      });
    assert.equal(overColorRes.status, 400);

    // Valid order for 2x (XL + Red)
    const okOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: varProdId, selectedSize: 'XL', selectedColor: 'Red', quantity: 2 }],
        shippingAddress: addr,
        paymentMethod: 'cod',
      });
    assert.equal(okOrderRes.status, 201);
    assert.equal(okOrderRes.body.order.items[0].selectedSize, 'XL');
    assert.equal(okOrderRes.body.order.items[0].selectedColor, 'Red');

    const afterOrderProd = await request(app).get(`/api/products/${varProdId}`);
    assert.equal(afterOrderProd.body.product.stock, 8);
    assert.equal(
      afterOrderProd.body.product.sizes.find((s) => s.label === 'XL').quantity,
      3
    );
    assert.equal(
      afterOrderProd.body.product.colors.find((c) => c.name === 'Red').quantity,
      0
    );

    // Cancel restores size & color quantities
    const cancelRes = await request(app)
      .patch(`/api/orders/${okOrderRes.body.order._id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ reason: 'Wrong size' });
    assert.equal(cancelRes.status, 200);

    const restoredProd = await request(app).get(`/api/products/${varProdId}`);
    assert.equal(restoredProd.body.product.stock, 10);
    assert.equal(
      restoredProd.body.product.sizes.find((s) => s.label === 'XL').quantity,
      5
    );
    assert.equal(
      restoredProd.body.product.colors.find((c) => c.name === 'Red').quantity,
      2
    );

    await request(app)
      .delete(`/api/products/${varProdId}`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
  });

  it('supports inventory inline stock adjust, day/full analytics, and customer CRM endpoints', async () => {
    // 1. Update stock inline on an existing product
    const stockRes = await request(app)
      .patch(`/api/products/${productIds[0]}/stock`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ stock: 22, lowStockThreshold: 4 });
    assert.equal(stockRes.status, 200);
    assert.equal(stockRes.body.product.stock, 22);
    assert.equal(stockRes.body.product.lowStockThreshold, 4);

    // 2. Day & Full Analytics
    const todayStr = new Date().toISOString().slice(0, 10);
    const analyticsRes = await request(app)
      .get(`/api/analytics?date=${todayStr}&range=30d`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.dayAnalysis.hourlySeries.length, 24);
    assert.ok(analyticsRes.body.fullAnalysis.summary.totalOrders >= 1);
    assert.ok(Array.isArray(analyticsRes.body.fullAnalysis.dailySeries));
    assert.ok(Array.isArray(analyticsRes.body.fullAnalysis.categoryBreakdown));

    // 3. Customer CRM list, notes update & order history (plus RBAC guard on /api/analytics)
    const userAnalyticsBlock = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${userToken}`);
    assert.equal(userAnalyticsBlock.status, 403);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(usersRes.status, 200);
    const buyer = usersRes.body.users.find((u) => u.email === 'alice@example.com');
    assert.ok(buyer);
    assert.ok(buyer.orderCount >= 1);
    assert.ok(buyer.totalSpent > 0);

    const crmPatch = await request(app)
      .patch(`/api/users/${buyer._id}`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({ phone: '+91 9876543210', notes: 'VIP repeat shopper' });
    assert.equal(crmPatch.status, 200);
    assert.equal(crmPatch.body.user.notes, 'VIP repeat shopper');

    const custOrdersRes = await request(app)
      .get(`/api/users/${buyer._id}/orders`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    assert.equal(custOrdersRes.status, 200);
    assert.ok(custOrdersRes.body.orders.length >= 1);
  });

  it('supports promotions CRUD, RBAC, coupon validation, and server-side checkout promo discount', async () => {
    const blockedRes = await request(app)
      .post('/api/promotions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Unauthorized Promo' });
    assert.equal(blockedRes.status, 403);

    const createPromoRes = await request(app)
      .post('/api/promotions')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken)
      .send({
        title: 'Weekend Flash Offer',
        subtitle: '20% off studio essentials',
        type: 'bento_ad_card',
        code: 'DROP20',
        discountType: 'percent',
        discountValue: 20,
        minOrderAmount: 100,
        usageLimit: 5,
        isActive: true,
      });
    assert.equal(createPromoRes.status, 201);
    const promoId = createPromoRes.body.promotion._id;

    const pubList = await request(app).get('/api/promotions/active');
    assert.equal(pubList.status, 200);
    assert.ok(pubList.body.promotions.some((p) => p.code === 'DROP20'));

    const valRes = await request(app)
      .post('/api/promotions/validate')
      .send({ code: 'DROP20', subtotal: 400 });
    assert.equal(valRes.status, 200);
    assert.equal(valRes.body.discountAmount, 80);

    const orderWithPromo = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        items: [{ product: productIds[0], quantity: 1 }],
        promoCode: 'DROP20',
        shippingAddress: {
          fullName: 'Alice Promo',
          phone: '9876543210',
          street: '20 Park Street',
          city: 'Delhi',
          state: 'DL',
          postalCode: '110001',
        },
        paymentMethod: 'cod',
      });
    assert.equal(orderWithPromo.status, 201);
    assert.equal(orderWithPromo.body.order.promoCode, 'DROP20');
    assert.equal(orderWithPromo.body.order.promoDiscount, 80);

    const adminPromos = await request(app)
      .get('/api/promotions')
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
    const updatedPromo = adminPromos.body.promotions.find((p) => p._id === promoId);
    assert.equal(updatedPromo.usedCount, 1);

    await request(app)
      .delete(`/api/promotions/${promoId}`)
      .set('Authorization', `Bearer ${adminToken}`).set('X-Admin-Vault', adminVaultToken);
  });

  it('enforces Admin Vault rate-limit lockout, PIN rotation, token revocation, and audit log', async () => {
    resetAllRateLimiters();

    // 5 failed PIN attempts trigger 429 rate-limit lockout
    for (let i = 0; i < 5; i += 1) {
      const badPinRes = await request(app)
        .post('/api/auth/admin/verify-pin')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ pin: '999999' });
      assert.equal(badPinRes.status, 401);
    }
    const lockedOutRes = await request(app)
      .post('/api/auth/admin/verify-pin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pin: '246810' });
    assert.equal(lockedOutRes.status, 429);

    resetAllRateLimiters();

    // Rotate Security PIN -> revokes old JWT + vaultToken and returns new ones
    const previousAdminToken = adminToken;
    const rotateRes = await request(app)
      .post('/api/auth/admin/security')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('X-Admin-Vault', adminVaultToken)
      .send({ currentPin: '246810', newPin: '778899', adminAutoLockMinutes: 10 });
    assert.equal(rotateRes.status, 200);
    assert.ok(rotateRes.body.token);
    assert.ok(rotateRes.body.vaultToken);
    assert.equal(rotateRes.body.isDefaultPin, false);
    assert.equal(rotateRes.body.autoLockMinutes, 10);

    // Old JWT is immediately revoked via tokenVersion
    const staleRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${previousAdminToken}`);
    assert.equal(staleRes.status, 401);

    adminToken = rotateRes.body.token;
    adminVaultToken = rotateRes.body.vaultToken;

    // Fetch Admin Security Overview & verify audit trail captured events
    const overviewRes = await request(app)
      .get('/api/admin/security/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('X-Admin-Vault', adminVaultToken);
    assert.equal(overviewRes.status, 200);
    assert.equal(overviewRes.body.autoLockMinutes, 10);
    assert.equal(overviewRes.body.isDefaultPin, false);
    assert.ok(overviewRes.body.logs.some((entry) => entry.action === 'VAULT_PIN_CHANGED'));
    assert.ok(overviewRes.body.logs.some((entry) => entry.action === 'RATE_LIMITED'));
    assert.ok(!overviewRes.body.logs.some((entry) => entry.actorEmail === 'admin@teststore.local'));

    // Logout revokes current JWT cleanly
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(logoutRes.status, 200);

    const postLogoutMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(postLogoutMe.status, 401);
  });
});
