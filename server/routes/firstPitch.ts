import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import {
  FIRST_PITCH_EVENT,
  FIRST_PITCH_TIERS,
  computeGuestCount,
  findFirstPitchTier,
  formatCents,
} from '../firstPitch/catalog';
import {
  createFirstPitchOrder,
  getFirstPitchOrder,
  listFirstPitchOrders,
  markFirstPitchEmailSent,
  saveFirstPitchCheckout,
  setFirstPitchCheckin,
  setFirstPitchOrderStatus,
  type FirstPitchOrder,
  type FirstPitchOrderStatus,
} from '../firstPitch/store';
import { generateTicketQr } from '../firstPitch/qr';
import { sendFirstPitchConfirmationEmail } from '../firstPitch/email';
import {
  JEBI_SQUARE_LOCATION_ID,
  createCheckout,
  isPaid,
  squareEnabled,
} from '../jebi/squareCheckout';

/**
 * Morehouse Baseball First Pitch Dinner Fundraiser — ticket & sponsorship checkout,
 * QR confirmation, and Forbes Arena check-in API.
 *
 *   GET  /api/first-pitch/config                 event info + 6 tiers + Square status
 *   POST /api/first-pitch/checkout               create order + Square checkout link
 *   GET  /api/first-pitch/orders/:ref            fetch order + verify Square payment + QR code
 *   POST /api/first-pitch/orders/:ref/checkin    mark checked in / undo (header x-admin-key)
 *   POST /api/first-pitch/orders/:ref/status     set paid|pending|cancelled (header x-admin-key)
 *   GET  /api/first-pitch/admin/orders           list all orders + summary (header x-admin-key)
 *
 * Env vars:
 *   SQUARE_ACCESS_TOKEN + SQUARE_LOCATION_ID   MTHC Square account (must not be JEBI's location)
 *   FIRST_PITCH_PAY_URL                        static Square fallback (default https://square.link/u/JsvQI9hw)
 *   FIRST_PITCH_ADMIN_KEY                      check-in staff key (falls back to FUNDRAISER_ADMIN_KEY / JEBI_ADMIN_KEY)
 */

const router = Router();

export const FIRST_PITCH_STATIC_PAY_URL =
  process.env.FIRST_PITCH_PAY_URL ||
  process.env.FUNDRAISER_PAY_URL ||
  'https://square.link/u/JsvQI9hw';

