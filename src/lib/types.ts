import type { CategoryId } from "./config";

export type WishStatus = "live" | "granted" | "hidden" | "removed";

export type PublicProfile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  payouts_enabled: boolean;
  created_at: string;
};

export type Profile = PublicProfile & {
  credits: number;
  stripe_account_id: string | null;
  is_admin: boolean;
  is_banned: boolean;
};

export type Wish = {
  id: string;
  user_id: string;
  title: string;
  story: string;
  category: CategoryId;
  amount_cents: number;
  raised_cents: number;
  supporter_count: number;
  currency: string;
  country: string;
  city: string | null;
  image_url: string | null;
  status: WishStatus;
  report_count: number;
  thank_you_note: string | null;
  thank_you_at: string | null;
  granted_at: string | null;
  created_at: string;
  owner?: Pick<PublicProfile, "display_name" | "avatar_url" | "payouts_enabled"> | null;
};

export type Supporter = {
  id: string;
  wish_id: string;
  amount_cents: number;
  message: string | null;
  paid_at: string | null;
  display_name: string | null;
  avatar_url: string | null;
};

export type AppNotification = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export type Viewer = {
  id: string;
  email: string | null;
  profile: Profile;
  unreadNotifications: number;
};
