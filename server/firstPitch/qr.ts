import QRCode from 'qrcode';

export interface TicketQr {
  checkinUrl: string;
  qrDataUrl: string;
  qrSvg: string;
}

export function buildCheckinUrl(origin: string, ref: string): string {
  const base = origin.replace(/\/$/, '');
  return `${base}/first-pitch/checkin/${encodeURIComponent(ref)}`;
}

export async function generateTicketQr(origin: string, ref: string): Promise<TicketQr> {
  const checkinUrl = buildCheckinUrl(origin, ref);
  const [qrDataUrl, qrSvg] = await Promise.all([
    QRCode.toDataURL(checkinUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: { dark: '#111111', light: '#FFFFFF' },
    }),
    QRCode.toString(checkinUrl, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      color: { dark: '#111111', light: '#FFFFFF' },
    }),
  ]);
  return { checkinUrl, qrDataUrl, qrSvg };
}
