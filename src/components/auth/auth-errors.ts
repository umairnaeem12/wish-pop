// Only fixed codes travel in the URL, so a crafted link cannot put its own words on the login page.
export const AUTH_ERRORS = {
  link_expired: "That sign-in link has expired or was already used. Please ask for a new one.",
  oauth_cancelled: "Sign-in was cancelled. You can try again whenever you like.",
  sign_in_failed: "We couldn't sign you in. Please try again.",
} as const;

export type AuthErrorCode = keyof typeof AUTH_ERRORS;

export function authErrorMessage(code: string | null | undefined) {
  if (!code) return undefined;
  return code in AUTH_ERRORS ? AUTH_ERRORS[code as AuthErrorCode] : AUTH_ERRORS.sign_in_failed;
}
