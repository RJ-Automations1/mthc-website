import { useEffect, useState, type FormEvent } from 'react';
import { Download, Lock, RefreshCw } from 'lucide-react';
import usePageTitle from './usePageTitle';
import { categoryLabel, dayLabel } from '../../../server/jebi/vendorForm';

/**
 * Private list of vendor registrations (/vendors/inbox). Not linked from the site.
 * Same JEBI_ADMIN_KEY and session key as /shop/inventory and /support/inbox.
 */

interface Registration {
  id: number;
  business_name: string;
  contact_name: string;
  email: string;
  phone: string;
  mailing_address: string;
  products: string;
  category: string;
  days: string;
  day_count: number;
  fee_total: number;
  signature: string;
  signed_on: string;
  email_sent: boolean;
  email_error: string | null;
  created_at: string;
}

const KEY = 'jebi-admin-key';
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const dates = (days: string) =>
  days
    .split(',')
    .filter(Boolean)
    .map(dayLabel)
    .join('; ');

export default function JebiVendorInbox() {
  usePageTitle('Vendor registrations');
  const [key, setKey] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) || '';
    } catch {
      return '';
    }
  });
  const [rows, setRows] = useState<Registration[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex,nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  const load = async (k = key) => {
    setError('');
    const r = await fetch('/api/jebi/vendors/registrations', { headers: { 'x-admin-key': k } }).catch(() => null);
    if (!r) return setError('Could not reach the server.');
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setRows(null);
      return setError(d.message || 'Not allowed.');
    }
    setRows(d.registrations);
    try {
      sessionStorage.setItem(KEY, k);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (key) load(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportCsv = () => {
    if (!rows) return;
    const header = ['id', 'created', 'business', 'contact', 'email', 'phone', 'address', 'products', 'category', 'dates', 'days', 'fee', 'signature', 'signed_on', 'email_sent', 'email_error'];
    const cell = (value: string | number | boolean | null) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      header.join(','),
      ...rows.map((row) =>
        [
          row.id,
          row.created_at,
          row.business_name,
          row.contact_name,
          row.email,
          row.phone,
          row.mailing_address,
          row.products,
          categoryLabel(row.category),
          dates(row.days),
          row.day_count,
          row.fee_total,
          row.signature,
          String(row.signed_on).slice(0, 10),
          row.email_sent ? 'yes' : 'no',
          row.email_error,
        ]
          .map(cell)
          .join(','),
      ),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    a.download = `jebi-vendors-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (!rows) {
    return (
      <section className="container-page max-w-md">
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            load();
          }}
          className="card p-8 hover:translate-y-0"
        >
          <Lock className="w-8 h-8 text-jebi" aria-hidden="true" />
          <h1 className="mt-3 font-display uppercase text-3xl font-bold text-ink">Vendor registrations</h1>
          <p className="mt-2 text-sm text-gray-600">Same admin key as the shop inventory and support inbox.</p>
          <label htmlFor="admin-key" className="mt-4 block text-sm font-semibold text-gray-700">
            Admin key
          </label>
          <input id="admin-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} className="input mt-1" autoComplete="off" />
          {error && (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary mt-5 text-sm uppercase tracking-wider">
            Open registrations
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="container-page max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display uppercase text-4xl font-bold text-ink leading-none">Vendor registrations</h1>
          <p className="mt-2 text-sm text-gray-600">{rows.length} saved. Emails go to Info@mthc1867.org.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={exportCsv} className="btn-secondary text-sm uppercase tracking-wider">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button type="button" onClick={() => load()} className="btn-secondary text-sm uppercase tracking-wider">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="mt-8 text-gray-600">No vendor registrations yet.</p>
      ) : (
        <ul className="mt-8 space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="card p-5 hover:translate-y-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display uppercase text-2xl font-bold text-ink">
                  #{row.id} {row.business_name}
                </h2>
                <p className="text-sm text-gray-500">{when(row.created_at)}</p>
              </div>
              <p className="mt-1 text-sm text-gray-700">
                {row.contact_name} · {row.email} · {row.phone}
              </p>
              <p className="mt-2 text-sm text-gray-700">
                {categoryLabel(row.category)} · {dates(row.days)} · ${row.fee_total}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{row.products}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{row.mailing_address}</p>
              <p className="mt-2 text-xs text-gray-500">
                Signed {row.signature} on {String(row.signed_on).slice(0, 10)} · Email {row.email_sent ? 'sent' : 'not sent'}
                {row.email_error ? ` — ${row.email_error}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
