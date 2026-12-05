import pg from 'pg';

/**
 * JEBI support messages — everything sent from the JEBI Support page (and the
 * media credential form) is saved here and read on the private /support/inbox
 * page. Nothing is emailed. Same Postgres as the shop (DATABASE_URL); the table
 * is created on first use.
 */

export const SUPPORT_TOPICS = ['general', 'sponsorship', 'media', 'tickets', 'teams', 'shop'] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];
export type SupportStatus = 'new' | 'done';

let pool: pg.Pool | null = null;
let ready: Promise<void> | null = null;

function getPool() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) {
    const needsSSL = !/localhost|127\.0\.0\.1/.test(url) && !/@dpg-[a-z0-9-]+(\/|$)/.test(url);
    pool = new pg.Pool({ connectionString: url, max: 3, ssl: needsSSL ? { rejectUnauthorized: false } : undefined });
  }
  return pool;
}

async function ensureTable() {
  const p = getPool();
  if (!p) throw new Error('NO_DB');
  if (!ready) {
    ready = p
      .query(
        `CREATE TABLE IF NOT EXISTS jebi_support_messages (
           id SERIAL PRIMARY KEY,
           topic VARCHAR(20) NOT NULL,
           name VARCHAR(120) NOT NULL,
           email VARCHAR(200) NOT NULL,
           phone VARCHAR(40),
           org VARCHAR(160),
           message TEXT NOT NULL,
           status VARCHAR(8) NOT NULL DEFAULT 'new',
           created_at TIMESTAMPTZ NOT NULL DEFAULT now()
         );
         CREATE INDEX IF NOT EXISTS jebi_support_messages_created ON jebi_support_messages (created_at DESC);`,
      )
      .then(() => undefined)
      .catch((e) => {
        ready = null;
        throw e;
      });
  }
  return ready;
}

export const supportAvailable = () => Boolean(process.env.DATABASE_URL);

export async function saveMessage(m: {
  topic: SupportTopic;
  name: string;
  email: string;
  phone: string | null;
  org: string | null;
  message: string;
}) {
  await ensureTable();
  const { rows } = await getPool()!.query(
    `INSERT INTO jebi_support_messages (topic, name, email, phone, org, message)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [m.topic, m.name, m.email, m.phone, m.org, m.message],
  );
  return rows[0].id as number;
}

export async function listMessages() {
  await ensureTable();
  const { rows } = await getPool()!.query(
    `SELECT id, topic, name, email, phone, org, message, status, created_at
       FROM jebi_support_messages ORDER BY created_at DESC LIMIT 500`,
  );
  return rows;
}

export async function setMessageStatus(id: number, status: SupportStatus) {
  await ensureTable();
  const { rowCount } = await getPool()!.query(`UPDATE jebi_support_messages SET status = $2 WHERE id = $1`, [id, status]);
  return (rowCount ?? 0) > 0;
}
