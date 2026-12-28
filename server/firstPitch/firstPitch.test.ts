import { describe, it, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import {
  FIRST_PITCH_TIERS,
  FIRST_PITCH_EVENT,
  computeGuestCount,
  findFirstPitchTier,
  formatCents,
} from './catalog';
import {
  createFirstPitchOrder,
  getFirstPitchOrder,
  listFirstPitchOrders,
  resetMemoryStore,
  saveFirstPitchCheckout,
  setFirstPitchCheckin,
  setFirstPitchOrderStatus,
} from './store';
import { buildCheckinUrl, generateTicketQr } from './qr';
import firstPitchRoutes, { FIRST_PITCH_STATIC_PAY_URL } from '../routes/firstPitch';

describe('First Pitch catalog', () => {
  it('defines all 6 ticket and sponsorship tiers with exact pricing', () => {
    assert.equal(FIRST_PITCH_TIERS.length, 6);
    const byId = Object.fromEntries(FIRST_PITCH_TIERS.map((t) => [t.id, t]));
    assert.equal(byId['individual'].priceCents, 14999);
    assert.equal(byId['team-supporter'].priceCents, 50000);
    assert.equal(byId['baseball-sponsor'].priceCents, 100000);
    assert.equal(byId['table-sponsor'].priceCents, 150000);
    assert.equal(byId['table-sponsor'].guestsPerUnit, 8);
    assert.equal(byId['maroon-sponsor'].priceCents, 250000);
    assert.equal(byId['presenting-sponsor'].priceCents, 500000);
  });

  it('formats cents and computes guest counts accurately', () => {
    assert.equal(formatCents(14999), '$149.99');
    assert.equal(formatCents(29998), '$299.98');
    assert.equal(formatCents(150000), '$1,500');
    assert.equal(computeGuestCount(findFirstPitchTier('individual')!, 3), 3);
    assert.equal(computeGuestCount(findFirstPitchTier('table-sponsor')!, 2), 16);
    assert.equal(FIRST_PITCH_EVENT.contactEmail, '2027morehousebb@gmail.com');
  });
});

describe('First Pitch store & QR code generation', () => {
  const prevDb = process.env.DATABASE_URL;

  beforeEach(() => {
    delete process.env.DATABASE_URL;
    resetMemoryStore();
  });

  after(() => {
    if (prevDb) process.env.DATABASE_URL = prevDb;
  });

  it('persists orders, checkout links, payment status, and check-in state', async () => {
    const order = await createFirstPitchOrder({
      tierId: 'table-sponsor',
      tierName: 'Table Sponsor (8 guests)',
      qty: 1,
      guestCount: 8,
      unitPriceCents: 150000,
      totalCents: 150000,
      buyerName: 'Marcus Vance',
      buyerEmail: 'marcus@example.com',
      buyerPhone: '404-555-0100',
      sponsorName: 'Vance Advisory Group',
      guestNames: 'Marcus Vance + 7 guests',
    });

    assert.match(order.ref, /^FP-[0-9A-F]{8}$/);
    assert.equal(order.status, 'pending');
    assert.equal(order.checked_in, false);

    await saveFirstPitchCheckout(order.ref, 'sq_ord_123', 'https://square.link/u/test');
    const paid = await setFirstPitchOrderStatus(order.ref, 'paid');
    assert.equal(paid?.status, 'paid');

    const checked = await setFirstPitchCheckin(order.ref, true, 'Coach Davis');
    assert.equal(checked?.checked_in, true);
    assert.equal(checked?.checked_in_by, 'Coach Davis');
    assert.ok(checked?.checked_in_at);

    const fetched = await getFirstPitchOrder(order.ref.toLowerCase());
    assert.equal(fetched?.ref, order.ref);
    assert.equal(fetched?.guest_count, 8);
    assert.equal((await listFirstPitchOrders()).length, 1);
  });

  it('generates a scannable PNG data URL and SVG encoding the check-in URL', async () => {
    const url = buildCheckinUrl('https://mthc1867.org/', 'FP-1234ABCD');
    assert.equal(url, 'https://mthc1867.org/first-pitch/checkin/FP-1234ABCD');

    const qr = await generateTicketQr('https://mthc1867.org', 'FP-1234ABCD');
    assert.equal(qr.checkinUrl, url);
    assert.ok(qr.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(qr.qrSvg.includes('<svg'));
  });
});

describe('First Pitch HTTP routes', async () => {
  const prevDb = process.env.DATABASE_URL;
  const prevSqToken = process.env.SQUARE_ACCESS_TOKEN;
  const prevSqLoc = process.env.SQUARE_LOCATION_ID;
  const prevAdminKey = process.env.FIRST_PITCH_ADMIN_KEY;

  const app = express();
  app.use(express.json());
  app.use('/api/first-pitch', firstPitchRoutes);

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  beforeEach(() => {
    delete process.env.DATABASE_URL;
    delete process.env.SQUARE_ACCESS_TOKEN;
    delete process.env.SQUARE_LOCATION_ID;
    process.env.FIRST_PITCH_ADMIN_KEY = 'test-door-key';
    resetMemoryStore();
  });

  after(() => {
    server.close();
    if (prevDb) process.env.DATABASE_URL = prevDb;
    if (prevSqToken) process.env.SQUARE_ACCESS_TOKEN = prevSqToken;
    if (prevSqLoc) process.env.SQUARE_LOCATION_ID = prevSqLoc;
    if (prevAdminKey) process.env.FIRST_PITCH_ADMIN_KEY = prevAdminKey;
    else delete process.env.FIRST_PITCH_ADMIN_KEY;
  });

  it('returns config with all 6 tiers and Square fallback URL', async () => {
    const res = await fetch(`${baseUrl}/api/first-pitch/config`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.tiers.length, 6);
    assert.equal(body.squareCheckoutEnabled, false);
    assert.equal(body.staticPayUrl, FIRST_PITCH_STATIC_PAY_URL);
  });

  it('creates checkout order, returns QR confirmation, and enforces admin key on check-in', async () => {
    // Reject invalid payload
    const badRes = await fetch(`${baseUrl}/api/first-pitch/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tierId: 'individual', qty: 2, buyerName: 'Test', buyerEmail: 'not-an-email' }),
    });
    assert.equal(badRes.status, 400);

    // Create valid order for 2 Individual Tickets ($299.98)
    const createRes = await fetch(`${baseUrl}/api/first-pitch/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tierId: 'individual',
        qty: 2,
        buyerName: 'Derrick Coleman',
        buyerEmail: 'derrick@example.com',
        guestNames: 'Derrick Coleman, Angela Coleman',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as any;
    assert.equal(created.ok, true);
    assert.equal(created.totalCents, 29998);
    assert.equal(created.totalFormatted, '$299.98');
    assert.equal(created.guestCount, 2);
    assert.equal(created.fallback, true);
    assert.equal(created.payUrl, FIRST_PITCH_STATIC_PAY_URL);
    assert.ok(created.confirmationUrl.includes(created.ref));

    // Fetch order confirmation + QR code
    const orderRes = await fetch(`${baseUrl}/api/first-pitch/orders/${created.ref}`);
    assert.equal(orderRes.status, 200);
    const orderBody = (await orderRes.json()) as any;
    assert.equal(orderBody.order.buyerName, 'Derrick Coleman');
    assert.ok(orderBody.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(orderBody.checkinUrl.endsWith(`/first-pitch/checkin/${created.ref}`));

    // Check-in without admin key is rejected
    const unauthRes = await fetch(`${baseUrl}/api/first-pitch/orders/${created.ref}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checkedIn: true }),
    });
    assert.equal(unauthRes.status, 401);

    // Mark paid + check in with admin key
    const paidRes = await fetch(`${baseUrl}/api/first-pitch/orders/${created.ref}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': 'test-door-key' },
      body: JSON.stringify({ status: 'paid' }),
    });
    assert.equal(paidRes.status, 200);
    assert.equal(((await paidRes.json()) as any).order.paid, true);

    const checkinRes = await fetch(`${baseUrl}/api/first-pitch/orders/${created.ref}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': 'test-door-key' },
      body: JSON.stringify({ checkedIn: true, staffName: 'Forbes Staff' }),
    });
    assert.equal(checkinRes.status, 200);
    const checkedBody = (await checkinRes.json()) as any;
    assert.equal(checkedBody.order.checkedIn, true);
    assert.equal(checkedBody.order.checkedInBy, 'Forbes Staff');

    // Admin roster summary
    const rosterRes = await fetch(`${baseUrl}/api/first-pitch/admin/orders`, {
      headers: { 'x-admin-key': 'test-door-key' },
    });
    assert.equal(rosterRes.status, 200);
    const rosterBody = (await rosterRes.json()) as any;
    assert.equal(rosterBody.summary.paidOrders, 1);
    assert.equal(rosterBody.summary.paidRevenueCents, 29998);
    assert.equal(rosterBody.summary.checkedInGuests, 2);
  });
});
