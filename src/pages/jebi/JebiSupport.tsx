import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Phone, Send, CheckCircle2, HeartHandshake, Newspaper, MessageSquare } from 'lucide-react';
import { CONTACTS, JEBI } from './data';
import { EventMeta, JebiHero, MaybeLink } from './components';
import { PHOTOS } from '../../lib/photos';
import usePageTitle from './usePageTitle';

// Support page topics. Messages are saved on the site and read in the private
// /support/inbox — nothing is emailed. Link here with ?topic=<id> to preselect one.
export const SUPPORT_TOPICS = [
  { id: 'general', label: 'General' },
  { id: 'sponsorship', label: 'Sponsorship / Donations' },
  { id: 'media', label: 'Media / Credentials' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'teams', label: 'Teams / Operations' },
  { id: 'shop', label: 'Shop / Merchandise' },
];

const blank = { name: '', email: '', org: '', topic: 'general', message: '', consent: false, website: '' };

export default function JebiSupport() {
  usePageTitle('Support');
  const [params] = useSearchParams();
  const startTopic = SUPPORT_TOPICS.some((t) => t.id === params.get('topic')) ? params.get('topic')! : 'general';
  const [form, setForm] = useState({ ...blank, topic: startTopic });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    const r = await fetch('/api/jebi/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    }).catch(() => null);
    setSending(false);
    const d = r ? await r.json().catch(() => ({})) : {};
    if (!r || !r.ok) return setError(d.message || 'Could not send your message. Please try again.');
    setSent(true);
  };

  return (
    <>
      <JebiHero eyebrow="Contact" title="How can we help?" subtitle="Choose a topic and send us a message. The right team will get back to you by email." image={PHOTOS.jebiContactHero} />

      <section className="container-page grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          {sent ? (
            <div role="status" className="card p-8 hover:translate-y-0">
              <CheckCircle2 className="w-10 h-10 text-jebi" aria-hidden="true" />
              <h2 className="mt-4 font-display uppercase text-3xl font-bold text-ink">Message sent</h2>
              <p className="mt-2 text-gray-600">
                Thank you! We received your message and will reply to {form.email} as soon as we can.
              </p>
              <button type="button" className="mt-5 btn-secondary text-sm" onClick={() => { setForm({ ...blank, topic: form.topic }); setSent(false); }}>
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="card p-6 md:p-8 hover:translate-y-0 grid sm:grid-cols-2 gap-4">
              <fieldset className="sm:col-span-2">
                <legend className="text-sm font-semibold text-gray-700 mb-2">Topic *</legend>
                <div className="flex flex-wrap gap-2">
                  {SUPPORT_TOPICS.map((t) => (
                    <label
                      key={t.id}
                      className={`cursor-pointer px-4 py-2 rounded-full text-sm font-semibold ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-jebi ${
                        form.topic === t.id ? 'bg-jebi text-white ring-jebi' : 'bg-white text-ink/70 ring-black/10 hover:text-jebi'
                      }`}
                    >
                      <input
                        type="radio"
                        name="topic"
                        value={t.id}
                        checked={form.topic === t.id}
                        onChange={() => setForm({ ...form, topic: t.id })}
                        className="sr-only"
                      />
                      {t.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="text-sm font-semibold text-gray-700">
                Name *
                <input required className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
              </label>
              <label className="text-sm font-semibold text-gray-700">
                Email *
                <input required type="email" className="input mt-1" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
              </label>
              <label className="text-sm font-semibold text-gray-700 sm:col-span-2">
                Organization <span className="font-normal text-gray-400">(optional)</span>
                <input className="input mt-1" value={form.org} onChange={(e) => setForm({ ...form, org: e.target.value })} autoComplete="organization" />
              </label>
              <label className="text-sm font-semibold text-gray-700 sm:col-span-2">
                Message *
                <textarea required rows={5} className="input mt-1" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              </label>
              {/* Honeypot (hidden from people) */}
              <label className="hidden" aria-hidden="true">
                Website
                <input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </label>
              <label className="sm:col-span-2 flex gap-3 text-sm text-gray-600">
                <input
                  required
                  type="checkbox"
                  checked={form.consent}
                  onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-jebi"
                />
                <span>
                  I agree that the Maroon Tiger Homerun Club and its event partners may use my information to respond to
                  this inquiry. We never sell or share your information.
                </span>
              </label>
              <div className="sm:col-span-2">
                {error && (
                  <p role="alert" className="mb-3 text-sm font-semibold text-red-700">
                    {error}
                  </p>
                )}
                <button type="submit" disabled={sending} className="btn-primary uppercase tracking-wider text-sm disabled:opacity-60">
                  <Send className="w-4 h-4" aria-hidden="true" /> {sending ? 'Sending…' : 'Send Message'}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl bg-gradient-to-br from-jebi to-jebi-dark text-white p-6 shadow-lg">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Event contact</h2>
            <p className="mt-2 font-display uppercase text-3xl font-bold leading-none">{CONTACTS.event.name}</p>
            <p className="mt-1 text-sm text-white/75">
              {CONTACTS.event.title} · {CONTACTS.event.org}
            </p>
            <a href={`tel:${CONTACTS.event.phone.replace(/\D/g, '')}`} className="mt-4 flex items-center gap-2 text-sm hover:text-gold">
              <Phone className="w-4 h-4 text-gold" aria-hidden="true" /> {CONTACTS.event.phone}
            </a>
          </div>
          <div className="card p-6 hover:translate-y-0 flex gap-4">
            <HeartHandshake className="w-8 h-8 text-jebi shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500">Sponsorship contact</h2>
              <p className="mt-1 font-display uppercase text-2xl font-bold text-ink">{CONTACTS.sponsorship.name}</p>
              <a href={`tel:${CONTACTS.sponsorship.phone.replace(/\D/g, '')}`} className="mt-2 flex items-center gap-2 text-sm text-jebi hover:underline">
                <Phone className="w-4 h-4" aria-hidden="true" /> {CONTACTS.sponsorship.phone}
              </a>
            </div>
          </div>
          <div className="card p-6 hover:translate-y-0 flex gap-4">
            <Newspaper className="w-8 h-8 text-jebi shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gray-500">Media contact</h2>
              <p className="mt-1 font-display uppercase text-2xl font-bold text-ink">{CONTACTS.media.name}</p>
              <button
                type="button"
                onClick={() => setForm({ ...form, topic: 'media' })}
                className="mt-2 flex items-center gap-2 text-sm text-jebi hover:underline"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" /> Choose “Media / Credentials” above
              </button>
            </div>
          </div>
          <div className="rounded-3xl bg-jebi text-white p-6">
            <h2 className="font-display uppercase text-2xl font-bold">The Invitational</h2>
            <EventMeta className="mt-3 flex-col !gap-2" />
            <MaybeLink
              href={JEBI.mapUrl}
              className="btn-gold mt-5 text-sm"
              pendingClassName="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white/50"
              pendingLabel="Map coming soon"
            >
              Venue Map
            </MaybeLink>
          </div>
        </aside>
      </section>
    </>
  );
}
