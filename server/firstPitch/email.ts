import nodemailer from 'nodemailer';
import { FIRST_PITCH_EVENT, formatCents } from './catalog';
import type { FirstPitchOrder } from './store';

const providerConfigured = () =>
  Boolean(process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER));

export const firstPitchEmailEnabled = () => providerConfigured();

const mailFrom = () =>
  process.env.MAIL_FROM ||
  process.env.SMTP_USER ||
  'Maroon Tiger Homerun Club <events@mthc1867.org>';

let transport: nodemailer.Transporter | null = null;
function smtp() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 587);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));
}

export async function sendFirstPitchConfirmationEmail(params: {
  order: FirstPitchOrder;
  confirmationUrl: string;
  checkinUrl: string;
  qrDataUrl: string;
}): Promise<boolean> {
  if (!providerConfigured()) return false;
  const { order, confirmationUrl, checkinUrl, qrDataUrl } = params;
  const totalFormatted = formatCents(order.total_cents);
  const subject = `Your Ticket Confirmation — ${FIRST_PITCH_EVENT.title} (${order.ref})`;

  const text = [
    `Thank you, ${order.buyer_name}!`,
    '',
    `Your registration for the ${FIRST_PITCH_EVENT.title} is confirmed.`,
    '',
    `Confirmation Code: ${order.ref}`,
    `Selection: ${order.tier_name} × ${order.qty}`,
    `Guests / Seats: ${order.guest_count}`,
    order.sponsor_name ? `Sponsor / Organization: ${order.sponsor_name}` : null,
    `Total Paid: ${totalFormatted}`,
    '',
    `Date: ${FIRST_PITCH_EVENT.dateLabel}`,
    `Venue: ${FIRST_PITCH_EVENT.venueName}, ${FIRST_PITCH_EVENT.venueAddress}`,
    `Schedule: 4:30 PM Check-In | 5:00 PM Dinner & Program | 7:30 PM Closing`,
    '',
    `View or print your QR code pass: ${confirmationUrl}`,
    `Check-in link: ${checkinUrl}`,
    '',
    `Questions? Email ${FIRST_PITCH_EVENT.contactEmail}`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  const base64Png = qrDataUrl.replace(/^data:image\/png;base64,/, '');

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#FAF8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e5e0d8;">
    <div style="background:#660000;color:#fff;padding:24px 28px;border-bottom:4px solid #D4AF37;">
      <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4AF37;font-weight:700;">Maroon Tiger Homerun Club Inc</p>
      <h1 style="margin:8px 0 0;font-size:22px;line-height:1.2;">${esc(FIRST_PITCH_EVENT.title)}</h1>
      <p style="margin:6px 0 0;font-size:13px;color:rgba(255,255,255,0.85);">${esc(FIRST_PITCH_EVENT.dateLabel)} · ${esc(FIRST_PITCH_EVENT.venueName)}</p>
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 16px;font-size:15px;">Hi ${esc(order.buyer_name)}, thank you for supporting Morehouse College Baseball! Present this QR code at Forbes Arena starting at 4:30 PM for check-in.</p>
      <div style="text-align:center;margin:20px 0;padding:20px;background:#FAF8F5;border-radius:12px;">
        <img src="cid:first-pitch-qr" alt="Check-in QR Code" width="220" height="220" style="display:block;margin:0 auto;" />
        <p style="margin:10px 0 0;font-family:monospace;font-size:16px;font-weight:700;letter-spacing:2px;color:#660000;">${esc(order.ref)}</p>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:20px;">
        <tr><td style="padding:6px 0;color:#666;">Selection</td><td style="padding:6px 0;text-align:right;font-weight:600;">${esc(order.tier_name)} × ${order.qty}</td></tr>
        <tr><td style="padding:6px 0;color:#666;">Guests / Seats</td><td style="padding:6px 0;text-align:right;font-weight:600;">${order.guest_count}</td></tr>
        ${order.sponsor_name ? `<tr><td style="padding:6px 0;color:#666;">Sponsor</td><td style="padding:6px 0;text-align:right;font-weight:600;">${esc(order.sponsor_name)}</td></tr>` : ''}
        <tr><td style="padding:6px 0;color:#666;">Total Paid</td><td style="padding:6px 0;text-align:right;font-weight:700;color:#660000;">${esc(totalFormatted)}</td></tr>
      </table>
      <p style="margin:0 0 16px;font-size:13px;color:#444;">
        <strong>Venue:</strong> ${esc(FIRST_PITCH_EVENT.venueName)}, ${esc(FIRST_PITCH_EVENT.venueAddress)}<br/>
        <strong>Schedule:</strong> 4:30 PM Check-In · 5:00 PM Dinner &amp; Program · 7:30 PM Closing
      </p>
      <p style="margin:0 0 16px;">
        <a href="${esc(confirmationUrl)}" style="display:inline-block;background:#660000;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;font-size:14px;">View Printable Ticket Pass</a>
      </p>
      <p style="margin:0;font-size:12px;color:#777;">Questions? Contact <a href="mailto:${esc(FIRST_PITCH_EVENT.contactEmail)}" style="color:#660000;">${esc(FIRST_PITCH_EVENT.contactEmail)}</a>.</p>
    </div>
  </div>
</body>
</html>`;

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: mailFrom(),
        to: [order.buyer_email],
        reply_to: FIRST_PITCH_EVENT.contactEmail,
        subject,
        text,
        html,
        attachments: [
          {
            filename: `first-pitch-${order.ref}.png`,
            content: base64Png,
            content_id: 'first-pitch-qr',
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return true;
  }

  await smtp().sendMail({
    from: mailFrom(),
    to: order.buyer_email,
    replyTo: FIRST_PITCH_EVENT.contactEmail,
    subject,
    text,
    html,
    attachments: [
      {
        filename: `first-pitch-${order.ref}.png`,
        content: Buffer.from(base64Png, 'base64'),
        cid: 'first-pitch-qr',
      },
    ],
  });
  return true;
}
