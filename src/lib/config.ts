import { COUNTRY_NAMES } from "./countries";
export const SITE_NAME = "Wishpop";

export type CreditPack = {
  id: "starter" | "popular" | "mega";
  name: string;
  credits: number;
  priceCents: number;
  tagline: string;
  featured?: boolean;
};

export const CREDIT_PACKS: CreditPack[] = [
  // No $1 pack: Paddle's fixed 50 cent fee would take half of it.
  { id: "starter", name: "Starter", credits: 10, priceCents: 300, tagline: "A great place to start" },
  { id: "popular", name: "Popular", credits: 20, priceCents: 500, tagline: "Most wishers pick this", featured: true },
  { id: "mega", name: "Mega", credits: 50, priceCents: 1000, tagline: "Best value per wish" },
];

export const MIN_WISH_CENTS = 500;
export const MAX_WISH_CENTS = 1_000_000;
export const MIN_GRANT_CENTS = 100;
// A pledge holds its share of a wish this long before it lapses (Spec 001 amendment).
export const PLEDGE_HOURS = 48;
// Lapsed pledges keep their payout details this long, matching gift_payout_methods in migration 0003.
export const LAPSED_DETAILS_DAYS = 7;
export const MAX_PAYOUT_METHODS = 5;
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

export const PAYOUT_REGIONS = [
  { id: "americas", label: "Americas" },
  { id: "europe", label: "Europe and UK" },
  { id: "africa_me", label: "Africa and Middle East" },
  { id: "asia", label: "Asia" },
] as const;

export type PayoutRegion = (typeof PAYOUT_REGIONS)[number]["id"];

type PayoutKindInfo = {
  id: string;
  label: string;
  emoji: string;
  // Placeholder for the details box.
  hint: string;
  // Local methods only. Worldwide ones leave both out.
  region?: PayoutRegion;
  countries?: readonly string[];
};

