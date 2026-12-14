import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_VENDOR_CC,
  DEFAULT_VENDOR_EMAIL,
  buildVendorEmail,
  formSubmitAccepted,
  formSubmitBody,
  parseVendorRegistration,
  resolveVendorMailboxes,
  vendorFee,
} from './vendorForm';

const valid = {
  businessName: 'Peachtree Grill',
  contactName: 'Avery Johnson',
  email: 'avery@example.com',
  phone: '(404) 555-0199',
  mailingAddress: '100 Peachtree St\nAtlanta, GA 30303',
  products: 'Smoked turkey plates and lemonade.',
  category: 'food',
  days: ['fri', 'sun'],
  agreed: true,
  signature: 'Avery Johnson',
  signedOn: '2026-12-13',
};

describe('vendorFee', () => {
  it('charges $100 for each selected day and ignores duplicates', () => {
    assert.deepEqual(vendorFee([]), { days: [], dayCount: 0, total: 0 });
    assert.deepEqual(vendorFee(['sat']), { days: ['sat'], dayCount: 1, total: 100 });
    assert.deepEqual(vendorFee(['sun', 'fri', 'fri']), { days: ['fri', 'sun'], dayCount: 2, total: 200 });
    assert.deepEqual(vendorFee(['fri', 'sat', 'sun']), { days: ['fri', 'sat', 'sun'], dayCount: 3, total: 300 });
  });
});

describe('parseVendorRegistration', () => {
  it('accepts a complete registration and computes the fee', () => {
    const result = parseVendorRegistration(valid);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.total, 200);
    assert.equal(result.value.dayCount, 2);
    assert.deepEqual(result.value.days, ['fri', 'sun']);
    assert.equal(result.value.category, 'food');
  });

  it('rejects each required field', () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ businessName: '  ' }, 'business or organization'],
      [{ contactName: '' }, 'contact person'],
      [{ email: 'not-an-email' }, 'valid email'],
      [{ phone: '12' }, 'phone number'],
      [{ mailingAddress: '' }, 'mailing address'],
      [{ products: '   ' }, 'products or services'],
      [{ category: 'booth' }, 'vendor category'],
      [{ days: [] }, 'at least one vending date'],
      [{ agreed: false }, 'agree to the vendor requirements'],
      [{ signature: 'A' }, 'full name'],
      [{ signedOn: '13/12/2026' }, 'date'],
    ];
    for (const [patch, snippet] of cases) {
      const result = parseVendorRegistration({ ...valid, ...patch });
      assert.equal(result.ok, false, JSON.stringify(patch));
      if (result.ok) continue;
      assert.match(result.message, new RegExp(snippet, 'i'));
    }
  });

  it('drops unknown days and still prices the real ones', () => {
    const result = parseVendorRegistration({ ...valid, days: ['mon', 'sat'] });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value.days, ['sat']);
    assert.equal(result.value.total, 100);
  });
});

describe('vendor mailboxes', () => {
  it('sends to Info@ and copies sdavis', () => {
    assert.equal(DEFAULT_VENDOR_EMAIL, 'Info@mthc1867.org');
    assert.equal(DEFAULT_VENDOR_CC, 'sdavis@mthc1867.org');
    assert.deepEqual(resolveVendorMailboxes(undefined, undefined), {
      to: ['Info@mthc1867.org'],
      cc: ['sdavis@mthc1867.org'],
    });
  });

  it('does not copy an address that is already a recipient', () => {
    assert.deepEqual(resolveVendorMailboxes('sdavis@mthc1867.org', undefined), {
      to: ['sdavis@mthc1867.org'],
      cc: [],
    });
    assert.deepEqual(resolveVendorMailboxes(undefined, ''), { to: ['Info@mthc1867.org'], cc: [] });
  });

  it('builds a FormSubmit body and only treats the string true as accepted', () => {
    const parsed = parseVendorRegistration(valid);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const body = formSubmitBody(parsed.value, 7, ['sdavis@mthc1867.org']);
    assert.equal(body.email, 'avery@example.com');
    assert.equal(body._cc, 'sdavis@mthc1867.org');
    assert.match(body._subject, /Peachtree Grill/);
    assert.equal(formSubmitAccepted({ success: 'true' }), true);
    assert.equal(formSubmitAccepted({ success: 'false' }), false);
    assert.equal(formSubmitAccepted({ success: false }), false);
  });
});

describe('buildVendorEmail', () => {
  it('includes the business, dates, and fee for the organizer', () => {
    const parsed = parseVendorRegistration(valid);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const mail = buildVendorEmail(parsed.value, 42);
    assert.match(mail.subject, /Peachtree Grill/);
    assert.match(mail.subject, /\$200/);
    assert.match(mail.text, /Friday, February 5, 2027/);
    assert.match(mail.text, /Sunday, February 7, 2027/);
    assert.match(mail.text, /Food \/ Beverage/);
    assert.match(mail.text, /Registration #: 42/);
    assert.match(mail.html, /Peachtree Grill/);
    assert.doesNotMatch(mail.html, /<script/i);
  });
});
