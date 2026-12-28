export interface FirstPitchTier {
  id: string;
  name: string;
  shortName: string;
  priceCents: number;
  priceLabel: string;
  description: string;
  isSponsorship: boolean;
  guestsPerUnit: number | null;
  maxQty: number;
  badge?: string;
}

export interface FirstPitchOrderView {
  ref: string;
  tierId: string;
  tierName: string;
  qty: number;
  guestCount: number;
  unitPriceCents: number;
  totalCents: number;
  totalFormatted: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string | null;
  sponsorName: string | null;
  guestNames: string | null;
  status: 'pending' | 'paid' | 'cancelled';
  paid: boolean;
  exactAmount: boolean;
  payUrl: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  checkedInBy: string | null;
  createdAt: string;
}

export const FIRST_PITCH_EVENT = {
  title: 'Morehouse Baseball First Pitch Dinner Fundraiser',
  subtitle: 'Featuring a panel of former Morehouse Baseball players',
  dateLabel: 'Saturday, February 6, 2027',
  venueName: 'Forbes Arena',
  venueAddress: '830 Westview Drive SW, Atlanta, GA 30314',
  schedule: [
    { time: '4:30 PM', label: 'Check-In' },
    { time: '5:00 PM', label: 'Dinner & Program' },
    { time: '7:30 PM', label: 'Closing' },
  ],
  contactEmail: '2027morehousebb@gmail.com',
} as const;

export const FIRST_PITCH_TIERS: readonly FirstPitchTier[] = [
  {
    id: 'individual',
    name: 'Individual Tickets',
    shortName: 'Individual Ticket',
    priceCents: 14999,
    priceLabel: '$149.99',
    description: 'Single-seat admission to the First Pitch Dinner & Program at Forbes Arena.',
    isSponsorship: false,
    guestsPerUnit: 1,
    maxQty: 10,
  },
  {
    id: 'team-supporter',
    name: 'Team Supporter',
    shortName: 'Team Supporter',
    priceCents: 50000,
    priceLabel: '$500',
    description: 'Support Morehouse Baseball player development, equipment, and program operations.',
    isSponsorship: true,
    guestsPerUnit: null,
    maxQty: 5,
  },
  {
    id: 'baseball-sponsor',
    name: 'Baseball Sponsor',
    shortName: 'Baseball Sponsor',
    priceCents: 100000,
    priceLabel: '$1,000',
    description: 'Sponsor level supporting training resources and student-athlete excellence.',
    isSponsorship: true,
    guestsPerUnit: null,
    maxQty: 5,
  },
  {
    id: 'table-sponsor',
    name: 'Table Sponsor (8 guests)',
    shortName: 'Table Sponsor (8 guests)',
    priceCents: 150000,
    priceLabel: '$1,500',
    description: 'Reserved table for 8 guests with sponsor recognition at the First Pitch Dinner.',
    isSponsorship: true,
    guestsPerUnit: 8,
    maxQty: 5,
    badge: '8 Guests',
  },
  {
    id: 'maroon-sponsor',
    name: 'Maroon Sponsor',
    shortName: 'Maroon Sponsor',
    priceCents: 250000,
    priceLabel: '$2,500',
    description: 'Premier Maroon-level sponsorship advancing Morehouse College Baseball.',
    isSponsorship: true,
    guestsPerUnit: null,
    maxQty: 5,
    badge: 'Premier',
  },
  {
    id: 'presenting-sponsor',
    name: 'Presenting Sponsor',
    shortName: 'Presenting Sponsor',
    priceCents: 500000,
    priceLabel: '$5,000',
    description: 'Top-tier Presenting Sponsorship of the 2027 Morehouse Baseball First Pitch Dinner.',
    isSponsorship: true,
    guestsPerUnit: null,
    maxQty: 5,
    badge: 'Top Tier',
  },
];

export function formatCents(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars)
    ? `$${dollars.toLocaleString('en-US')}`
    : `$${dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