// Every id must also exist in the payout_kind enum (migrations 0002 and 0006).
export const PAYOUT_KINDS = [
  { id: "paypal", label: "PayPal", emoji: "🅿️", hint: "Your PayPal email or paypal.me link" },
  { id: "wise", label: "Wise", emoji: "🌐", hint: "Your Wise email, @Wisetag or account details" },
  { id: "payoneer", label: "Payoneer", emoji: "💼", hint: "The email on your Payoneer account" },
  { id: "bank", label: "Bank transfer", emoji: "🏦", hint: "Account name, bank, IBAN or account number, SWIFT" },
  { id: "western_union", label: "Western Union", emoji: "🏪", hint: "Your full name as on your ID, city and country for cash pickup" },
  { id: "mobile_money", label: "Mobile money", emoji: "💸", hint: "Provider, mobile number and account name" },

  { id: "venmo", label: "Venmo", emoji: "💙", hint: "Your Venmo @username", region: "americas", countries: ["US"] },
  { id: "cashapp", label: "Cash App", emoji: "💵", hint: "Your $Cashtag", region: "americas", countries: ["US", "GB"] },
  { id: "zelle", label: "Zelle", emoji: "⚡", hint: "The email or US phone number on your Zelle", region: "americas", countries: ["US"] },
  { id: "interac", label: "Interac e-Transfer", emoji: "🍁", hint: "The email or phone number you take e-Transfers on", region: "americas", countries: ["CA"] },
  { id: "pix", label: "PIX", emoji: "💠", hint: "Your PIX key: CPF, email, phone or random key", region: "americas", countries: ["BR"] },
  { id: "spei", label: "SPEI", emoji: "🌮", hint: "Your 18-digit CLABE and account name", region: "americas", countries: ["MX"] },
  { id: "mercado_pago", label: "Mercado Pago", emoji: "🤝", hint: "Your Mercado Pago alias, CVU or email", region: "americas", countries: ["AR", "BR", "CL", "CO", "MX", "PE", "UY"] },
  { id: "nequi", label: "Nequi", emoji: "💜", hint: "Your Nequi phone number and name", region: "americas", countries: ["CO"] },
  { id: "yape", label: "Yape", emoji: "🦙", hint: "Your Yape phone number and name", region: "americas", countries: ["PE", "BO"] },

  {
    id: "revolut", label: "Revolut", emoji: "🔄", hint: "Your Revolut @revtag or revolut.me link", region: "europe",
    countries: ["GB", "IE", "FR", "DE", "ES", "IT", "PT", "NL", "BE", "LU", "AT", "CH", "PL", "CZ", "SK", "HU", "RO", "BG", "HR", "SI", "GR", "CY", "MT", "LT", "LV", "EE", "FI", "SE", "DK", "NO", "IS", "LI"],
  },
  { id: "bizum", label: "Bizum", emoji: "🇪🇸", hint: "The Spanish mobile number on your Bizum", region: "europe", countries: ["ES"] },
  { id: "mbway", label: "MB WAY", emoji: "🇵🇹", hint: "The Portuguese mobile number on your MB WAY", region: "europe", countries: ["PT"] },
  { id: "blik", label: "BLIK", emoji: "🇵🇱", hint: "The Polish phone number you take BLIK transfers on", region: "europe", countries: ["PL"] },
  { id: "swish", label: "Swish", emoji: "🇸🇪", hint: "Your Swish number and name", region: "europe", countries: ["SE"] },
  { id: "vipps_mobilepay", label: "Vipps MobilePay", emoji: "❄️", hint: "The mobile number on your Vipps MobilePay", region: "europe", countries: ["NO", "DK", "FI"] },
  { id: "twint", label: "TWINT", emoji: "🇨🇭", hint: "The Swiss mobile number on your TWINT", region: "europe", countries: ["CH", "LI"] },

  { id: "mpesa", label: "M-Pesa", emoji: "💚", hint: "M-Pesa number, country and registered name", region: "africa_me", countries: ["KE", "TZ", "CD", "MZ", "LS", "ET", "GH", "EG"] },
  {
    id: "mtn_momo", label: "MTN MoMo", emoji: "💛", hint: "MoMo number, country and registered name", region: "africa_me",
    countries: ["GH", "UG", "CM", "CI", "RW", "ZM", "BJ", "CG", "GN", "LR", "SZ", "NG", "ZA", "SS"],
  },
  {
    id: "airtel_money", label: "Airtel Money", emoji: "❤️", hint: "Airtel Money number, country and registered name", region: "africa_me",
    countries: ["KE", "UG", "TZ", "ZM", "MW", "RW", "CD", "CG", "GA", "MG", "NE", "TD", "SC", "NG"],
  },
  {
    id: "orange_money", label: "Orange Money", emoji: "🧡", hint: "Orange Money number, country and registered name", region: "africa_me",
    countries: ["SN", "CI", "ML", "CM", "BF", "GN", "MG", "CD", "CF", "SL", "LR", "NE", "BW", "GW", "JO", "EG", "MA", "TN"],
  },

  { id: "jazzcash", label: "JazzCash", emoji: "📱", hint: "JazzCash mobile number and account name", region: "asia", countries: ["PK"] },
  { id: "easypaisa", label: "Easypaisa", emoji: "📲", hint: "Easypaisa mobile number and account name", region: "asia", countries: ["PK"] },
  { id: "upi", label: "UPI", emoji: "🇮🇳", hint: "Your UPI id, like name@bank", region: "asia", countries: ["IN"] },
  { id: "paytm", label: "Paytm", emoji: "🔷", hint: "Your Paytm number or UPI id", region: "asia", countries: ["IN"] },
  { id: "bkash", label: "bKash", emoji: "🩷", hint: "bKash number and account name", region: "asia", countries: ["BD"] },
  { id: "nagad", label: "Nagad", emoji: "🟠", hint: "Nagad number and account name", region: "asia", countries: ["BD"] },
  { id: "gcash", label: "GCash", emoji: "🔵", hint: "GCash mobile number and account name", region: "asia", countries: ["PH"] },
  { id: "maya", label: "Maya", emoji: "🟢", hint: "Maya mobile number and account name", region: "asia", countries: ["PH"] },
  { id: "paynow", label: "PayNow", emoji: "🇸🇬", hint: "Your PayNow mobile number or UEN and name", region: "asia", countries: ["SG"] },
  { id: "dana", label: "DANA", emoji: "🌊", hint: "DANA phone number and account name", region: "asia", countries: ["ID"] },
  { id: "ovo", label: "OVO", emoji: "🟣", hint: "OVO phone number and account name", region: "asia", countries: ["ID"] },
  { id: "gopay", label: "GoPay", emoji: "🛵", hint: "GoPay phone number and account name", region: "asia", countries: ["ID"] },
  { id: "promptpay", label: "PromptPay", emoji: "🇹🇭", hint: "Your PromptPay phone or ID number and name", region: "asia", countries: ["TH"] },
  { id: "alipay", label: "Alipay", emoji: "🔹", hint: "Alipay phone or email and your real name", region: "asia", countries: ["CN", "HK"] },

  { id: "other", label: "Other", emoji: "✨", hint: "How someone can send you money" },
] as const satisfies readonly PayoutKindInfo[];

export type PayoutKind = (typeof PAYOUT_KINDS)[number]["id"];
export type PayoutKindEntry = PayoutKindInfo & { id: PayoutKind };

const KINDS: readonly PayoutKindEntry[] = PAYOUT_KINDS;

export function payoutKindOf(id: string): PayoutKindEntry {
  return KINDS.find((k) => k.id === id) ?? KINDS[KINDS.length - 1];
}

// Popular in the wisher's country and worldwide ones first, everything else by region.
export function payoutKindsFor(country: string | null | undefined) {
  const code = country?.toUpperCase() ?? "";
  const local = KINDS.filter((k) => k.countries?.includes(code));
  const worldwide = KINDS.filter((k) => !k.region);
  const rest = PAYOUT_REGIONS.map((r) => ({
    ...r,
    kinds: KINDS.filter((k) => k.region === r.id && !local.includes(k)),
  })).filter((r) => r.kinds.length > 0);
  return { local, worldwide, rest };
}

export function payoutKindsByRegion() {
  return [
    { id: "worldwide", label: "Works almost anywhere", kinds: KINDS.filter((k) => !k.region) },
    ...PAYOUT_REGIONS.map((r) => ({ ...r, kinds: KINDS.filter((k) => k.region === r.id) })),
  ];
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

// Catches a country typed as the city, like "Pakistan" when the profile country is the UK.
// The wisher's own country is allowed, so city-states like Singapore still pass.
export function cityIsOtherCountry(city: string, countryCode: string | null | undefined) {
  const key = sortKey(city.trim());
  if (!key) return false;
  if (countryCode && key === sortKey(countryName(countryCode))) return false;
  return Object.values(COUNTRY_NAMES).some((name) => sortKey(name) === key);
}

export function countryFlag(code: string | null | undefined) {
  if (!code || code.length !== 2) return "🌍";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
