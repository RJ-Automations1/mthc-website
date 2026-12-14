/**
 * Vendor registration for the Jay Edwards Baseball Invitational.
 * Shared by the form page and the API so the fee and required fields stay in sync.
 * $100 per day. No payment is collected here — the organizer confirms, then sends
 * payment instructions.
 */

export const VENDOR_FEE_PER_DAY = 100;

export const VENDOR_DAYS = [
  { id: 'fri', label: 'Fri, Feb 5', dateLabel: 'Friday, February 5, 2027' },
  { id: 'sat', label: 'Sat, Feb 6', dateLabel: 'Saturday, February 6, 2027' },
  { id: 'sun', label: 'Sun, Feb 7', dateLabel: 'Sunday, February 7, 2027' },
] as const;

export type VendorDayId = (typeof VENDOR_DAYS)[number]['id'];

export const VENDOR_CATEGORIES = [
  { id: 'food', label: 'Food / Beverage' },
  { id: 'merchandise', label: 'Merchandise' },
  { id: 'services', label: 'Services' },
  { id: 'other', label: 'Other' },
] as const;

export type VendorCategoryId = (typeof VENDOR_CATEGORIES)[number]['id'];

export const VENDOR_REQUIREMENTS = [
  'The vendor registration fee is $100 per day ($200 for two days; $300 for all three days).',
  'All proceeds benefit the Maroon Tiger Homerun Club.',
  'Vendors must supply their own tables, chairs, displays, equipment, and other materials needed to operate.',
  'Submission of this form is a registration request; participation and payment instructions are subject to organizer confirmation.',
  'Vendors are responsible for complying with applicable permits, food-safety rules, and venue requirements.',
] as const;

export const VENDOR_CONTACTS = [
  { label: 'General', email: 'Info@mthc1867.org' },
  { label: 'Sponsorships', email: 'sdavis@mthc1867.org' },
  { label: 'Media', email: 'jebi@perezsportsgroup.com' },
] as const;

/** Where registration requests are emailed. Override with JEBI_VENDOR_EMAIL. */
export const DEFAULT_VENDOR_EMAIL = 'Info@mthc1867.org';
/** Copied on every registration email. Override with JEBI_VENDOR_CC (empty skips the copy). */
export const DEFAULT_VENDOR_CC = 'sdavis@mthc1867.org';

const splitEmails = (value: string) =>
  value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/** To defaults to the general info address. sdavis is CC unless that address is already a To. */
export function resolveVendorMailboxes(toSetting: string | undefined, ccSetting: string | undefined) {
  const to = splitEmails(toSetting || DEFAULT_VENDOR_EMAIL);
  const cc = splitEmails(ccSetting === undefined ? DEFAULT_VENDOR_CC : ccSetting).filter(
    (address) => !to.some((t) => t.toLowerCase() === address.toLowerCase()),
  );
  return { to, cc };
}

/** JSON body for the FormSubmit relay. `_cc` is omitted when there is nobody to copy. */
export function formSubmitBody(v: VendorRegistration, id: number | null, cc: string[]) {
  const { subject, text } = buildVendorEmail(v, id);
  const body: Record<string, string> = {
    _subject: subject,
    _template: 'table',
    _captcha: 'false',
    name: v.contactName,
    email: v.email,
    business: v.businessName,
    phone: v.phone,
    mailing_address: v.mailingAddress,
    products: v.products,
    category: categoryLabel(v.category),
    vending_dates: v.days.map(dayLabel).join('; '),
    days_selected: String(v.dayCount),
    registration_fee: `$${v.total}`,
    signature: v.signature,
    date: v.signedOn,
    message: text,
  };
  if (cc.length) body._cc = cc.join(',');
  return body;
}

/** FormSubmit's AJAX API uses HTTP 200 for errors too. success is the string "true" or "false". */
export function formSubmitAccepted(data: { success?: unknown } | null | undefined) {
  return String(data?.success) === 'true';
}

const DAY_IDS = new Set<string>(VENDOR_DAYS.map((d) => d.id));
const CATEGORY_IDS = new Set<string>(VENDOR_CATEGORIES.map((c) => c.id));

export function vendorFee(dayIds: readonly string[]) {
  const selected = VENDOR_DAYS.filter((d) => dayIds.includes(d.id)).map((d) => d.id);
  return { days: selected, dayCount: selected.length, total: selected.length * VENDOR_FEE_PER_DAY };
}

export function dayLabel(id: string) {
  return VENDOR_DAYS.find((d) => d.id === id)?.dateLabel ?? id;
}

