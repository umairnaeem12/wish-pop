import type { Supporter, Wish } from "./types";

// Sample wishes shown only while Supabase keys are missing, so the design can be reviewed.
const day = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * day).toISOString();

function wish(partial: Partial<Wish> & Pick<Wish, "id" | "title" | "story" | "category" | "amount_cents" | "raised_cents" | "country">): Wish {
  return {
    user_id: "demo",
    supporter_count: 0,
    currency: "usd",
    city: null,
    image_url: null,
    status: "live",
    report_count: 0,
    thank_you_note: null,
    thank_you_at: null,
    granted_at: null,
    created_at: ago(2),
    owner: { display_name: "Sample wisher", avatar_url: null },
    ...partial,
  };
}

export const DEMO_WISHES: Wish[] = [
  wish({ id: "demo-1", title: "A laptop so I can finish my nursing course", story: "I am in my final year of nursing school and my old laptop finally died. Every assignment is online now, and I have been borrowing a friend's computer at night. A simple laptop would let me finish my studies and graduate this summer.", category: "education", amount_cents: 45000, raised_cents: 31000, country: "US", city: "Austin", created_at: ago(1) }),
  wish({ id: "demo-2", title: "Winter coats for my three kids", story: "My kids have outgrown last year's coats and the cold is coming fast. I work two part-time jobs but rent went up this year. Warm coats would mean they can walk to school without shivering.", category: "family", amount_cents: 18000, raised_cents: 18000, status: "granted", country: "CA", city: "Winnipeg", granted_at: ago(1), thank_you_note: "Thank you so much! The kids picked their own colours and wore them out of the shop." }),
  wish({ id: "demo-3", title: "Physiotherapy sessions after my knee surgery", story: "I had knee surgery two months ago and my insurance only covered part of the physio. Six more sessions would help me walk properly again and get back to my job at the bakery.", category: "health", amount_cents: 60000, raised_cents: 12500, country: "GB", city: "Leeds" }),
  wish({ id: "demo-4", title: "A bicycle for my daughter's birthday", story: "My daughter turns eight next month. She has been saving her pocket money in a jar, but it is still a long way off. I would love to surprise her with her first real bike.", category: "dream", amount_cents: 15000, raised_cents: 4000, country: "DE", city: "Leipzig" }),
  wish({ id: "demo-5", title: "Groceries for our community kitchen this month", story: "We run a small volunteer kitchen that serves around 40 hot meals every Sunday. Donations dropped this autumn and we need help covering rice, vegetables and cooking oil for the month.", category: "food", amount_cents: 30000, raised_cents: 22000, country: "IE", city: "Cork" }),
  wish({ id: "demo-6", title: "Fix the leaking roof over my grandmother's bedroom", story: "My grandmother is 82 and lives alone. Her bedroom ceiling leaks every time it rains and she has started sleeping on the sofa. A local roofer quoted us for a small repair.", category: "home", amount_cents: 85000, raised_cents: 0, country: "PT", city: "Porto", created_at: ago(0.2) }),
  wish({ id: "demo-7", title: "Exam fees for my final certification", story: "I have studied for a year to become a certified electrician. The final exam fee is due in three weeks and I am short. Passing would let me work full time and support my family.", category: "education", amount_cents: 32000, raised_cents: 26000, country: "NL", city: "Utrecht" }),
  wish({ id: "demo-8", title: "Hearing aids for my father", story: "My father has been losing his hearing for years and now struggles to follow conversations at dinner. A basic pair of hearing aids would help him feel part of the family again.", category: "health", amount_cents: 120000, raised_cents: 48000, country: "ES", city: "Valencia" }),
];

const DEMO_1_SUPPORTERS: Supporter[] = [
  { id: "s1", wish_id: "demo-1", amount_cents: 20000, message: "Go finish that course!", received_at: ago(1), display_name: "Maya", avatar_url: null },
  { id: "s2", wish_id: "demo-1", amount_cents: 10000, message: null, received_at: ago(0.5), display_name: null, avatar_url: null },
  { id: "s3", wish_id: "demo-1", amount_cents: 1000, message: "Small, but with love", received_at: ago(0.1), display_name: "Tom", avatar_url: null },
];

const NAMES = ["Aisha", null, "Lukas", "Sofia", "Ben", null, "Priya"];

// Every other funded sample wish gets two givers whose gifts add up to what it raised.
export const DEMO_SUPPORTERS: Supporter[] = [
  ...DEMO_1_SUPPORTERS,
  ...DEMO_WISHES.filter((w) => w.id !== "demo-1" && w.raised_cents > 0).flatMap((w, i) => {
    const first = Math.round(w.raised_cents * 0.6);
    return [
      { id: `${w.id}-a`, wish_id: w.id, amount_cents: first, message: "Rooting for you!", received_at: ago(1.5), display_name: NAMES[i % NAMES.length], avatar_url: null },
      { id: `${w.id}-b`, wish_id: w.id, amount_cents: w.raised_cents - first, message: null, received_at: ago(0.4), display_name: NAMES[(i + 3) % NAMES.length], avatar_url: null },
    ];
  }),
];

for (const w of DEMO_WISHES) w.supporter_count = DEMO_SUPPORTERS.filter((s) => s.wish_id === w.id).length;

// Promised or sent amounts on sample wishes, shown as "on the way" next to the jar.
export const DEMO_HOLDS: Record<string, number> = { "demo-1": 5000, "demo-4": 2500 };
