import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  Mail,
  Check,
  Ticket,
  Award,
  Users,
  ExternalLink,
  ArrowRight,
  ShieldCheck,
  QrCode,
  Sparkles,
} from 'lucide-react';
import {
  FIRST_PITCH_EVENT,
  FIRST_PITCH_TIERS,
  formatCents,
  type FirstPitchTier,
} from './data';

interface CheckoutResult {
  ok: boolean;
  ref: string;
  tierId: string;
  tierName: string;
  qty: number;
  guestCount: number;
  totalCents: number;
  totalFormatted: string;
  payUrl: string;
  exactAmount: boolean;
  fallback: boolean;
  confirmationUrl: string;
}

export default function FirstPitchPage() {
  const [selectedTierId, setSelectedTierId] = useState<string>('individual');
  const [qty, setQty] = useState<number>(1);
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [sponsorName, setSponsorName] = useState('');
  const [guestNames, setGuestNames] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResult | null>(null);

  useEffect(() => {
    document.title = 'First Pitch Dinner Fundraiser — Maroon Tiger Homerun Club';
  }, []);

  const selectedTier: FirstPitchTier =
    FIRST_PITCH_TIERS.find((t) => t.id === selectedTierId) || FIRST_PITCH_TIERS[0];

  const totalCents = selectedTier.priceCents * qty;
  const totalFormatted = formatCents(totalCents);
  const guestCount = (selectedTier.guestsPerUnit ?? 1) * qty;

  function handleSelectTier(tier: FirstPitchTier) {
    setSelectedTierId(tier.id);
    if (qty > tier.maxQty) setQty(1);
    setError(null);
    setCheckoutResult(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!buyerName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!buyerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) {
      setError('Please enter a valid email address so we can send your confirmation and QR code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/first-pitch/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tierId: selectedTier.id,
          qty,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim(),
          buyerPhone: buyerPhone.trim() || undefined,
          sponsorName: sponsorName.trim() || undefined,
          guestNames: guestNames.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || 'Could not start checkout. Please try again.');
        setSubmitting(false);
        return;
      }

      const result = data as CheckoutResult;
      setCheckoutResult(result);

      if (result.exactAmount && result.payUrl) {
        window.location.href = result.payUrl;
        return;
      }
      setSubmitting(false);
    } catch {
      setError('Network error starting checkout. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-cream min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink text-white pt-32 pb-20 md:pt-40 md:pb-24">
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, #8b0000 0%, transparent 55%), radial-gradient(circle at 80% 70%, #d4af37 0%, transparent 45%)',
          }}
        />
        <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-maroon via-gold to-maroon" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-gold mb-4">
            <span className="block h-px w-8 bg-gold" />
            Maroon Tiger Homerun Club Inc
          </p>

          <h1 className="font-display uppercase text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[0.95] max-w-4xl">
            {FIRST_PITCH_EVENT.title}
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-white/85 max-w-2xl">
            {FIRST_PITCH_EVENT.subtitle}
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl">
            <div className="rounded-2xl bg-white/5 ring-1 ring-white/15 px-5 py-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider">
                <Calendar className="w-4 h-4" /> Date
              </div>
              <p className="mt-1.5 font-semibold text-white">{FIRST_PITCH_EVENT.dateLabel}</p>
            </div>
            <div className="rounded-2xl bg-white/5 ring-1 ring-white/15 px-5 py-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider">
                <MapPin className="w-4 h-4" /> Venue
              </div>
              <p className="mt-1.5 font-semibold text-white">{FIRST_PITCH_EVENT.venueName}</p>
              <p className="text-xs text-white/70">{FIRST_PITCH_EVENT.venueAddress}</p>
            </div>
            <div className="rounded-2xl bg-white/5 ring-1 ring-white/15 px-5 py-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-gold text-xs font-bold uppercase tracking-wider">
                <Clock className="w-4 h-4" /> Schedule
              </div>
              <p className="mt-1.5 text-sm text-white/90 leading-snug">
                4:30 PM Check-In · 5:00 PM Dinner &amp; Program · 7:30 PM Closing
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a href="#tickets" className="btn-gold uppercase tracking-wider text-sm">
              <Ticket className="w-4 h-4" /> Get Tickets &amp; Sponsor
            </a>
            <a href="#about-event" className="btn-ghost-light uppercase tracking-wider text-sm">
              About the Event
            </a>
          </div>
        </div>
      </section>

      {/* Official Event Copy + Event Details */}
      <section id="about-event" className="py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-8">
            <div>
              <span className="eyebrow mb-3">Supporting Morehouse College Baseball</span>
              <h2 className="section-heading">About the First Pitch Dinner</h2>
              <p className="text-gray-700 text-base sm:text-lg leading-relaxed">
                Maroon Tiger Homerun Club Inc invites you to a premier event dedicated to the
                advancement of Morehouse College Baseball. Our mission is to fuel excellence
                through strategic fundraising, community engagement, and comprehensive player
                development. This gathering serves as a critical bridge between our athletic goals
                and the resources required to achieve them.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-6 sm:p-8 ring-1 ring-black/5 shadow-sm">
              <h3 className="font-display uppercase text-2xl font-bold text-maroon mb-3">
                The Student Athlete Experience
              </h3>
              <p className="text-gray-700 leading-relaxed">
                Data shows that collegiate athletics provides a foundation for lifelong leadership.
                At Morehouse, we are committed to ensuring our players have access to the highest
                standards of training and equipment. Your presence at this event directly impacts
                our ability to provide a professional environment for these young men. Currently,
                we are focused on expanding our capacity to support the 35 plus athletes who
                represent our institution each season.
              </p>
            </div>

            <div>
              <h3 className="font-display uppercase text-2xl font-bold text-ink mb-4">
                How Your Contribution Works
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl p-5 ring-1 ring-black/5 shadow-sm">
                  <div className="w-10 h-10 rounded-full bg-maroon/10 text-maroon flex items-center justify-center mb-3">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-ink mb-1">Player Development</h4>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Funding for specialized coaching and performance analytics.
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-5 ring-1 ring-black/5 shadow-sm">
                  <div className="w-10 h-10 rounded-full bg-maroon/10 text-maroon flex items-center justify-center mb-3">
                    <Award className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-ink mb-1">Equipment and Facilities</h4>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Ensuring our student athletes compete with top tier resources.
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-5 ring-1 ring-black/5 shadow-sm">
                  <div className="w-10 h-10 rounded-full bg-maroon/10 text-maroon flex items-center justify-center mb-3">
                    <Users className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-ink mb-1">Community Engagement</h4>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    Supporting outreach programs that connect our team with local youth.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-gray-700 leading-relaxed">
              Your support ensures that every dollar contributes to a sustainable future for the
              program. By participating in this event, you join a dedicated group of supporters
              committed to the success of Morehouse Baseball. Together, we can provide the
              infrastructure necessary for our players to thrive both on the diamond and in their
              future professional lives.
            </p>
          </div>

          {/* Sidebar Event Details Card */}
          <aside className="lg:col-span-4 bg-white rounded-2xl ring-1 ring-black/5 shadow-sm overflow-hidden lg:sticky lg:top-24">
            <div className="bg-maroon text-white px-6 py-5 border-b-4 border-gold">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Event Details</p>
              <h3 className="font-display uppercase text-2xl font-bold mt-1">
                {FIRST_PITCH_EVENT.dateLabel}
              </h3>
            </div>
            <div className="p-6 space-y-5 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Evening Schedule
                </p>
                <ul className="space-y-2">
                  {FIRST_PITCH_EVENT.schedule.map((item) => (
                    <li key={item.time} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                      <span className="font-semibold text-maroon">{item.time}</span>
                      <span className="text-gray-700">{item.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Location
                </p>
                <p className="font-semibold text-ink">{FIRST_PITCH_EVENT.venueName}</p>
                <p className="text-gray-600">{FIRST_PITCH_EVENT.venueAddress}</p>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                  Event Contact
                </p>
                <a
                  href={`mailto:${FIRST_PITCH_EVENT.contactEmail}`}
                  className="inline-flex items-center gap-2 text-maroon font-semibold hover:underline"
                >
                  <Mail className="w-4 h-4" />
                  {FIRST_PITCH_EVENT.contactEmail}
                </a>
              </div>

              <div className="rounded-xl bg-cream p-4 text-xs text-gray-600 flex items-start gap-2.5">
                <QrCode className="w-4 h-4 text-maroon shrink-0 mt-0.5" />
                <span>
                  After completing payment through Square, you will receive an instant confirmation
                  card with a scannable QR code for your tickets or table at Forbes Arena check-in.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Ticket & Sponsorship Selection + Checkout */}
      <section id="tickets" className="py-16 md:py-20 bg-white border-t border-black/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <span className="eyebrow mb-3">Tickets &amp; Sponsorships</span>
            <h2 className="section-heading">Reserve Your Seats or Table</h2>
            <p className="text-gray-600">
              Select a ticket or sponsorship tier below, enter your details for Forbes Arena
              check-in, and complete payment securely through Square.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Step 1: Tier Grid */}
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                1. Choose Your Ticket or Sponsorship Option
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {FIRST_PITCH_TIERS.map((tier) => {
                  const active = tier.id === selectedTier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => handleSelectTier(tier)}
                      className={`text-left rounded-2xl p-5 transition-all border-2 relative ${
                        active
                          ? 'border-maroon bg-maroon/[0.03] shadow-md'
                          : 'border-gray-200 bg-white hover:border-maroon/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {tier.badge && (
                            <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gold/20 text-ink mb-1.5">
                              {tier.badge}
                            </span>
                          )}
                          <h3 className="font-semibold text-ink text-base leading-snug">
                            {tier.name}
                          </h3>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                            active
                              ? 'bg-maroon border-maroon text-white'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-3xl font-bold text-maroon">
                        {tier.priceLabel}
                      </p>
                      <p className="mt-2 text-xs text-gray-600 leading-relaxed">
                        {tier.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Quantity selector */}
              <div className="rounded-2xl bg-cream p-5 ring-1 ring-black/5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-ink">{selectedTier.name}</p>
                  <p className="text-xs text-gray-600">
                    {selectedTier.guestsPerUnit
                      ? `${guestCount} ${guestCount === 1 ? 'guest' : 'guests'} included`
                      : 'Sponsorship tier'}
                    {' · '}
                    {selectedTier.priceLabel} each
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <label htmlFor="fp-qty" className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Qty
                  </label>
                  <select
                    id="fp-qty"
                    value={qty}
                    onChange={(e) => {
                      setQty(Number(e.target.value));
                      setCheckoutResult(null);
                    }}
                    className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-ink focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  >
                    {Array.from({ length: selectedTier.maxQty }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2: Buyer Form & Square Checkout */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-cream p-6 sm:p-7 ring-1 ring-black/5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-4">
                  2. Attendee &amp; Check-In Details
                </p>

                {checkoutResult && checkoutResult.fallback ? (
                  <div className="space-y-4">
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-950">
                      <p className="font-semibold mb-1">Order Reserved — Complete Payment on Square</p>
                      <p className="text-xs leading-relaxed">
                        Your confirmation code is{' '}
                        <span className="font-mono font-bold text-maroon">{checkoutResult.ref}</span>.
                        Click below to pay <strong>{checkoutResult.totalFormatted}</strong> via
                        MTHC&apos;s Square page, then open your QR confirmation pass for check-in.
                      </p>
                    </div>

                    <div className="rounded-xl bg-white p-4 ring-1 ring-black/5 text-sm space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-gray-500">Selection</span>
                        <span className="font-semibold text-ink">
                          {checkoutResult.tierName} × {checkoutResult.qty}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Amount Due</span>
                        <span className="font-bold text-maroon">{checkoutResult.totalFormatted}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Confirmation Code</span>
                        <span className="font-mono font-bold text-ink">{checkoutResult.ref}</span>
                      </div>
                    </div>

                    <a
                      href={checkoutResult.payUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary w-full uppercase tracking-wider text-sm"
                    >
                      Pay {checkoutResult.totalFormatted} on Square <ExternalLink className="w-4 h-4" />
                    </a>

                    <Link
                      to={checkoutResult.confirmationUrl}
                      className="btn-secondary w-full uppercase tracking-wider text-sm"
                    >
                      <QrCode className="w-4 h-4" /> View Ticket &amp; QR Code
                    </Link>

                    <button
                      type="button"
                      onClick={() => setCheckoutResult(null)}
                      className="w-full text-xs text-gray-500 hover:text-maroon underline pt-1"
                    >
                      Start another order
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="fp-name" className="block text-xs font-semibold text-gray-700 mb-1">
                        Full Name <span className="text-maroon">*</span>
                      </label>
                      <input
                        id="fp-name"
                        type="text"
                        required
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Jordan Smith"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="fp-email" className="block text-xs font-semibold text-gray-700 mb-1">
                        Email Address <span className="text-maroon">*</span>
                      </label>
                      <input
                        id="fp-email"
                        type="email"
                        required
                        value={buyerEmail}
                        onChange={(e) => setBuyerEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                      />
                    </div>

                    <div>
                      <label htmlFor="fp-phone" className="block text-xs font-semibold text-gray-700 mb-1">
                        Phone Number <span className="text-gray-400 font-normal">(optional)</span>
                      </label>
                      <input
                        id="fp-phone"
                        type="tel"
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="(404) 555-0199"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                      />
                    </div>

                    {selectedTier.isSponsorship && (
                      <div>
                        <label htmlFor="fp-sponsor" className="block text-xs font-semibold text-gray-700 mb-1">
                          Company / Sponsor Recognition Name{' '}
                          <span className="text-gray-400 font-normal">(optional)</span>
                        </label>
                        <input
                          id="fp-sponsor"
                          type="text"
                          value={sponsorName}
                          onChange={(e) => setSponsorName(e.target.value)}
                          placeholder="Organization or family name for recognition"
                          className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                        />
                      </div>
                    )}

                    <div>
                      <label htmlFor="fp-guests" className="block text-xs font-semibold text-gray-700 mb-1">
                        Guest Names / Table Notes{' '}
                        <span className="text-gray-400 font-normal">(optional)</span>
                      </label>
                      <textarea
                        id="fp-guests"
                        rows={2}
                        value={guestNames}
                        onChange={(e) => setGuestNames(e.target.value)}
                        placeholder="List guest names or seating/dietary notes if known"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-ink focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                      />
                    </div>

                    {/* Order Summary */}
                    <div className="rounded-xl bg-white p-4 ring-1 ring-black/5 space-y-1.5 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">
                          {selectedTier.name} × {qty}
                        </span>
                        <span className="font-semibold text-ink">{totalFormatted}</span>
                      </div>
                      {selectedTier.guestsPerUnit && (
                        <div className="flex justify-between text-xs text-gray-500">
                          <span>Seats / Guests</span>
                          <span>{guestCount}</span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-gray-100 flex justify-between items-baseline">
                        <span className="font-bold text-ink">Total</span>
                        <span className="font-display text-2xl font-bold text-maroon">
                          {totalFormatted}
                        </span>
                      </div>
                    </div>

                    {error && (
                      <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-primary w-full uppercase tracking-wider text-sm disabled:opacity-60"
                    >
                      {submitting
                        ? 'Preparing Square Checkout…'
                        : `Continue to Square — ${totalFormatted}`}
                      {!submitting && <ArrowRight className="w-4 h-4" />}
                    </button>

                    <p className="text-[11px] text-gray-500 flex items-center justify-center gap-1.5 text-center">
                      <ShieldCheck className="w-3.5 h-3.5 text-maroon shrink-0" />
                      Secure checkout powered by Square · Instant QR code pass after payment
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