export function categoryLabel(id: string) {
  return VENDOR_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export interface VendorRegistration {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  mailingAddress: string;
  products: string;
  category: VendorCategoryId;
  days: VendorDayId[];
  dayCount: number;
  total: number;
  agreed: true;
  signature: string;
  signedOn: string;
}

export type VendorResult = { ok: true; value: VendorRegistration } | { ok: false; message: string };

const clean = (s: unknown, max: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanBlock = (s: unknown, max: number) => String(s ?? '').trim().slice(0, max);
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function validDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Validates a registration body. The honeypot is checked by the route, not here. */
export function parseVendorRegistration(body: unknown): VendorResult {
  const b = (body ?? {}) as Record<string, unknown>;
  const businessName = clean(b.businessName, 200);
  const contactName = clean(b.contactName, 200);
  const email = clean(b.email, 200);
  const phone = clean(b.phone, 40);
  const mailingAddress = cleanBlock(b.mailingAddress, 500);
  const products = cleanBlock(b.products, 4000);
  const category = clean(b.category, 40);
  const rawDays = Array.isArray(b.days) ? b.days.map((d) => clean(d, 10)) : [];
  const days = [...new Set(rawDays.filter((d) => DAY_IDS.has(d)))] as VendorDayId[];
  const signature = clean(b.signature, 200);
  const signedOn = clean(b.signedOn, 10);
  const agreed = b.agreed === true;

  if (!businessName) return { ok: false, message: 'Please enter the business or organization name.' };
  if (!contactName) return { ok: false, message: 'Please enter the contact person.' };
  if (!isEmail(email)) return { ok: false, message: 'Please enter a valid email address.' };
  if (phone.replace(/\D/g, '').length < 7) return { ok: false, message: 'Please enter a phone number.' };
  if (!mailingAddress) return { ok: false, message: 'Please enter a mailing address.' };
  if (!products) return { ok: false, message: 'Please describe the products or services you will offer.' };
  if (!CATEGORY_IDS.has(category)) return { ok: false, message: 'Please choose a vendor category.' };
  if (days.length === 0) return { ok: false, message: 'Please select at least one vending date.' };
  if (!agreed) return { ok: false, message: 'Please confirm that you have read and agree to the vendor requirements.' };
  if (signature.length < 3) return { ok: false, message: 'Please type your full name as your signature.' };
  if (!validDate(signedOn)) return { ok: false, message: 'Please enter the date.' };

  const fee = vendorFee(days);
  return {
    ok: true,
    value: {
      businessName,
      contactName,
      email,
      phone,
      mailingAddress,
      products,
      category: category as VendorCategoryId,
      days: fee.days,
      dayCount: fee.dayCount,
      total: fee.total,
      agreed: true,
      signature,
      signedOn,
    },
  };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function buildVendorEmail(v: VendorRegistration, id: number | null) {
  const money = `$${v.total.toLocaleString('en-US')}`;
  const dates = v.days.map(dayLabel).join('; ');
  const subject = `JEBI vendor request: ${v.businessName} — ${v.dayCount} day${v.dayCount === 1 ? '' : 's'}, ${money}`;
  const rows: [string, string][] = [
    ['Registration #', id ? String(id) : 'Not stored (email only)'],
    ['Business / organization', v.businessName],
    ['Contact person', v.contactName],
    ['Email', v.email],
    ['Phone', v.phone],
    ['Mailing address', v.mailingAddress],
    ['Products or services', v.products],
    ['Category', categoryLabel(v.category)],
    ['Vending dates', dates],
    ['Days selected', String(v.dayCount)],
    ['Total registration fee', `${money} ($100 × ${v.dayCount})`],
    ['Agreed to requirements', 'Yes'],
    ['Signature', v.signature],
    ['Date', v.signedOn],
  ];
  const text = [
    'New vendor registration request — Inaugural Jay Edwards Baseball Invitational.',
    'February 5–7, 2027 · Gresham Park, Atlanta, GA.',
    'This is a request only. Send payment instructions after you confirm the space.',
    '',
    ...rows.map(([k, val]) => `${k}: ${val}`),
  ].join('\n');

  const td = 'padding:6px 12px;border-bottom:1px solid #eee;vertical-align:top';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#111;max-width:640px">
  <h2 style="margin:0 0 4px;color:#7B102A">Vendor registration request${id ? ` #${id}` : ''}</h2>
  <p style="margin:0 0 16px;color:#555">Inaugural Jay Edwards Baseball Invitational · February 5–7, 2027 · Gresham Park, Atlanta, GA. Vendor space is $100 per day. This is a request only — send payment instructions after you confirm the space.</p>
  <table style="border-collapse:collapse;width:100%">
    ${rows.map(([k, val]) => `<tr><td style="${td};color:#555;white-space:nowrap">${esc(k)}</td><td style="${td};font-weight:bold;white-space:pre-wrap">${esc(val)}</td></tr>`).join('')}
  </table>
</div>`;
  return { subject, text, html };
}
