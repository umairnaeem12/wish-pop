import type { ReactElement } from "react";
import ConfirmSignupEmail, * as confirmSignup from "./confirm-signup";
import GiftNotificationEmail, * as giftNotification from "./gift-notification";
import MagicLinkEmail, * as magicLink from "./magic-link";
import PasswordChangedEmail, * as passwordChanged from "./password-changed";
import ResetPasswordEmail, * as resetPassword from "./reset-password";

export type EmailPreview = {
  name: string;
  label: string;
  subject: string;
  heading: string;
  button: string;
  buttonUrl: string;
  element: (siteUrl?: string) => ReactElement;
};

// Feeds the dev preview page, the unit tests and the e2e check.
export const EMAIL_PREVIEWS: EmailPreview[] = [
  {
    name: "confirm-signup",
    label: "Confirm signup (Supabase)",
    subject: confirmSignup.subject,
    heading: "Confirm your email",
    button: "Confirm my email",
    buttonUrl: confirmSignup.PreviewProps.url,
    element: (siteUrl) => <ConfirmSignupEmail {...confirmSignup.PreviewProps} siteUrl={siteUrl} />,
  },
  {
    name: "magic-link",
    label: "Magic sign-in link (Supabase)",
    subject: magicLink.subject,
    heading: "Your sign-in link",
    button: "Sign in to Wishpop",
    buttonUrl: magicLink.PreviewProps.url,
    element: (siteUrl) => <MagicLinkEmail {...magicLink.PreviewProps} siteUrl={siteUrl} />,
  },
  {
    name: "reset-password",
    label: "Reset password (Supabase)",
    subject: resetPassword.subject,
    heading: "Reset your password",
    button: "Choose a new password",
    buttonUrl: resetPassword.PreviewProps.url,
    element: (siteUrl) => <ResetPasswordEmail {...resetPassword.PreviewProps} siteUrl={siteUrl} />,
  },
  {
    name: "password-changed",
    label: "Password changed",
    subject: passwordChanged.subject,
    heading: "Your password was changed",
    button: "Reset my password",
    buttonUrl: passwordChanged.PreviewProps.resetUrl,
    element: (siteUrl) => <PasswordChangedEmail {...passwordChanged.PreviewProps} siteUrl={siteUrl} />,
  },
  {
    name: "gift-notification",
    label: "Gift notification",
    subject: giftNotification.subject(giftNotification.PreviewProps),
    heading: giftNotification.PreviewProps.title,
    button: giftNotification.PreviewProps.ctaLabel,
    buttonUrl: giftNotification.PreviewProps.ctaUrl,
    element: (siteUrl) => <GiftNotificationEmail {...giftNotification.PreviewProps} siteUrl={siteUrl} />,
  },
];

export function findEmailPreview(name: string) {
  return EMAIL_PREVIEWS.find((p) => p.name === name) ?? null;
}
