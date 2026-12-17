import { Badge, CtaButton, EmailLayout, Greeting, Note, Paragraph, Title, type SiteProps } from "./components/layout";

export type GiftNotificationProps = SiteProps & {
  name: string | null;
  emoji: string;
  title: string;
  body: string | null;
  ctaLabel: string;
  ctaUrl: string;
  unsubscribeUrl: string;
};

export const subject = ({ title }: Pick<GiftNotificationProps, "title">) => title;

export const PreviewProps: GiftNotificationProps = {
  name: "Ada",
  emoji: "🎁",
  title: "Sam promised you a $25 gift",
  body: "Sam promised $25 toward \"A new bike for school\". They have 48 hours to send it and mark it sent.",
  ctaLabel: "See my wish",
  ctaUrl: "https://example.com/wish/preview",
  unsubscribeUrl: "https://example.com/api/email/unsubscribe?u=preview&t=preview",
};

export function GiftNotificationEmail({ name, emoji, title, body, ctaLabel, ctaUrl, unsubscribeUrl, ...site }: GiftNotificationProps) {
  return (
    <EmailLayout preview={body || title} unsubscribeUrl={unsubscribeUrl} {...site}>
      <Badge emoji={emoji} accent="mint" />
      <Title>{title}</Title>
      <Greeting name={name} />
      {body ? <Paragraph>{body}</Paragraph> : null}
      <CtaButton href={ctaUrl}>{ctaLabel}</CtaButton>
      <Note>Wishpop never holds gift money. Gifts go straight from the granter to the wisher.</Note>
    </EmailLayout>
  );
}

export default GiftNotificationEmail;
