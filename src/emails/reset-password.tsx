import { Badge, CtaButton, EmailLayout, FallbackLink, Greeting, Note, Paragraph, Title, type SiteProps } from "./components/layout";

export type ResetPasswordProps = SiteProps & { url: string };

export const subject = "Reset your Wishpop password";

export const PreviewProps: ResetPasswordProps = {
  url: "https://example.com/auth/confirm?token_hash=preview&type=recovery",
};

export function ResetPasswordEmail({ url, ...site }: ResetPasswordProps) {
  return (
    <EmailLayout preview="Pick a new password in a minute." {...site}>
      <Badge emoji="🔑" accent="sky" />
      <Title>Reset your password</Title>
      <Greeting />
      <Paragraph>Someone asked to reset the password on your Wishpop account. The link signs you in and opens Settings, where you can pick a new one.</Paragraph>
      <CtaButton href={url}>Choose a new password</CtaButton>
      <FallbackLink href={url} />
      <Note>The link works once and expires soon. If you did not ask for this, ignore this email; your password stays the same.</Note>
    </EmailLayout>
  );
}

export default ResetPasswordEmail;
