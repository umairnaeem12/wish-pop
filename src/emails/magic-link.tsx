import { Badge, CtaButton, EmailLayout, FallbackLink, Greeting, Note, Paragraph, Title, type SiteProps } from "./components/layout";

export type MagicLinkProps = SiteProps & { url: string };

export const subject = "Your Wishpop sign-in link";

export const PreviewProps: MagicLinkProps = {
  url: "https://example.com/auth/confirm?token_hash=preview&type=magiclink",
};

export function MagicLinkEmail({ url, ...site }: MagicLinkProps) {
  return (
    <EmailLayout preview="Tap the button to sign in. The link works once." {...site}>
      <Badge emoji="✨" accent="grape" />
      <Title>Your sign-in link</Title>
      <Greeting />
      <Paragraph>Tap the button below to sign in to Wishpop. No password needed.</Paragraph>
      <CtaButton href={url}>Sign in to Wishpop</CtaButton>
      <FallbackLink href={url} />
      <Note>The link works once and expires soon. If you did not ask for it, ignore this email.</Note>
    </EmailLayout>
  );
}

export default MagicLinkEmail;
