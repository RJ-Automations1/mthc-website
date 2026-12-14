import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Printer, Store } from 'lucide-react';
import { JEBI } from './data';
import { JebiHero } from './components';
import { PHOTOS } from '../../lib/photos';
import usePageTitle from './usePageTitle';
import { jebiPath } from '../../lib/siteMode';
import {
  VENDOR_CATEGORIES,
  VENDOR_CONTACTS,
  VENDOR_DAYS,
  VENDOR_FEE_PER_DAY,
  VENDOR_REQUIREMENTS,
  categoryLabel,
  dayLabel,
  vendorFee,
  type VendorCategoryId,
  type VendorDayId,
} from '../../../server/jebi/vendorForm';

const today = () => {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const blank = () => ({
  businessName: '',
  contactName: '',
  email: '',
  phone: '',
  mailingAddress: '',
  products: '',
  category: '' as VendorCategoryId | '',
  days: [] as VendorDayId[],
  agreed: false,
  signature: '',
  signedOn: today(),
  website: '',
});

export default function JebiVendors() {
  usePageTitle('Become a Vendor');
  const [form, setForm] = useState(blank);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ id: number | null; email: string } | null>(null);
  const fee = useMemo(() => vendorFee(form.days), [form.days]);

  const toggleDay = (id: VendorDayId) => {
    setForm((f) => ({ ...f, days: f.days.includes(id) ? f.days.filter((d) => d !== id) : [...f.days, id] }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (fee.dayCount === 0) return setError('Please select at least one vending date.');
    if (!form.agreed) return setError('Please confirm that you have read and agree to the vendor requirements.');
    setSending(true);
    const r = await fetch('/api/jebi/vendors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, agreed: form.agreed }),
    }).catch(() => null);
    setSending(false);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok || !d.ok) return setError(d.message || 'Could not submit your registration. Please try again.');
    setDone({ id: d.id ?? null, email: form.email });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <JebiHero
        eyebrow="Vendors"
        title="Become a Vendor"
        subtitle={`Vendor space is $${VENDOR_FEE_PER_DAY} per day at ${JEBI.venue}. Fill in the form and press Submit. Proceeds benefit the Maroon Tiger Homerun Club.`}
        image={PHOTOS.jebiPartnersHero}
      >
        <a href="#vendor-registration" className="btn-gold uppercase tracking-wider text-sm no-print">
          <Store className="w-4 h-4" /> Submit the form
        </a>
      </JebiHero>

      <section className="container-page">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-jebi">Vendor registration form</p>
          <h2 className="mt-2 font-display uppercase text-4xl md:text-5xl font-bold text-ink leading-none">
            {JEBI.edition} {JEBI.name}
          </h2>
          <p className="mt-3 text-gray-600">
            {JEBI.dates} · {JEBI.venue}, {JEBI.city}. Vendor space: ${VENDOR_FEE_PER_DAY} per day. No payment is collected
            on this form. After the organizer confirms your space, payment instructions will follow.{' '}
            <Link to={jebiPath('/vendors/print')} className="font-semibold text-jebi underline no-print">
              Print a blank form
            </Link>{' '}
            if you would rather fill it out on paper.
          </p>
        </div>

        {done ? (
          <div role="status" className="mt-10 card p-8 md:p-10 hover:translate-y-0 max-w-3xl">
            <CheckCircle2 className="w-12 h-12 text-jebi" aria-hidden="true" />
            <h2 className="mt-4 font-display uppercase text-4xl font-bold text-ink leading-none">Registration received</h2>
            <p className="mt-4 text-lg text-gray-600">
              Thank you. We have your vendor registration request
              {done.id ? (
                <>
                  {' '}
                  <strong className="text-ink">#{done.id}</strong>
                </>
              ) : null}
              . Participation is not final until the organizer confirms it. Payment instructions will be sent to{' '}
              <strong className="text-ink">{done.email}</strong>.
            </p>
            <dl className="mt-6 grid sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Business</dt>
                <dd className="mt-1 font-semibold text-ink">{form.businessName}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Category</dt>
                <dd className="mt-1 font-semibold text-ink">{categoryLabel(form.category)}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Dates</dt>
                <dd className="mt-1 font-semibold text-ink">{fee.days.map(dayLabel).join(', ')}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wider text-gray-500">Registration fee</dt>
                <dd className="mt-1 font-display text-3xl font-bold text-jebi">${fee.total}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="btn-secondary mt-8 text-sm uppercase tracking-wider"
              onClick={() => {
                setForm(blank());
                setDone(null);
              }}
            >
              Submit another registration
            </button>
          </div>
        ) : (
          <form id="vendor-registration" onSubmit={submit} className="mt-10 grid lg:grid-cols-12 gap-8 items-start scroll-mt-28">
            <div className="lg:col-span-8 card p-6 md:p-8 hover:translate-y-0 space-y-8">
              <fieldset className="space-y-4">
                <legend className="font-display uppercase text-2xl font-bold text-ink">Vendor information</legend>
                <label className="block text-sm font-semibold text-gray-700">
                  Business / Organization Name *
                  <input
                    required
                    className="input mt-1"
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    autoComplete="organization"
                  />
                </label>
                <label className="block text-sm font-semibold text-gray-700">
                  Contact Person *
                  <input
                    required
                    className="input mt-1"
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    autoComplete="name"
                  />
                </label>
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="text-sm font-semibold text-gray-700">
                    Email Address *
                    <input
                      required
                      type="email"
                      className="input mt-1"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      autoComplete="email"
                    />
                  </label>
                  <label className="text-sm font-semibold text-gray-700">
                    Phone Number *
                    <input
                      required
                      type="tel"
                      className="input mt-1"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      autoComplete="tel"
                    />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-gray-700">
                  Mailing Address *
                  <textarea
                    required
                    rows={3}
                    className="input mt-1"
                    value={form.mailingAddress}
                    onChange={(e) => setForm({ ...form, mailingAddress: e.target.value })}
                    autoComplete="street-address"
                  />
                </label>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="font-display uppercase text-2xl font-bold text-ink">Vendor details</legend>
                <label className="block text-sm font-semibold text-gray-700">
                  Type of products or services offered *
                  <textarea
                    required
                    rows={4}
                    className="input mt-1"
                    value={form.products}
                    onChange={(e) => setForm({ ...form, products: e.target.value })}
                  />
                </label>
                <div>
                  <p className="text-sm font-semibold text-gray-700">Vendor category * <span className="font-normal text-gray-500">Select one</span></p>
                  <div className="mt-2 grid sm:grid-cols-2 gap-2">
                    {VENDOR_CATEGORIES.map((c) => (
                      <label
                        key={c.id}
                        className={`flex items-center gap-3 rounded-xl px-4 py-3 cursor-pointer ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-jebi ${
                          form.category === c.id ? 'bg-jebi text-white ring-jebi' : 'bg-white text-ink ring-black/10 hover:ring-jebi/40'
                        }`}
                      >
                        <input
                          required
                          type="radio"
                          name="category"
                          value={c.id}
                          checked={form.category === c.id}
                          onChange={() => setForm({ ...form, category: c.id })}
                          className="h-4 w-4 accent-gold"
                        />
                        {c.label}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-700">
                    Requested vending date(s) * <span className="font-normal text-gray-500">${VENDOR_FEE_PER_DAY} each</span>
                  </p>
                  <div className="mt-2 grid sm:grid-cols-3 gap-2">
                    {VENDOR_DAYS.map((d) => {
                      const on = form.days.includes(d.id);
                      return (
                        <label
                          key={d.id}
                          className={`flex items-start gap-3 rounded-xl px-4 py-3 cursor-pointer ring-1 transition ${
                            on ? 'bg-jebi text-white ring-jebi' : 'bg-white text-ink ring-black/10 hover:ring-jebi/40'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggleDay(d.id)}
                            className="mt-1 h-4 w-4 accent-gold"
                          />
                          <span>
                            <span className="block font-semibold leading-tight">{d.label}</span>
                            <span className={`block text-xs mt-1 ${on ? 'text-gold' : 'text-gray-500'}`}>${VENDOR_FEE_PER_DAY}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="font-display uppercase text-2xl font-bold text-ink">Vendor requirements & acknowledgement</legend>
                <ul className="space-y-2 text-sm text-gray-700">
                  {VENDOR_REQUIREMENTS.map((line) => (
                    <li key={line} className="flex gap-2">
                      <span className="text-jebi font-bold" aria-hidden="true">•</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <label className="flex gap-3 text-sm font-semibold text-ink">
                  <input
                    required
                    type="checkbox"
                    checked={form.agreed}
                    onChange={(e) => setForm({ ...form, agreed: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-jebi"
                  />
                  <span>I have read and agree to the vendor requirements above.</span>
                </label>
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="text-sm font-semibold text-gray-700">
                    Signature (typed full name) *
                    <input
                      required
                      className="input mt-1"
                      value={form.signature}
                      onChange={(e) => setForm({ ...form, signature: e.target.value })}
                      autoComplete="name"
                    />
                  </label>
                  <label className="text-sm font-semibold text-gray-700">
                    Date *
                    <input
                      required
                      type="date"
                      className="input mt-1"
                      value={form.signedOn}
                      onChange={(e) => setForm({ ...form, signedOn: e.target.value })}
                    />
                  </label>
                </div>
              </fieldset>

              <label className="hidden" aria-hidden="true">
                Website
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </label>

              <div className="rounded-2xl bg-cream ring-1 ring-jebi/20 px-4 py-3 text-sm lg:hidden">
                <p>
                  {fee.dayCount} {fee.dayCount === 1 ? 'day' : 'days'} selected ·{' '}
                  <strong className="font-display text-2xl text-jebi">${fee.total}</strong>
                </p>
                <p className="text-gray-600">Payment instructions follow organizer confirmation.</p>
              </div>
              {error && (
                <p role="alert" className="text-sm font-semibold text-red-700">
                  {error}
                </p>
              )}
              <button type="submit" disabled={sending} className="btn-gold w-full uppercase tracking-wider text-base py-4 disabled:opacity-60">
                <Store className="w-5 h-5" aria-hidden="true" /> {sending ? 'Submitting…' : 'Submit'}
              </button>
              <p className="text-xs text-gray-500">
                Submitting this form does not reserve your space or collect payment. The organizer will confirm participation
                and send payment instructions.
              </p>
            </div>

            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
              <div className="rounded-3xl bg-jebi text-white p-6">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Registration fee</p>
                <p className="mt-3 text-sm text-white/80">
                  Number of days selected: <strong className="text-white">{fee.dayCount}</strong>
                </p>
                <p className="mt-2 font-display text-5xl font-bold leading-none">${fee.total}</p>
                <p className="mt-2 text-sm text-white/75">${VENDOR_FEE_PER_DAY} × {fee.dayCount} {fee.dayCount === 1 ? 'day' : 'days'}</p>
                <p className="mt-4 text-sm text-white/80">Payment instructions follow organizer confirmation.</p>
              </div>
              <div className="card p-6 hover:translate-y-0">
                <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500">Questions / contact</h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {VENDOR_CONTACTS.map((c) => (
                    <li key={c.label}>
                      <span className="text-gray-500">{c.label}: </span>
                      <a href={`mailto:${c.email}`} className="font-semibold text-jebi hover:underline">
                        {c.email}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <Link to={jebiPath('/vendors/print')} className="inline-flex items-center gap-2 text-sm font-semibold text-jebi hover:underline no-print">
                <Printer className="w-4 h-4" /> Print a blank form
              </Link>
            </aside>
          </form>
        )}
      </section>
    </>
  );
}
