import { Link } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { JEBI } from './data';
import usePageTitle from './usePageTitle';
import { jebiPath } from '../../lib/siteMode';
import { VENDOR_CATEGORIES, VENDOR_CONTACTS, VENDOR_DAYS, VENDOR_FEE_PER_DAY, VENDOR_REQUIREMENTS } from '../../../server/jebi/vendorForm';

const Line = ({ label }: { label: string }) => (
  <div className="mt-4">
    <p className="text-xs font-bold uppercase tracking-wider text-gray-500">{label}</p>
    <div className="mt-2 border-b border-ink/30 h-8" />
  </div>
);

/** Blank paper form. Print this page, or choose “Save as PDF” in the print dialog. */
export default function JebiVendorPrint() {
  usePageTitle('Vendor registration form');
  return (
    <article className="bg-cream">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-28 pb-8 print:pt-0 print:pb-0">
        <div className="no-print mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Link to={jebiPath('/vendors')} className="btn-gold uppercase tracking-wider text-sm">
            Submit online
          </Link>
          <button type="button" onClick={() => window.print()} className="btn-secondary text-sm uppercase tracking-wider">
            <Printer className="w-4 h-4" /> Print / Save as PDF
          </button>
        </div>

        <div className="bg-white rounded-3xl ring-1 ring-black/5 shadow-sm p-6 sm:p-10 print:shadow-none print:ring-0 print:rounded-none print:p-0">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-jebi">Vendor registration form</p>
          <h1 className="mt-2 font-display uppercase text-4xl font-bold text-ink leading-none">{JEBI.edition} {JEBI.name}</h1>
          <p className="mt-3 text-sm text-gray-700">
            {JEBI.dates} · {JEBI.venue}, {JEBI.city}
          </p>
          <p className="mt-2 text-sm font-semibold text-ink">Vendor space: ${VENDOR_FEE_PER_DAY} per day.</p>
          <p className="mt-1 text-sm text-gray-700">Proceeds benefit the Maroon Tiger Homerun Club.</p>

          <h2 className="mt-8 font-display uppercase text-2xl font-bold text-ink">Vendor information</h2>
          <Line label="Business / Organization Name" />
          <Line label="Contact Person" />
          <Line label="Email Address" />
          <Line label="Phone Number" />
          <Line label="Mailing Address" />
          <div className="mt-2 border-b border-ink/30 h-8" />

          <h2 className="mt-8 font-display uppercase text-2xl font-bold text-ink">Vendor details</h2>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500">Type of products or services offered</p>
          <div className="mt-2 space-y-3">
            <div className="border-b border-ink/30 h-7" />
            <div className="border-b border-ink/30 h-7" />
            <div className="border-b border-ink/30 h-7" />
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500">Vendor category (select one)</p>
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm">
            {VENDOR_CATEGORIES.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <span className="inline-block h-4 w-4 border border-ink/50" aria-hidden="true" />
                {c.label}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500">
            Requested vending date(s) — ${VENDOR_FEE_PER_DAY} each
          </p>
          <ul className="mt-2 space-y-2 text-sm">
            {VENDOR_DAYS.map((d) => (
              <li key={d.id} className="flex items-center gap-2">
                <span className="inline-block h-4 w-4 border border-ink/50" aria-hidden="true" />
                {d.dateLabel}
              </li>
            ))}
          </ul>
          <div className="mt-4 grid sm:grid-cols-2 gap-6 text-sm">
            <p>
              Number of days selected: <span className="inline-block w-16 border-b border-ink/40" />
            </p>
            <p>
              Total registration fee (${VENDOR_FEE_PER_DAY} × days): $
              <span className="inline-block w-16 border-b border-ink/40" />
            </p>
          </div>

          <h2 className="mt-8 font-display uppercase text-2xl font-bold text-ink">Vendor requirements & acknowledgement</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-800">
            {VENDOR_REQUIREMENTS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 text-sm font-semibold">
            <span className="mt-0.5 inline-block h-4 w-4 border border-ink/50 shrink-0" aria-hidden="true" />
            I have read and agree to the vendor requirements above.
          </p>
          <div className="mt-6 grid sm:grid-cols-2 gap-6">
            <Line label="Signature" />
            <Line label="Date" />
          </div>

          <h2 className="mt-8 font-display uppercase text-2xl font-bold text-ink">Questions / contact</h2>
          <ul className="mt-3 text-sm text-gray-800">
            {VENDOR_CONTACTS.map((c) => (
              <li key={c.label}>
                {c.label}: {c.email}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-gray-500">
            Submission of this form is a registration request. Payment instructions follow organizer confirmation.
          </p>
        </div>
      </div>
    </article>
  );
}
