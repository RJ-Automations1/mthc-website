import nodemailer from 'nodemailer';
import {
  buildVendorEmail,
  formSubmitAccepted,
  formSubmitBody,
  resolveVendorMailboxes,
  type VendorRegistration,
} from './vendorForm';

/**
 * Emails a vendor registration to Info@mthc1867.org and copies sdavis@mthc1867.org.
 *
 * 1. Resend (RESEND_API_KEY) or SMTP (SMTP_HOST + SMTP_USER, plus SMTP_PORT / SMTP_PASS)
 *    when those are set. MAIL_FROM overrides the sender. JEBI_VENDOR_EMAIL overrides
 *    the To address. JEBI_VENDOR_CC overrides the copy (set it empty to skip).
 * 2. Otherwise FormSubmit (https://formsubmit.co/ajax/…), which needs no account.
 *    The first delivery to a new address emails that inbox an Activate Form link.
 *    Until someone clicks it, FormSubmit holds the submission (about 30 days) and
 *    each new submit sends another activation email. After the click, held
 *    submissions and later ones are delivered, including the CC.
 */

const mailboxes = () => resolveVendorMailboxes(process.env.JEBI_VENDOR_EMAIL, process.env.JEBI_VENDOR_CC);

export const vendorEmailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER));

const mailFrom = () => process.env.MAIL_FROM || process.env.SMTP_USER || 'JEBI Vendors <vendors@mthc1867.org>';

/** Referer FormSubmit requires. A server request with no referer is rejected. */
const formSubmitReferer = () => process.env.JEBI_PUBLIC_URL || 'https://supportjebi.org/vendors';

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

async function sendViaProvider(v: VendorRegistration, id: number | null) {
  const { subject, text, html } = buildVendorEmail(v, id);
  const { to, cc } = mailboxes();
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: mailFrom(),
        to,
        cc: cc.length ? cc : undefined,
        subject,
        html,
        text,
        reply_to: v.email,
      }),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return 'resend' as const;
  }
  await smtp().sendMail({
    from: mailFrom(),
    to,
    cc: cc.length ? cc : undefined,
    replyTo: v.email,
    subject,
    html,
    text,
  });
  return 'smtp' as const;
}

async function sendViaFormSubmit(v: VendorRegistration, id: number | null) {
  const { to, cc } = mailboxes();
  const target = to[0];
  if (!target) throw new Error('No vendor email recipient');
  const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(target)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Referer: formSubmitReferer(),
      Origin: new URL(formSubmitReferer()).origin,
    },
    body: JSON.stringify(formSubmitBody(v, id, cc)),
  });
  const data = (await r.json().catch(() => null)) as { success?: unknown; message?: string } | null;
  if (!formSubmitAccepted(data)) {
    throw new Error(data?.message || `FormSubmit ${r.status}`);
  }
  return 'formsubmit' as const;
}

/** Sends the registration. Uses Resend or SMTP when configured, otherwise FormSubmit. */
export async function sendVendorEmail(v: VendorRegistration, id: number | null) {
  if (vendorEmailConfigured()) return sendViaProvider(v, id);
  return sendViaFormSubmit(v, id);
}
