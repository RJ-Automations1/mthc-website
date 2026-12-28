import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Printer,
  Download,
  RefreshCw,
  ExternalLink,
  Calendar,
  MapPin,
  ArrowLeft,
  AlertCircle,
} from 'lucide-react';
import { FIRST_PITCH_EVENT, type FirstPitchOrderView } from './data';

interface OrderResponse {
  order: FirstPitchOrderView;
  checkinUrl: string;
  qrDataUrl: string;
}

export default function FirstPitchConfirmation() {
  const { ref: paramRef } = useParams<{ ref: string }>();
  const [searchParams] = useSearchParams();
  const ref = (paramRef || searchParams.get('order') || '').trim();

  const [data, setData] = useState<OrderResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(
    async (silent = false) => {
      if (!ref) {
        setError('No confirmation code was provided.');
        setLoading(false);
        return null;
      }
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(`/api/first-pitch/orders/${encodeURIComponent(ref)}`);
        const json = await res.json();
        if (!res.ok) {
          setError(json?.message || 'Could not find that ticket.');
          setLoading(false);
          setRefreshing(false);
          return null;
        }
        setData(json as OrderResponse);
        setError(null);
        setLoading(false);
        setRefreshing(false);
        return json as OrderResponse;
      } catch {
        setError('Could not load confirmation. Please try refreshing.');
        setLoading(false);
        setRefreshing(false);
        return null;
      }
    },
    [ref],
  );

  useEffect(() => {
    document.title = ref
      ? `Ticket ${ref} — First Pitch Dinner Fundraiser`
      : 'Ticket Confirmation — First Pitch Dinner Fundraiser';
    let cancelled = false;
    let attempts = 0;

    async function init() {
      const first = await loadOrder(true);
      if (cancelled || !first) return;
      // Poll briefly if returning from Square exact-amount checkout while payment settles
      if (!first.order.paid && first.order.exactAmount) {
        const timer = setInterval(async () => {
          attempts += 1;
          if (cancelled || attempts > 4) {
            clearInterval(timer);
            return;
          }
          const next = await loadOrder(true);
          if (next?.order.paid) clearInterval(timer);
        }, 2500);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [loadOrder, ref]);

  function handleDownloadQr() {
    if (!data) return;
    const a = document.createElement('a');
    a.href = data.qrDataUrl;
    a.download = `first-pitch-ticket-${data.order.ref}.png`;
    a.click();
  }

  return (
    <div className="bg-cream min-h-screen pt-28 pb-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-6">
        <div className="mb-6 print:hidden">
          <Link
            to="/first-pitch"
            className="inline-flex items-center gap-2 text-sm font-semibold text-maroon hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Back to First Pitch Dinner
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center ring-1 ring-black/5 shadow-sm">
            <p className="text-gray-600">Loading your ticket confirmation…</p>
          </div>
        ) : error || !data ? (
          <div className="bg-white rounded-2xl p-8 ring-1 ring-black/5 shadow-sm text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-maroon mx-auto" />
            <h1 className="font-display uppercase text-2xl font-bold text-ink">
              Ticket Not Found
            </h1>
            <p className="text-gray-600 text-sm">{error}</p>
            <Link to="/first-pitch" className="btn-primary text-sm uppercase tracking-wider">
              Return to Event Page
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-3xl ring-1 ring-black/10 shadow-lg overflow-hidden">
            {/* Pass Header */}
            <div className="bg-maroon text-white px-6 sm:px-8 py-6 border-b-4 border-gold">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold">
                Maroon Tiger Homerun Club Inc · Event Pass
              </p>
              <h1 className="font-display uppercase text-2xl sm:text-3xl font-bold mt-1 leading-tight">
                {FIRST_PITCH_EVENT.title}
              </h1>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs sm:text-sm text-white/85">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-gold" /> {FIRST_PITCH_EVENT.dateLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-gold" /> {FIRST_PITCH_EVENT.venueName}
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* Status Banner */}
              {data.order.paid ? (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3.5 flex items-center gap-3 text-emerald-900">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="text-sm">
                    <p className="font-bold">Payment Confirmed</p>
                    <p className="text-xs text-emerald-800">
                      Present this QR code at Forbes Arena check-in starting at 4:30 PM.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-4 space-y-3 text-amber-950">
                  <div className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-bold">Payment Pending Verification</p>
                      <p className="text-xs text-amber-900 leading-relaxed mt-0.5">
                        If you just finished paying on Square, tap Refresh Status below. If you
                        haven&apos;t paid yet, complete payment using the Square link.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() => void loadOrder(false)}
                      disabled={refreshing}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-900 text-white px-4 py-2 text-xs font-semibold hover:bg-amber-800 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                      {refreshing ? 'Checking…' : 'Refresh Payment Status'}
                    </button>
                    <a
                      href={data.order.payUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-900/30 bg-white text-amber-950 px-4 py-2 text-xs font-semibold hover:bg-amber-100"
                    >
                      Pay on Square <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {/* Scannable QR Code */}
              <div className="rounded-2xl bg-cream p-6 text-center ring-1 ring-black/5">
                <img
                  src={data.qrDataUrl}
                  alt={`Check-in QR code for ${data.order.ref}`}
                  className="w-56 h-56 mx-auto rounded-xl bg-white p-2 shadow-sm"
                />
                <p className="mt-3 font-mono text-lg font-bold tracking-[0.2em] text-maroon">
                  {data.order.ref}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Scan at Forbes Arena Check-In · 4:30 PM
                </p>
              </div>

              {/* Ticket / Table Summary */}
              <div className="divide-y divide-gray-100 text-sm">
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-gray-500">Attendee / Buyer</span>
                  <span className="font-semibold text-ink text-right">{data.order.buyerName}</span>
                </div>
                {data.order.sponsorName && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-gray-500">Sponsor / Organization</span>
                    <span className="font-semibold text-ink text-right">
                      {data.order.sponsorName}
                    </span>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-gray-500">Ticket / Sponsorship Tier</span>
                  <span className="font-semibold text-ink text-right">
                    {data.order.tierName} × {data.order.qty}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-gray-500">Guests / Seats</span>
                  <span className="font-semibold text-ink text-right">{data.order.guestCount}</span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-gray-500">Total Amount</span>
                  <span className="font-bold text-maroon text-right">
                    {data.order.totalFormatted}
                  </span>
                </div>
                {data.order.guestNames && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <span className="text-gray-500">Guest Names / Notes</span>
                    <span className="text-ink text-right max-w-xs whitespace-pre-wrap">
                      {data.order.guestNames}
                    </span>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-gray-500">Venue</span>
                  <span className="text-ink text-right">
                    {FIRST_PITCH_EVENT.venueName}, {FIRST_PITCH_EVENT.venueAddress}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <span className="text-gray-500">Schedule</span>
                  <span className="text-ink text-right">
                    4:30 PM Check-In · 5:00 PM Dinner &amp; Program · 7:30 PM Closing
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-3 pt-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary flex-1 text-sm uppercase tracking-wider"
                >
                  <Printer className="w-4 h-4" /> Print Ticket Pass
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="btn-secondary flex-1 text-sm uppercase tracking-wider"
                >
                  <Download className="w-4 h-4" /> Save QR Image
                </button>
              </div>

              <p className="text-xs text-gray-500 text-center">
                Questions about your tickets or table? Email{' '}
                <a
                  href={`mailto:${FIRST_PITCH_EVENT.contactEmail}`}
                  className="text-maroon font-semibold hover:underline"
                >
                  {FIRST_PITCH_EVENT.contactEmail}
                </a>
                .
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
