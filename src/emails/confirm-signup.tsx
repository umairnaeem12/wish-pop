import { Badge, CtaButton, EmailLayout, FallbackLink, Greeting, Note, Paragraph, Title, type SiteProps } from "./components/layout";

export type ConfirmSignupProps = SiteProps & { url: string };

export const subject = "Confirm your Wishpop email";

export const PreviewProps: ConfirmSignupProps = {
  url: "https://example.com/auth/confirm?token_hash=preview&type=signup",
};

export function ConfirmSignupEmail({ url, ...site }: ConfirmSignupProps) {
  return (
    <EmailLayout preview="One tap and your free wish credit is ready." {...site}>
      <Badge emoji="💌" accent="sunny" />
      <Title>Confirm your email</Title>
      <Greeting />
      <Paragraph>Welcome to Wishpop! Confirm your email and you get 1 free wish credit to post your first wish.</Paragraph>
      <CtaButton href={url}>Confirm my email</CtaButton>
      <FallbackLink href={url} />
      <Note>If you did not sign up, ignore this email.</Note>
    </EmailLayout>
  );
}

export default ConfirmSignupEmail;
