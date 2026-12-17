import { Link } from "@react-email/components";
import { Badge, COLORS, CtaButton, EmailLayout, Greeting, Note, Paragraph, Title, type SiteProps } from "./components/layout";

export type PasswordChangedProps = Omit<SiteProps, "supportEmail"> & {
  name: string | null;
  changedAt: string;
  resetUrl: string;
  supportEmail: string | null;
};

export const subject = "Your Wishpop password was changed";

export const PreviewProps: PasswordChangedProps = {
  name: "Ada",
  changedAt: "17 December 2026 at 14:05 UTC",
  resetUrl: "https://example.com/login?mode=reset",
  supportEmail: "support@example.com",
};

export function PasswordChangedEmail({ name, changedAt, resetUrl, supportEmail, siteUrl }: PasswordChangedProps) {
  return (
    <EmailLayout preview={`Your password was changed on ${changedAt}.`} siteUrl={siteUrl} supportEmail={supportEmail}>
      <Badge emoji="🔒" accent="tangerine" />
      <Title>Your password was changed</Title>
      <Greeting name={name} />
      <Paragraph>The password on your Wishpop account was changed on {changedAt}.</Paragraph>
      <Paragraph>If that was you, you are all set and there is nothing to do.</Paragraph>
      <Paragraph style={{ fontWeight: 700 }}>If this was not you, reset your password now.</Paragraph>
      <CtaButton href={resetUrl}>Reset my password</CtaButton>
      {supportEmail ? (
        <Note>
          Then write to{" "}
          <Link href={`mailto:${supportEmail}`} style={{ color: COLORS.ink, fontWeight: 700 }}>
            {supportEmail}
          </Link>{" "}
          so we can help keep your account safe.
        </Note>
      ) : null}
    </EmailLayout>
  );
}

export default PasswordChangedEmail;
