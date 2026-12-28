import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Lock,
  Search,
  UserCheck,
  RotateCcw,
  AlertCircle,
  Users,
  DollarSign,
} from 'lucide-react';
import { FIRST_PITCH_EVENT, formatCents, type FirstPitchOrderView } from './data';

const STAFF_KEY_STORAGE = 'mthc_first_pitch_admin_key';

interface AdminSummary {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  paidRevenueCents: number;
  totalGuests: number;
  checkedInOrders: number;
  checkedInGuests: number;
}

export default function FirstPitchCheckin() {
  const { ref } = useParams<{ ref: string }>();
  const [adminKey, setAdminKey] = useState<string>(
    () => sessionStorage.getItem(STAFF_KEY_STORAGE) || '',
  );
  const [keyInput, setKeyInput] = useState(adminKey);
  const [staffName, setStaffName] = useState('');

  // Single ticket mode
  const [order, setOrder] = useState<FirstPitchOrderView | null>(null);
  const [loading, setLoading] = useState(Boolean(ref));
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Roster mode (when no :ref param)
  const [roster, setRoster] = useState<FirstPitchOrderView[]>([]);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [search, setSearch] = useState('');

  const loadSingle = useCallback(async () => {
    if (!ref) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/first-pitch/orders/${encodeURIComponent(ref)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json?.message || 'Ticket not found.');
        setOrder(null);
      } else {
        setOrder(json.order as FirstPitchOrderView);
      }
    } catch {
      setError('Could not load ticket.');
    } finally {
      setLoading(false);
    }
  }, [ref]);

  const loadRoster = useCallback(async (key: string) => {
    if (!key) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/first-pitch/admin/orders', {
        headers: { 'x-admin-key': key },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.message || 'Could not load check-in roster.');
        setRoster([]);
        setSummary(null);
      } else {
        setRoster(json.orders as FirstPitchOrderView[]);
        setSummary(json.summary as AdminSummary);
      }
    } catch {
      setError('Could not load check-in roster.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = ref
      ? `Check-In ${ref} — First Pitch Dinner`
      : 'Forbes Arena Check-In — First Pitch Dinner';
    if (ref) {
      void loadSingle();
    } else if (adminKey) {
      void loadRoster(adminKey);
    }
  }, [ref, adminKey, loadSingle, loadRoster]);

  function saveKey(e: FormEvent) {
    e.preventDefault();
    const trimmed = keyInput.trim();
    sessionStorage.setItem(STAFF_KEY_STORAGE, trimmed);
    setAdminKey(trimmed);
    setNotice(null);
    if (!ref && trimmed) {
      void loadRoster(trimmed);
    }
  }

  async function toggleCheckin(targetRef: string, nextCheckedIn: boolean) {
    if (!adminKey) {
      setError('Enter the staff check-in key below first.');
      return;
    }
    setActionBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/first-pitch/orders/${encodeURIComponent(targetRef)}/checkin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({
          checkedIn: nextCheckedIn,
          staffName: staffName.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.message || 'Check-in update failed.');
      } else {
        const updated = json.order as FirstPitchOrderView;
        if (ref) {
          setOrder(updated);
        } else {
          setRoster((prev) => prev.map((o) => (o.ref === updated.ref ? updated : o)));
          void loadRoster(adminKey);
        }
        setNotice(nextCheckedIn ? `Checked in ${updated.buyerName}.` : 'Check-in undone.');
      }
    } catch {
      setError('Network error updating check-in.');
    } finally {
      setActionBusy(false);
    }
  }

  async function markPaid(targetRef: string) {
    if (!adminKey) return;
    setActionBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/first-pitch/orders/${encodeURIComponent(targetRef)}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({ status: 'paid' }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.message || 'Could not update payment status.');
      } else {
        const updated = json.order as FirstPitchOrderView;
        if (ref) setOrder(updated);
        else void loadRoster(adminKey);
        setNotice(`Marked ${updated.ref} as paid.`);
      }
    } catch {
      setError('Network error updating payment status.');
    } finally {
      setActionBusy(false);
    }
  }

  const filteredRoster = roster.filter((o) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.ref.toLowerCase().includes(q) ||
      o.buyerName.toLowerCase().includes(q) ||
      o.buyerEmail.toLowerCase().includes(q) ||
      (o.sponsorName || '').toLowerCase().includes(q) ||
      o.tierName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-cream min-h-screen pt-28 pb-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-maroon">
              Forbes Arena · 4:30 PM Door Check-In
            </p>
            <h1 className="font-display uppercase text-3xl sm:text-4xl font-bold text-ink">
              {FIRST_PITCH_EVENT.title}
            </h1>
          </div>
          {ref && (
            <Link to="/first-pitch/checkin" className="btn-secondary text-xs uppercase tracking-wider">
              All Guests Roster
            </Link>
          )}
        </div>

        {/* Staff Key Bar */}
        <form
          onSubmit={saveKey}
          className="bg-white rounded-2xl p-4 sm:p-5 ring-1 ring-black/5 shadow-sm flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="staff-key" className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              <Lock className="w-3.5 h-3.5 inline mr-1" />
              Staff Check-In Key
            </label>
            <input
              id="staff-key"
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Enter admin key to unlock check-in actions"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-maroon focus:outline-none"
            />
          </div>
          <div className="w-44">
            <label htmlFor="staff-name" className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
              Your Name (optional)
            </label>
            <input
              id="staff-name"
              type="text"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Door Staff"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-maroon focus:outline-none"
            />
          </div>
          <button type="submit" className="btn-primary text-xs uppercase tracking-wider py-2.5">
            {adminKey ? 'Update Key' : 'Unlock Staff Mode'}
          </button>
        </form>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {notice}
          </div>
        )}

        {/* Single Scanned Ticket View */}
        {ref ? (
          loading ? (
            <div className="bg-white rounded-2xl p-8 text-center text-gray-600">
              Loading ticket {ref}…
            </div>
          ) : order ? (
            <div className="bg-white rounded-3xl ring-1 ring-black/10 shadow-md overflow-hidden">
              <div
                className={`px-6 py-5 text-white flex flex-wrap items-center justify-between gap-3 ${
                  order.checkedIn
                    ? 'bg-emerald-700'
                    : order.paid
                    ? 'bg-maroon'
                    : 'bg-amber-700'
                }`}
              >
                <div>
                  <p className="font-mono text-xs tracking-[0.2em] uppercase opacity-90">
                    {order.ref}
                  </p>
                  <h2 className="font-display uppercase text-3xl font-bold mt-0.5">
                    {order.buyerName}
                  </h2>
                  {order.sponsorName && (
                    <p className="text-sm text-white/90">{order.sponsorName}</p>
                  )}
                </div>
                <div className="text-right space-y-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider">
                    {order.paid ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Paid ({order.totalFormatted})
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" /> {order.status} ({order.totalFormatted})
                      </>
                    )}
                  </span>
                  {order.checkedIn && (
                    <p className="text-xs text-white/90">
                      Checked in{' '}
                      {order.checkedInAt
                        ? new Date(order.checkedInAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })
                        : ''}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div className="rounded-xl bg-cream p-4">
                    <p className="text-xs uppercase tracking-wider text-gray-500 font-bold">Tier</p>
                    <p className="font-semibold text-ink mt-1">
                      {order.tierName} × {order.qty}
                    </p>
                  </div>
                  <div className="rounded-xl bg-cream p-4">
                    <p className="text-xs uppercase tracking-wider text-gray-500 font-bold">
                      Guests / Seats
                    </p>
                    <p className="font-display text-3xl font-bold text-maroon mt-0.5">
                      {order.guestCount}
                    </p>
                  </div>
                  <div className="rounded-xl bg-cream p-4 col-span-2 sm:col-span-1">
                    <p className="text-xs uppercase tracking-wider text-gray-500 font-bold">
                      Contact
                    </p>
                    <p className="text-sm text-ink mt-1 break-all">{order.buyerEmail}</p>
                    {order.buyerPhone && (
                      <p className="text-xs text-gray-600">{order.buyerPhone}</p>
                    )}
                  </div>
                </div>

                {order.guestNames && (
                  <div className="rounded-xl bg-cream p-4 text-sm">
                    <p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-1">
                      Guest Names / Table Notes
                    </p>
                    <p className="text-ink whitespace-pre-wrap">{order.guestNames}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  {!order.checkedIn ? (
                    <button
                      type="button"
                      disabled={actionBusy || !adminKey}
                      onClick={() => void toggleCheckin(order.ref, true)}
                      className="btn-primary flex-1 uppercase tracking-wider text-sm disabled:opacity-50"
                    >
                      <UserCheck className="w-4 h-4" /> Mark Checked In
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusy || !adminKey}
                      onClick={() => void toggleCheckin(order.ref, false)}
                      className="btn-secondary flex-1 uppercase tracking-wider text-sm disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" /> Undo Check-In
                    </button>
                  )}

                  {!order.paid && (
                    <button
                      type="button"
                      disabled={actionBusy || !adminKey}
                      onClick={() => void markPaid(order.ref)}
                      className="btn-gold uppercase tracking-wider text-sm disabled:opacity-50"
                    >
                      Mark Paid
                    </button>
                  )}
                </div>
                {!adminKey && (
                  <p className="text-xs text-gray-500 text-center">
                    Enter the Staff Check-In Key above to mark this guest checked in.
                  </p>
                )}
              </div>
            </div>
          ) : null
        ) : (
          /* Roster View */
          <div className="space-y-5">
            {summary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-4 ring-1 ring-black/5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Checked In
                  </p>
                  <p className="font-display text-3xl font-bold text-emerald-700 mt-1">
                    {summary.checkedInGuests}{' '}
                    <span className="text-base font-normal text-gray-400">
                      / {summary.totalGuests}
                    </span>
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-4 ring-1 ring-black/5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Orders
                  </p>
                  <p className="font-display text-3xl font-bold text-ink mt-1">
                    {summary.paidOrders}{' '}
                    <span className="text-base font-normal text-gray-400">paid</span>
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-4 ring-1 ring-black/5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Pending
                  </p>
                  <p className="font-display text-3xl font-bold text-amber-700 mt-1">
                    {summary.pendingOrders}
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-4 ring-1 ring-black/5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" /> Paid Total
                  </p>
                  <p className="font-display text-3xl font-bold text-maroon mt-1">
                    {formatCents(summary.paidRevenueCents)}
                  </p>
                </div>
              </div>
            )}

            {adminKey && (
              <div className="bg-white rounded-2xl ring-1 ring-black/5 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-100 flex items-center gap-2">
                  <Search className="w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by guest name, sponsor, email, or code (FP-…)…"
                    className="w-full text-sm focus:outline-none"
                  />
                </div>
                <div className="divide-y divide-gray-100">
                  {filteredRoster.length === 0 ? (
                    <p className="p-6 text-sm text-gray-500 text-center">No matching tickets yet.</p>
                  ) : (
                    filteredRoster.map((o) => (
                      <div
                        key={o.ref}
                        className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-cream/50"
                      >
                        <div>
                          <Link
                            to={`/first-pitch/checkin/${o.ref}`}
                            className="font-semibold text-ink hover:text-maroon"
                          >
                            {o.buyerName}
                          </Link>
                          {o.sponsorName && (
                            <span className="ml-2 text-xs text-gray-500">({o.sponsorName})</span>
                          )}
                          <p className="text-xs text-gray-500 mt-0.5">
                            <span className="font-mono font-semibold text-maroon">{o.ref}</span> ·{' '}
                            {o.tierName} × {o.qty} ({o.guestCount} guests) · {o.totalFormatted} ·{' '}
                            <span className={o.paid ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                              {o.status}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void toggleCheckin(o.ref, !o.checkedIn)}
                          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                            o.checkedIn
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-maroon text-white hover:bg-maroon-800'
                          }`}
                        >
                          {o.checkedIn ? 'Checked In ✓' : 'Check In'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
