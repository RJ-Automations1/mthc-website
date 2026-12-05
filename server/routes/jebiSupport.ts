import { Router } from 'express';
import crypto from 'crypto';
import { SUPPORT_TOPICS, listMessages, saveMessage, setMessageStatus, supportAvailable, type SupportTopic } from '../jebi/support';

/**
 * JEBI support API (replaces every "email us" link on the JEBI site).
 *
 *   POST /api/jebi/support                    { topic, name, email, phone?, org?, message, website(honeypot) }
 *   GET  /api/jebi/support/messages           all messages            (header x-admin-key)
 *   POST /api/jebi/support/messages/:id/status { status: new|done }   (header x-admin-key)
 *
 * The inbox uses the same JEBI_ADMIN_KEY as /shop/inventory. No email is sent.
 */
const router = Router();

const safeEqual = (a: string, b: string) => {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
};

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
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

router.post('/', async (req, res) => {
  // Bots fill the hidden field: pretend it worked and save nothing
  if (clean(req.body?.website, 200)) return res.json({ ok: true });
  if (throttled(`support:${ipOf(req)}`, 6, 10 * 60 * 1000)) {
    return res.status(429).json({ ok: false, message: 'Too many messages. Please wait a few minutes and try again.' });
  }
  if (!supportAvailable()) return res.status(503).json({ ok: false, message: 'Messages are unavailable right now. Please try again later.' });

  const topic = clean(req.body?.topic, 20) as SupportTopic;
  const name = clean(req.body?.name, 120);
  const email = clean(req.body?.email, 200);
  const phone = clean(req.body?.phone, 40) || null;
  const org = clean(req.body?.org, 160) || null;
  const message = clean(req.body?.message, 5000);
  if (!SUPPORT_TOPICS.includes(topic)) return res.status(400).json({ ok: false, message: 'Please choose a topic.' });
  if (!name) return res.status(400).json({ ok: false, message: 'Please enter your name.' });
  if (!isEmail(email)) return res.status(400).json({ ok: false, message: 'Please enter a valid email address.' });
  if (!message) return res.status(400).json({ ok: false, message: 'Please enter a message.' });

  try {
    const id = await saveMessage({ topic, name, email, phone, org, message });
    res.json({ ok: true, id });
  } catch (e) {
    console.error('JEBI support message failed', e);
    res.status(500).json({ ok: false, message: 'Something went wrong sending your message. Please try again.' });
  }
});

function requireAdmin(req: any, res: any) {
  const key = process.env.JEBI_ADMIN_KEY || '';
  if (!key) {
    res.status(503).json({ message: 'Inbox is not set up yet (JEBI_ADMIN_KEY missing).' });
    return false;
  }
  if (!safeEqual(String(req.headers['x-admin-key'] || ''), key)) {
    res.status(401).json({ message: 'Wrong admin key.' });
    return false;
  }
  return true;
}

router.get('/messages', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  if (!supportAvailable()) return res.status(503).json({ message: 'Database not connected.' });
  try {
    res.json({ messages: await listMessages() });
  } catch (e) {
    console.error('JEBI support inbox failed', e);
    res.status(500).json({ message: 'Could not load messages.' });
  }
});

router.post('/messages/:id/status', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const status = String(req.body?.status || '');
  const id = Number(req.params.id);
  if (!['new', 'done'].includes(status) || !Number.isInteger(id)) return res.status(400).json({ message: 'Invalid request.' });
  const ok = await setMessageStatus(id, status as 'new' | 'done').catch(() => false);
  if (!ok) return res.status(404).json({ message: 'Message not found.' });
  res.json({ ok: true });
});

export default router;