/** True when MTHC's own Square account is configured (never the separate JEBI account). */
export function mthcSquareCheckoutEnabled(): boolean {
  return squareEnabled() && process.env.SQUARE_LOCATION_ID !== JEBI_SQUARE_LOCATION_ID;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function siteOrigin(req: Request): string {
  const configured = process.env.SITE_URL || process.env.CLIENT_URL;
  if (configured) return configured.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'mthc1867.org';
  return `${proto}://${host}`.replace(/\/$/, '');
}

const hits = new Map<string, { n: number; reset: number }>();
function throttled(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  return ++h.n > max;
}

function ipOf(req: Request): string {
  return ((req.headers['x-forwarded-for'] as string) || req.ip || 'unknown').split(',')[0].trim();
}

function adminKey(): string {
  return (
    process.env.FIRST_PITCH_ADMIN_KEY ||
    process.env.FUNDRAISER_ADMIN_KEY ||
    process.env.JEBI_ADMIN_KEY ||
    ''
  );
}

function requireAdmin(req: Request, res: Response): boolean {
  const key = adminKey();
  if (!key) {
    res.status(503).json({
      message: 'Staff check-in key is not configured yet (set FIRST_PITCH_ADMIN_KEY or FUNDRAISER_ADMIN_KEY).',
    });
    return false;
  }
  if (!safeEqual(String(req.headers['x-admin-key'] || ''), key)) {
    res.status(401).json({ message: 'Invalid staff check-in key.' });
    return false;
  }
  return true;
}

function serializeOrder(order: FirstPitchOrder) {
  return {
    ref: order.ref,
    tierId: order.tier_id,
    tierName: order.tier_name,
    qty: order.qty,
    guestCount: order.guest_count,
    unitPriceCents: order.unit_price_cents,
    totalCents: order.total_cents,
    totalFormatted: formatCents(order.total_cents),
    buyerName: order.buyer_name,
    buyerEmail: order.buyer_email,
    buyerPhone: order.buyer_phone,
    sponsorName: order.sponsor_name,
    guestNames: order.guest_names,
    status: order.status,
    paid: order.status === 'paid',
    exactAmount: Boolean(order.square_order_id),
    payUrl: order.pay_url || FIRST_PITCH_STATIC_PAY_URL,
    checkedIn: Boolean(order.checked_in),
    checkedInAt: order.checked_in_at,
    checkedInBy: order.checked_in_by,
    createdAt: order.created_at,
  };
}

async function maybeSendConfirmationEmail(order: FirstPitchOrder, origin: string) {
  if (order.email_sent_at) return;
  try {
    const qr = await generateTicketQr(origin, order.ref);
    const sent = await sendFirstPitchConfirmationEmail({
      order,
      confirmationUrl: `${origin}/first-pitch/confirmation?order=${encodeURIComponent(order.ref)}`,
      checkinUrl: qr.checkinUrl,
      qrDataUrl: qr.qrDataUrl,
    });
    if (sent) {
      await markFirstPitchEmailSent(order.ref);
    }
  } catch (err) {
    console.error('First Pitch confirmation email failed (non-blocking):', err);
  }
}

async function syncOrderPayment(order: FirstPitchOrder, origin: string): Promise<FirstPitchOrder> {
  if (order.status === 'pending' && order.square_order_id && mthcSquareCheckoutEnabled()) {
    const paid = await isPaid(order.square_order_id, order.total_cents / 100).catch(() => false);
    if (paid) {
      const updated = (await setFirstPitchOrderStatus(order.ref, 'paid')) || { ...order, status: 'paid' as const };
      void maybeSendConfirmationEmail(updated, origin);
      return updated;
    }
  }
  return order;
}

// ── Public config ────────────────────────────────────────────────────────────
router.get('/config', (_req, res) => {
  res.json({
    event: FIRST_PITCH_EVENT,
    tiers: FIRST_PITCH_TIERS,
    squareCheckoutEnabled: mthcSquareCheckoutEnabled(),
    staticPayUrl: FIRST_PITCH_STATIC_PAY_URL,
  });
});

// ── Create checkout ──────────────────────────────────────────────────────────
router.post('/checkout', async (req, res) => {
  if (throttled(`fp-checkout:${ipOf(req)}`, 20, 10 * 60 * 1000)) {
    return res.status(429).json({ message: 'Too many requests. Please wait a few minutes and try again.' });
  }

  const tierId = clean(req.body?.tierId, 40);
  const tier = findFirstPitchTier(tierId);
  if (!tier) {
    return res.status(400).json({ message: 'Please select a valid ticket or sponsorship option.' });
  }

  const rawQty = Number(req.body?.qty ?? 1);
  if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > tier.maxQty) {
    return res.status(400).json({ message: `Please select a quantity between 1 and ${tier.maxQty}.` });
  }

  const buyerName = clean(req.body?.buyerName, 120);
  const buyerEmail = clean(req.body?.buyerEmail, 200);
  const buyerPhone = clean(req.body?.buyerPhone, 40) || null;
  const sponsorName = clean(req.body?.sponsorName, 160) || null;
  const guestNames = clean(req.body?.guestNames, 1000) || null;

  if (!buyerName) {
    return res.status(400).json({ message: 'Please enter your full name.' });
  }
  if (!isEmail(buyerEmail)) {
    return res.status(400).json({ message: 'Please enter a valid email address for your confirmation and QR pass.' });
  }

  const totalCents = tier.priceCents * rawQty;
  const guestCount = computeGuestCount(tier, rawQty);

  try {
    const order = await createFirstPitchOrder({
      tierId: tier.id,
      tierName: tier.name,
      qty: rawQty,
      guestCount,
      unitPriceCents: tier.priceCents,
      totalCents,
      buyerName,
      buyerEmail,
      buyerPhone,
      sponsorName,
      guestNames,
    });

    const origin = siteOrigin(req);
    const confirmationPath = `/first-pitch/confirmation?order=${encodeURIComponent(order.ref)}`;
    const returnUrl = `${origin}${confirmationPath}`;

    let payUrl = FIRST_PITCH_STATIC_PAY_URL;
    let exactAmount = false;
    let squareOrderId: string | null = null;

    if (mthcSquareCheckoutEnabled()) {
      try {
        const title =
          rawQty > 1
            ? `First Pitch Dinner — ${tier.name} × ${rawQty}`
            : `First Pitch Dinner — ${tier.name}`;
        const noteParts = [`First Pitch Dinner ${order.ref}`, buyerName];
        if (sponsorName) noteParts.push(`Sponsor: ${sponsorName}`);
        const checkout = await createCheckout({
          ref: order.ref,
          title,
          totalDollars: totalCents / 100,
          email: buyerEmail,
          returnUrl,
          note: noteParts.join(' | '),
        });
        payUrl = checkout.url;
        squareOrderId = checkout.squareOrderId;
        exactAmount = true;
      } catch (err) {
        console.error('First Pitch Square checkout failed — falling back to static Square link:', err);
      }
    }

    await saveFirstPitchCheckout(order.ref, squareOrderId, payUrl);

    return res.status(201).json({
      ok: true,
      ref: order.ref,
      tierId: tier.id,
      tierName: tier.name,
      qty: rawQty,
      guestCount,
      totalCents,
      totalFormatted: formatCents(totalCents),
      payUrl,
      exactAmount,
      fallback: !exactAmount,
      confirmationUrl: confirmationPath,
    });
  } catch (err) {
    console.error('First Pitch checkout creation failed:', err);
    return res.status(500).json({ message: 'Could not start checkout right now. Please try again.' });
  }
});

