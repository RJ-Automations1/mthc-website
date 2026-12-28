import crypto from 'crypto';
import pg from 'pg';

export type FirstPitchOrderStatus = 'pending' | 'paid' | 'cancelled';

export interface FirstPitchOrder {
  id: number;
  ref: string;
  tier_id: string;
  tier_name: string;
  qty: number;
  guest_count: number;
  unit_price_cents: number;
  total_cents: number;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  sponsor_name: string | null;
  guest_names: string | null;
  status: FirstPitchOrderStatus;
  square_order_id: string | null;
  pay_url: string | null;
  checked_in: boolean;
  checked_in_at: string | null;
  checked_in_by: string | null;
  email_sent_at: string | null;
  created_at: string;
}

export interface CreateFirstPitchOrderInput {
  tierId: string;
  tierName: string;
  qty: number;
  guestCount: number;
  unitPriceCents: number;
  totalCents: number;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  sponsorName: string | null;
  guestNames: string | null;
}

let pool: pg.Pool | null = null;
let ready: Promise<void> | null = null;

// In-memory fallback when DATABASE_URL is not configured (local dev / unit tests)
const memoryOrders = new Map<string, FirstPitchOrder>();
let memoryIdSeq = 1;
let warnedMemory = false;

function useMemory(): boolean {
  if (process.env.DATABASE_URL) return false;
  if (!warnedMemory) {
    warnedMemory = true;
    console.warn('⚠️  First Pitch store: DATABASE_URL not set — using in-memory store.');
  }
  return true;
}

