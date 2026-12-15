import { COUNTRY_NAMES } from "./countries";
export const SITE_NAME = "Wishpop";

export type CreditPack = {
  id: "mini" | "popular" | "super";
  name: string;
  credits: number;
  priceCents: number;
  tagline: string;
  featured?: boolean;
};

export const CREDIT_PACKS: CreditPack[] = [
  { id: "mini", name: "Mini", credits: 3, priceCents: 100, tagline: "Just trying it out" },
  { id: "popular", name: "Popular", credits: 10, priceCents: 300, tagline: "Most wishers pick this", featured: true },
  { id: "super", name: "Super", credits: 20, priceCents: 500, tagline: "Best value per wish" },
];

export const PLATFORM_FEE_RATE = 0.05;

// Estimated Stripe card cost (international card rate), passed to the granter so the wisher gets the full amount.
export const PROCESSING = { rate: 0.044, fixedCents: 30 };

export const MIN_WISH_CENTS = 500;
export const MAX_WISH_CENTS = 1_000_000;
export const MIN_GRANT_CENTS = 100;
// Stripe Checkout must stay open at least 30 minutes; reservations are held a little longer.
export const CHECKOUT_TTL_SECONDS = 31 * 60;
export const REPORTS_TO_HIDE = 3;

export type CategoryId = "education" | "health" | "food" | "home" | "family" | "dream" | "other";

export const CATEGORIES: { id: CategoryId; label: string; emoji: string; color: string }[] = [
  { id: "education", label: "Education", emoji: "📚", color: "var(--color-sky)" },
  { id: "health", label: "Health", emoji: "💊", color: "var(--color-mint)" },
  { id: "food", label: "Food", emoji: "🍲", color: "var(--color-tangerine)" },
  { id: "home", label: "Home", emoji: "🏠", color: "var(--color-sunny)" },
  { id: "family", label: "Family", emoji: "👨‍👩‍👧", color: "var(--color-bubblegum)" },
  { id: "dream", label: "Dream", emoji: "🌈", color: "var(--color-grape)" },
  { id: "other", label: "Other", emoji: "✨", color: "var(--color-cloud)" },
];

export function categoryOf(id: string) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

// Countries where wishers can receive Stripe payouts at launch (Spec 001).
// Add a code here once Stripe confirms payouts there for the Wishpop account.
export const PAYOUT_COUNTRIES = [
  "US", "CA", "GB", "CH",
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE",
  "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
] as const;

export function canReceivePayouts(country: string | null | undefined) {
  return !!country && (PAYOUT_COUNTRIES as readonly string[]).includes(country.toUpperCase());
}

export function countryName(code: string | null | undefined) {
  if (!code) return "";
  return COUNTRY_NAMES[code.toUpperCase()] ?? code.toUpperCase();
}

// Plain code-point sort on accent-stripped names, so every engine produces the same order.
const sortKey = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const COUNTRY_OPTIONS = Object.entries(COUNTRY_NAMES)
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => (sortKey(a.name) < sortKey(b.name) ? -1 : 1));

export function countryFlag(code: string | null | undefined) {
  if (!code || code.length !== 2) return "🌍";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
