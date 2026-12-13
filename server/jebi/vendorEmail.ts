import nodemailer from 'nodemailer';
import { buildVendorEmail, DEFAULT_VENDOR_EMAIL, type VendorRegistration } from './vendorForm';

/**
 * Emails a vendor registration to the organizer.
 *
 * Uses the mail provider already used by shop orders and the fundraiser:
 *   RESEND_API_KEY
 *     or SMTP_HOST + SMTP_PORT + SMTP_USER + SMTP_PASS
 *   MAIL_FROM          optional sender, e.g. "JEBI <vendors@mthc1867.org>"
 *   JEBI_VENDOR_EMAIL  who receives requests (defaults to sdavis@mthc1867.org)
 *
 * The JEBI Render service does not have these set yet. Until one provider is
 * configured, registrations are still saved in the database and nothing is emailed.
 */

const recipients = () =>
  (process.env.JEBI_VENDOR_EMAIL || DEFAULT_VENDOR_EMAIL)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const vendorEmailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER));

const mailFrom = () => process.env.MAIL_FROM || process.env.SMTP_USER || 'JEBI Vendors <vendors@mthc1867.org>';

let transport: nodemailer.Transporter | null = null;
function smtp() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

/** Sends the registration. Throws if mail is not configured or the provider rejects it. */
export async function sendVendorEmail(v: VendorRegistration, id: number | null) {
  if (!vendorEmailConfigured()) throw new Error('EMAIL_NOT_CONFIGURED');
  const { subject, text, html } = buildVendorEmail(v, id);
  const to = recipients();
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: mailFrom(), to, subject, html, text, reply_to: v.email }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return;
  }
  await smtp().sendMail({ from: mailFrom(), to, replyTo: v.email, subject, html, text });
}
