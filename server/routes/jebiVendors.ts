import crypto from 'crypto';
import { Router } from 'express';
import { parseVendorRegistration } from '../jebi/vendorForm';
import { listVendors, markVendorEmail, saveVendor, vendorStoreAvailable } from '../jebi/vendorStore';
import { sendVendorEmail } from '../jebi/vendorEmail';

/**
 * JEBI vendor registration.
 *
 *   POST /api/jebi/vendors   { businessName, contactName, email, phone, mailingAddress,
 *                              products, category, days[], agreed, signature, signedOn, website(honeypot) }
 *
 * Saves the request when DATABASE_URL is set, then emails Info@mthc1867.org
 * (sdavis@mthc1867.org is copied). Mail uses Resend or SMTP when those are
 * configured, and FormSubmit otherwise. A mail failure does not discard a
 * saved request.
 *
 *   GET  /api/jebi/vendors/registrations      saved requests (header x-admin-key)
 */
const router = Router();

const buckets = new Map<string, { count: number; resetAt: number }>();
function throttled(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  b.count += 1;
  return b.count > limit;
}
const ipOf = (req: any) => (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
const clean = (s: unknown, max: number) => String(s ?? '').trim().slice(0, max);

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};

function requireAdmin(req: any, res: any) {
  const key = process.env.JEBI_ADMIN_KEY || '';
  if (!key) {
    res.status(503).json({ message: 'Vendor inbox is not set up yet (JEBI_ADMIN_KEY missing).' });
    return false;
  }
  if (!safeEqual(String(req.headers['x-admin-key'] || ''), key)) {
    res.status(401).json({ message: 'Wrong admin key.' });
    return false;
  }
  return true;
}

router.post('/', async (req, res) => {
  if (clean(req.body?.website, 200)) return res.json({ ok: true });
  if (throttled(`vendor:${ipOf(req)}`, 5, 10 * 60 * 1000)) {
    return res.status(429).json({ ok: false, message: 'Too many submissions. Please wait a few minutes and try again.' });
  }

  const parsed = parseVendorRegistration(req.body);
  if (!parsed.ok) return res.status(400).json({ ok: false, message: parsed.message });
  const registration = parsed.value;

  let id: number | null = null;
  if (vendorStoreAvailable()) {
    try {
      id = await saveVendor(registration);
    } catch (e) {
      console.error('JEBI vendor save failed', e);
    }
  }

  let emailSent = false;
  let emailError: string | null = null;
  try {
    await sendVendorEmail(registration, id);
    emailSent = true;
  } catch (e) {
    emailError = e instanceof Error ? e.message : 'Email failed';
    console.error(`JEBI vendor email failed${id ? ` for #${id}` : ''}`, e);
  }

  if (id && vendorStoreAvailable()) {
    await markVendorEmail(id, emailSent, emailSent ? null : emailError).catch((e) => {
      console.error('JEBI vendor email status update failed', e);
    });
  }

  if (!id && !emailSent) {
    return res.status(503).json({
      ok: false,
      message: 'We could not save your registration just now. Please try again, or contact Info@mthc1867.org.',
    });
  }

  res.json({ ok: true, id, emailSent });
});

router.get('/registrations', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  if (!vendorStoreAvailable()) return res.status(503).json({ message: 'Database not connected.' });
  try {
    const registrations = await listVendors();
    res.json({ count: registrations.length, registrations });
  } catch (e) {
    console.error('JEBI vendor inbox failed', e);
    res.status(500).json({ message: 'Could not load vendor registrations.' });
  }
});

export default router;
