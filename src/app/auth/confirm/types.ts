import type { EmailOtpType } from "@supabase/supabase-js";

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

export function isConfirmType(value: string): value is EmailOtpType {
  return (TYPES as string[]).includes(value);
}
