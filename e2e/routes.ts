export const PUBLIC_ROUTES = [
  { name: "landing", path: "/" },
  { name: "explore", path: "/explore" },
  { name: "explore-popped", path: "/explore?show=granted" },
  { name: "wish-404", path: "/wish/does-not-exist" },
  { name: "how-it-works", path: "/how-it-works" },
  { name: "credits", path: "/credits" },
  { name: "terms", path: "/terms" },
  { name: "privacy", path: "/privacy" },
  { name: "login", path: "/login" },
  { name: "signup", path: "/signup" },
];

export const PROTECTED_ROUTES = ["/dashboard", "/wishes/new", "/payouts", "/settings", "/admin", "/admin/gifts"];

export const ALL_ROUTES = [...PUBLIC_ROUTES.map((r) => r.path), ...PROTECTED_ROUTES];