// ── Order confirmation & QR code lookup ──────────────────────────────────────
router.get('/orders/:ref', async (req, res) => {
  if (throttled(`fp-order:${ipOf(req)}`, 120, 10 * 60 * 1000)) {
    return res.status(429).json({ message: 'Too many requests.' });
  }
  const ref = clean(req.params.ref, 24);
  if (!ref) return res.status(400).json({ message: 'Missing order reference.' });

  try {
    const existing = await getFirstPitchOrder(ref);
    if (!existing) {
      return res.status(404).json({ message: 'We could not find a ticket with that confirmation code.' });
    }
    const origin = siteOrigin(req);
    const order = await syncOrderPayment(existing, origin);
    const qr = await generateTicketQr(origin, order.ref);

    return res.json({
      order: serializeOrder(order),
      event: FIRST_PITCH_EVENT,
      checkinUrl: qr.checkinUrl,
      qrDataUrl: qr.qrDataUrl,
    });
  } catch (err) {
    console.error('First Pitch order lookup failed:', err);
    return res.status(500).json({ message: 'Could not load ticket confirmation.' });
  }
});

// ── Staff check-in mutation (x-admin-key) ────────────────────────────────────
router.post('/orders/:ref/checkin', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const ref = clean(req.params.ref, 24);
  const checkedIn = req.body?.checkedIn !== false;
  const staffName = clean(req.body?.staffName, 120) || 'Event Staff';

  try {
    const existing = await getFirstPitchOrder(ref);
    if (!existing) return res.status(404).json({ message: 'Ticket not found.' });
    const updated = await setFirstPitchCheckin(existing.ref, checkedIn, staffName);
    return res.json({ ok: true, order: serializeOrder(updated!) });
  } catch (err) {
    console.error('First Pitch check-in failed:', err);
    return res.status(500).json({ message: 'Could not update check-in status.' });
  }
});

// ── Staff payment status override (x-admin-key) ──────────────────────────────
router.post('/orders/:ref/status', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const ref = clean(req.params.ref, 24);
  const status = clean(req.body?.status, 16) as FirstPitchOrderStatus;
  if (!['pending', 'paid', 'cancelled'].includes(status)) {
    return res.status(400).json({ message: 'Status must be pending, paid, or cancelled.' });
  }

  try {
    const updated = await setFirstPitchOrderStatus(ref, status);
    if (!updated) return res.status(404).json({ message: 'Ticket not found.' });
    if (status === 'paid') {
      void maybeSendConfirmationEmail(updated, siteOrigin(req));
    }
    return res.json({ ok: true, order: serializeOrder(updated) });
  } catch (err) {
    console.error('First Pitch status update failed:', err);
    return res.status(500).json({ message: 'Could not update order status.' });
  }
});

// ── Staff order list & summary (x-admin-key) ─────────────────────────────────
router.get('/admin/orders', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const orders = await listFirstPitchOrders();
    const active = orders.filter((o) => o.status !== 'cancelled');
    const paid = orders.filter((o) => o.status === 'paid');
    const summary = {
      totalOrders: active.length,
      paidOrders: paid.length,
      pendingOrders: orders.filter((o) => o.status === 'pending').length,
      paidRevenueCents: paid.reduce((sum, o) => sum + o.total_cents, 0),
      totalGuests: active.reduce((sum, o) => sum + o.guest_count, 0),
      checkedInOrders: active.filter((o) => o.checked_in).length,
      checkedInGuests: active.filter((o) => o.checked_in).reduce((sum, o) => sum + o.guest_count, 0),
    };
    return res.json({ summary, orders: orders.map(serializeOrder) });
  } catch (err) {
    console.error('First Pitch admin list failed:', err);
    return res.status(500).json({ message: 'Could not load orders.' });
  }
});

export default router;
