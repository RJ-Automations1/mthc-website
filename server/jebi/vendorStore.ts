import pg from 'pg';
import type { VendorRegistration } from './vendorForm';

/**
 * Vendor registrations. Same Postgres as the shop (DATABASE_URL). The table is
 * created on first use so the JEBI site, which does not run MTHC schema setup,
 * can store a request even when the notification email fails.
 */

let pool: pg.Pool | null = null;
let ready: Promise<void> | null = null;

function getPool() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) {
    const needsSSL = !/localhost|127\.0\.0\.1/.test(url) && !/@dpg-[a-z0-9-]+(\/|$)/.test(url);
    pool = new pg.Pool({ connectionString: url, max: 5, ssl: needsSSL ? { rejectUnauthorized: false } : undefined });
  }
  return pool;
}

export const vendorStoreAvailable = () => Boolean(process.env.DATABASE_URL);

async function ensureTable() {
  const p = getPool();
  if (!p) throw new Error('NO_DB');
  if (!ready) {
    ready = p
      .query(
        `CREATE TABLE IF NOT EXISTS jebi_vendor_registrations (
           id SERIAL PRIMARY KEY,
           business_name VARCHAR(200) NOT NULL,
           contact_name VARCHAR(200) NOT NULL,
           email VARCHAR(200) NOT NULL,
           phone VARCHAR(40) NOT NULL,
           mailing_address TEXT NOT NULL,
           products TEXT NOT NULL,
           category VARCHAR(40) NOT NULL,
           days VARCHAR(40) NOT NULL,
           day_count INTEGER NOT NULL,
           fee_total INTEGER NOT NULL,
           agreed BOOLEAN NOT NULL,
           signature VARCHAR(200) NOT NULL,
           signed_on DATE NOT NULL,
           email_sent BOOLEAN NOT NULL DEFAULT false,
           email_error TEXT,
           created_at TIMESTAMPTZ NOT NULL DEFAULT now()
         )`,
      )
      .then(() => undefined)
      .catch((e) => {
        ready = null;
        throw e;
      });
  }
  return ready;
}

export async function saveVendor(v: VendorRegistration): Promise<number> {
  await ensureTable();
  const { rows } = await getPool()!.query(
    `INSERT INTO jebi_vendor_registrations
       (business_name, contact_name, email, phone, mailing_address, products, category, days, day_count, fee_total, agreed, signature, signed_on)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,$11,$12)
     RETURNING id`,
    [
      v.businessName,
      v.contactName,
      v.email,
      v.phone,
      v.mailingAddress,
      v.products,
      v.category,
      v.days.join(','),
      v.dayCount,
      v.total,
      v.signature,
      v.signedOn,
    ],
  );
  return rows[0].id as number;
}

export async function listVendors() {
  await ensureTable();
  const { rows } = await getPool()!.query(
    `SELECT id, business_name, contact_name, email, phone, mailing_address, products, category,
            days, day_count, fee_total, signature, signed_on, email_sent, email_error, created_at
     FROM jebi_vendor_registrations
     ORDER BY created_at DESC`,
  );
  return rows;
}

export async function markVendorEmail(id: number, sent: boolean, error: string | null) {
  await ensureTable();
  await getPool()!.query(`UPDATE jebi_vendor_registrations SET email_sent = $2, email_error = $3 WHERE id = $1`, [
    id,
    sent,
    error,
  ]);
}
