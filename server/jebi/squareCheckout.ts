import crypto from 'crypto';
import { Client, Environment } from 'square';

/**
 * Square Checkout for JEBI shop orders.
 *
 * With SQUARE_ACCESS_TOKEN + SQUARE_LOCATION_ID set, a caller can create a
 * checkout page pre-filled with an exact amount and confirm payment afterwards.
 *
 * JEBI shop purchases use that API only when SQUARE_LOCATION_ID is the JEBI
 * account (see JEBI_SQUARE_LOCATION_ID). The MTHC service's token is a different
 * Square account, so it must not create JEBI checkouts. Otherwise the shop uses
 * JEBI's static Square link.
 */

/** Location on the JEBI Invitational Square account, merchant ML7Q3B3NJHHK3. */
export const JEBI_SQUARE_LOCATION_ID = 'L69DMP4QS5AXG';

const token = () => process.env.SQUARE_ACCESS_TOKEN || '';
const locationId = () => process.env.SQUARE_LOCATION_ID || '';

export const squareEnabled = () => Boolean(token() && locationId());

/** True when the configured Square token is the JEBI account, not MTHC's. */
export const jebiSquareCheckoutEnabled = () => squareEnabled() && locationId() === JEBI_SQUARE_LOCATION_ID;

let client: Client | null = null;
function square() {
  if (!client) {
    client = new Client({
      accessToken: token(),
      environment: process.env.SQUARE_ENVIRONMENT === 'sandbox' ? Environment.Sandbox : Environment.Production,
    });
  }
  return client;
}

/** Creates a one-off Square checkout page for an order. Returns its URL and Square order id. */
export async function createCheckout(order: {
  ref: string;
  title: string; // e.g. "JEBI Hoodies — Embroidered (left chest) × 2"
  totalDollars: number;
  email?: string;
  returnUrl: string;
  note?: string; // shows on the Square payment record; defaults to the JEBI shop note
}) {
  const { result } = await square().checkoutApi.createPaymentLink({
    idempotencyKey: crypto.randomUUID(),
    quickPay: {
      name: order.title.slice(0, 255),
      priceMoney: { amount: BigInt(Math.round(order.totalDollars * 100)), currency: 'USD' },
      locationId: locationId(),
    },
    checkoutOptions: { redirectUrl: order.returnUrl, askForShippingAddress: false },
    prePopulatedData: order.email ? { buyerEmail: order.email } : undefined,
    paymentNote: (order.note || `JEBI shop order ${order.ref}`).slice(0, 500),
  });
  const link = result.paymentLink;
  if (!link?.url) throw new Error('Square did not return a checkout URL');
  return { url: link.url, squareOrderId: link.orderId ?? null };
}

/** True once Square shows the order fully paid. */
export async function isPaid(squareOrderId: string, totalDollars: number) {
  const { result } = await square().ordersApi.retrieveOrder(squareOrderId);
  const o = result.order;
  if (!o) return false;
  if (o.state === 'COMPLETED') return true;
  const paid = (o.tenders ?? []).reduce((sum, t) => sum + Number(t.amountMoney?.amount ?? 0n), 0);
  return paid >= Math.round(totalDollars * 100);
}