function getPool(): pg.Pool | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) {
    const needsSSL = !/localhost|127\.0\.0\.1/.test(url) && !/@dpg-[a-z0-9-]+(\/|$)/.test(url);
    pool = new pg.Pool({
      connectionString: url,
      max: 5,
      ssl: needsSSL ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

async function ensureTable(): Promise<void> {
  const p = getPool();
  if (!p) return;
  if (!ready) {
    ready = p
      .query(
        `CREATE TABLE IF NOT EXISTS first_pitch_orders (
           id SERIAL PRIMARY KEY,
           ref VARCHAR(20) UNIQUE NOT NULL,
           tier_id VARCHAR(40) NOT NULL,
           tier_name VARCHAR(120) NOT NULL,
           qty INTEGER NOT NULL CHECK (qty > 0),
           guest_count INTEGER NOT NULL DEFAULT 1,
           unit_price_cents INTEGER NOT NULL,
           total_cents INTEGER NOT NULL,
           buyer_name VARCHAR(120) NOT NULL,
           buyer_email VARCHAR(200) NOT NULL,
           buyer_phone VARCHAR(40),
           sponsor_name VARCHAR(160),
           guest_names TEXT,
           status VARCHAR(16) NOT NULL DEFAULT 'pending',
           square_order_id VARCHAR(64),
           pay_url TEXT,
           checked_in BOOLEAN NOT NULL DEFAULT FALSE,
           checked_in_at TIMESTAMPTZ,
           checked_in_by VARCHAR(120),
           email_sent_at TIMESTAMPTZ,
           created_at TIMESTAMPTZ NOT NULL DEFAULT now()
         );
         CREATE INDEX IF NOT EXISTS first_pitch_orders_status ON first_pitch_orders (status);
         CREATE INDEX IF NOT EXISTS first_pitch_orders_email ON first_pitch_orders (buyer_email);`,
      )
      .then(() => undefined)
      .catch((e) => {
        ready = null;
        throw e;
      });
  }
  return ready;
}

export function generateOrderRef(): string {
  return 'FP-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}

export async function createFirstPitchOrder(input: CreateFirstPitchOrderInput): Promise<FirstPitchOrder> {
  const ref = generateOrderRef();
  if (useMemory()) {
    const order: FirstPitchOrder = {
      id: memoryIdSeq++,
      ref,
      tier_id: input.tierId,
      tier_name: input.tierName,
      qty: input.qty,
      guest_count: input.guestCount,
      unit_price_cents: input.unitPriceCents,
      total_cents: input.totalCents,
      buyer_name: input.buyerName,
      buyer_email: input.buyerEmail,
      buyer_phone: input.buyerPhone,
      sponsor_name: input.sponsorName,
      guest_names: input.guestNames,
      status: 'pending',
      square_order_id: null,
      pay_url: null,
      checked_in: false,
      checked_in_at: null,
      checked_in_by: null,
      email_sent_at: null,
      created_at: new Date().toISOString(),
    };
    memoryOrders.set(ref, order);
    return { ...order };
  }

  await ensureTable();
  const { rows } = await getPool()!.query<FirstPitchOrder>(
    `INSERT INTO first_pitch_orders
       (ref, tier_id, tier_name, qty, guest_count, unit_price_cents, total_cents,
        buyer_name, buyer_email, buyer_phone, sponsor_name, guest_names)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING *`,
    [
      ref,
      input.tierId,
      input.tierName,
      input.qty,
      input.guestCount,
      input.unitPriceCents,
      input.totalCents,
      input.buyerName,
      input.buyerEmail,
      input.buyerPhone,
      input.sponsorName,
      input.guestNames,
    ],
  );
  return rows[0];
}

export async function saveFirstPitchCheckout(
  ref: string,
  squareOrderId: string | null,
  payUrl: string,
): Promise<void> {
  if (useMemory()) {
    const o = memoryOrders.get(ref);
    if (o) {
      o.square_order_id = squareOrderId;
      o.pay_url = payUrl;
    }
    return;
  }
  await ensureTable();
  await getPool()!.query(
    `UPDATE first_pitch_orders SET square_order_id = $2, pay_url = $3 WHERE ref = $1`,
    [ref, squareOrderId, payUrl],
  );
}

export async function getFirstPitchOrder(ref: string): Promise<FirstPitchOrder | null> {
  const normalized = ref.trim().toUpperCase();
  if (useMemory()) {
    const o = memoryOrders.get(normalized);
    return o ? { ...o } : null;
  }
  await ensureTable();
  const { rows } = await getPool()!.query<FirstPitchOrder>(
    `SELECT * FROM first_pitch_orders WHERE UPPER(ref) = $1 LIMIT 1`,
    [normalized],
  );
  return rows[0] ?? null;
}

export async function setFirstPitchOrderStatus(
  ref: string,
  status: FirstPitchOrderStatus,
): Promise<FirstPitchOrder | null> {
  const normalized = ref.trim().toUpperCase();
  if (useMemory()) {
    const o = memoryOrders.get(normalized);
    if (!o) return null;
    o.status = status;
    return { ...o };
  }
  await ensureTable();
  const { rows } = await getPool()!.query<FirstPitchOrder>(
    `UPDATE first_pitch_orders SET status = $2 WHERE UPPER(ref) = $1 RETURNING *`,
    [normalized, status],
  );
  return rows[0] ?? null;
}

export async function setFirstPitchCheckin(
  ref: string,
  checkedIn: boolean,
  checkedInBy: string | null,
): Promise<FirstPitchOrder | null> {
  const normalized = ref.trim().toUpperCase();
  if (useMemory()) {
    const o = memoryOrders.get(normalized);
    if (!o) return null;
    o.checked_in = checkedIn;
    o.checked_in_at = checkedIn ? new Date().toISOString() : null;
    o.checked_in_by = checkedIn ? (checkedInBy || 'Event Staff') : null;
    return { ...o };
  }
  await ensureTable();
  const { rows } = await getPool()!.query<FirstPitchOrder>(
    `UPDATE first_pitch_orders
     SET checked_in = $2,
         checked_in_at = CASE WHEN $2 THEN now() ELSE NULL END,
         checked_in_by = CASE WHEN $2 THEN $3 ELSE NULL END
     WHERE UPPER(ref) = $1
     RETURNING *`,
    [normalized, checkedIn, checkedInBy || 'Event Staff'],
  );
  return rows[0] ?? null;
}

export async function markFirstPitchEmailSent(ref: string): Promise<void> {
  const normalized = ref.trim().toUpperCase();
  if (useMemory()) {
    const o = memoryOrders.get(normalized);
    if (o) o.email_sent_at = new Date().toISOString();
    return;
  }
  await ensureTable();
  await getPool()!.query(
    `UPDATE first_pitch_orders SET email_sent_at = now() WHERE UPPER(ref) = $1`,
    [normalized],
  );
}

export async function listFirstPitchOrders(): Promise<FirstPitchOrder[]> {
  if (useMemory()) {
    return Array.from(memoryOrders.values())
      .map((o) => ({ ...o }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  await ensureTable();
  const { rows } = await getPool()!.query<FirstPitchOrder>(
    `SELECT * FROM first_pitch_orders ORDER BY created_at DESC LIMIT 500`,
  );
  return rows;
}

/** Clears the in-memory store (used in unit tests). */
export function resetMemoryStore(): void {
  memoryOrders.clear();
  memoryIdSeq = 1;
}
