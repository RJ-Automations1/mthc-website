import { useEffect, useState, type FormEvent } from 'react';
import { Check, Lock, RefreshCw, RotateCcw } from 'lucide-react';
import { SUPPORT_TOPICS } from './JebiSupport';
import usePageTitle from './usePageTitle';

/**
 * Private inbox for the JEBI Support page (/support/inbox). Not linked anywhere.
 * Uses the JEBI_ADMIN_KEY set on the Render service (same key as /shop/inventory).
 */

interface Message {
  id: number;
  topic: string;
  name: string;
  email: string;
  phone: string | null;
  org: string | null;
  message: string;
  status: 'new' | 'done';
  created_at: string;
}

const KEY = 'jebi-admin-key'; // shared with /shop/inventory so one sign-in covers both
const topicLabel = (id: string) => SUPPORT_TOPICS.find((t) => t.id === id)?.label ?? id;
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function JebiSupportInbox() {
  usePageTitle('Support inbox');
  const [key, setKey] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) || '';
    } catch {
      return '';
    }
  });
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'new' | 'all'>('new');

  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex,nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  const load = async (k = key) => {
    setError('');
    const r = await fetch('/api/jebi/support/messages', { headers: { 'x-admin-key': k } }).catch(() => null);
    if (!r) return setError('Could not reach the server.');
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setMessages(null);
      return setError(d.message || 'Not allowed.');
    }
    setMessages(d.messages);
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

  const setStatus = async (id: number, status: Message['status']) => {
    const r = await fetch(`/api/jebi/support/messages/${id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': key },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    if (r?.ok) setMessages((ms) => ms?.map((m) => (m.id === id ? { ...m, status } : m)) ?? null);
  };

  if (!messages) {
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
          <h1 className="mt-3 font-display uppercase text-3xl font-bold text-ink">Support inbox</h1>
          <label htmlFor="admin-key" className="mt-4 block text-sm font-semibold text-gray-700">
            Admin key
          </label>
          <input id="admin-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} className="input mt-1" autoComplete="off" />
          {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
          <button type="submit" className="btn-primary mt-5 text-sm uppercase tracking-wider">
            Open inbox
          </button>
        </form>
      </section>
    );
  }

  const open = messages.filter((m) => m.status === 'new').length;
  const shown = filter === 'new' ? messages.filter((m) => m.status === 'new') : messages;

  return (
    <section className="container-page max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display uppercase text-4xl font-bold text-ink leading-none">Support inbox</h1>
          <p className="mt-2 text-sm text-gray-600">
            {open} new · {messages.length} total. Reply to people from your own email, then mark the message done.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(['new', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-full text-sm font-semibold ring-1 ${
                filter === f ? 'bg-jebi text-white ring-jebi' : 'bg-white text-ink/70 ring-black/10 hover:text-jebi'
              }`}
            >
              {f === 'new' ? 'New' : 'All'}
            </button>
          ))}
          <button type="button" onClick={() => load()} className="btn-secondary !py-2 text-sm">
            <RefreshCw className="w-4 h-4" aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-center text-gray-500">{filter === 'new' ? 'No new messages.' : 'No messages yet.'}</p>
      ) : (
        <ul className="mt-8 space-y-4">
          {shown.map((m) => (
            <li key={m.id} className={`card p-6 hover:translate-y-0 ${m.status === 'done' ? 'opacity-60' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-block rounded-full bg-jebi/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-jebi">
                    {topicLabel(m.topic)}
                  </span>
                  <p className="mt-2 font-semibold text-ink">
                    {m.name}
                    {m.org && <span className="font-normal text-gray-500"> · {m.org}</span>}
                  </p>
                  <p className="text-sm text-gray-600">
                    {m.email}
                    {m.phone && ` · ${m.phone}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-500">{when(m.created_at)}</p>
                  {m.status === 'new' ? (
                    <button type="button" onClick={() => setStatus(m.id, 'done')} className="mt-2 btn-primary !py-1.5 text-xs">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" /> Mark done
                    </button>
                  ) : (
                    <button type="button" onClick={() => setStatus(m.id, 'new')} className="mt-2 text-xs font-semibold text-jebi hover:underline inline-flex items-center gap-1">
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Mark new
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-gray-700">{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
