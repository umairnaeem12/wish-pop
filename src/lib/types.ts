import type { CategoryId, PayoutKind } from "./config";

export type WishStatus = "live" | "granted" | "hidden" | "removed";

export type PublicProfile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  created_at: string;
};

export type Profile = PublicProfile & {
  credits: number;
  is_admin: boolean;
  is_banned: boolean;
  email_gift_notifications: boolean;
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
  owner?: Pick<PublicProfile, "display_name" | "avatar_url"> | null;
};

export type Supporter = {
  id: string;
  wish_id: string;
  amount_cents: number;
  message: string | null;
  received_at: string | null;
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

export type PayoutMethod = {
  id: string;
  user_id: string;
  kind: PayoutKind;
  label: string;
  details: string;
  created_at: string;
};

export type GiftStatus = "pledged" | "sent" | "received" | "not_received" | "expired" | "cancelled";

// A row of public.grants. A "pledged" row past expires_at is treated as expired everywhere.
export type Gift = {
  id: string;
  wish_id: string;
  granter_id: string | null;
  amount_cents: number;
  anonymous: boolean;
  message: string | null;
  status: GiftStatus;
  reference: string | null;
  expires_at: string;
  created_at: string;
  sent_at: string | null;
  received_at: string | null;
  resolved_at: string | null;
};
