import type { CSSProperties, ReactNode } from "react";
import { Body, Button, Column, Container, Font, Head, Heading, Html, Img, Link, Preview, Row, Section, Text } from "@react-email/components";
import { SUPPORT_EMAIL, siteUrl } from "../../lib/env";

export const COLORS = {
  ink: "#1d1534",
  inkSoft: "#4a4166",
  cream: "#fff6e6",
  paper: "#fffdf8",
  bubblegum: "#ff6fae",
  sunny: "#ffd23f",
  sky: "#5bc8f5",
  mint: "#4fdc9e",
  grape: "#a77bff",
  tangerine: "#ff9a4d",
} as const;

export type Accent = "sunny" | "sky" | "mint" | "grape" | "tangerine" | "bubblegum";

const DISPLAY_FONT = "'Fredoka', ui-rounded, 'Trebuchet MS', Arial, sans-serif";
const BODY_FONT = "'Nunito', ui-rounded, 'Trebuchet MS', Arial, sans-serif";

// Shared by every template: lets the Supabase export swap in {{ .SiteURL }} and the dev preview use its own origin.
export type SiteProps = { siteUrl?: string; supportEmail?: string | null };

type LayoutProps = SiteProps & {
  preview: string;
  unsubscribeUrl?: string;
  children: ReactNode;
};

export function EmailLayout({ preview, siteUrl: origin, supportEmail, unsubscribeUrl, children }: LayoutProps) {
  const site = (origin ?? siteUrl()).replace(/\/$/, "");
  const support = supportEmail === undefined ? SUPPORT_EMAIL : supportEmail;

  return (
    <Html lang="en">
      <Head>
        <Font
          fontFamily="Fredoka"
          fallbackFontFamily={["Arial", "sans-serif"]}
          webFont={{ url: "https://fonts.gstatic.com/s/fredoka/v17/X7nP4b87HvSqjb_WIi2yDCRwoQ_k7367_B-i2yQag0-mac3OLyX8EemKttxNbikt.woff2", format: "woff2" }}
          fontWeight={600}
        />
        <Font
          fontFamily="Nunito"
          fallbackFontFamily={["Arial", "sans-serif"]}
          webFont={{ url: "https://fonts.gstatic.com/s/nunito/v32/XRXV3I6Li01BKofINeaBTMnFcQ.woff2", format: "woff2" }}
          fontWeight="400 900"
        />
      </Head>
      <Preview>{preview}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Section style={styles.header}>
            <Link href={site} style={styles.brandLink}>
              <Row style={{ width: "auto" }} align="center">
                <Column style={{ width: "52px", verticalAlign: "middle" }}>
                  <Img src={`${site}/email/poppy.png`} width="44" height="44" alt="" style={{ display: "block" }} />
                </Column>
                <Column style={{ verticalAlign: "middle" }}>
                  <Text style={styles.brand}>Wishpop</Text>
                </Column>
              </Row>
            </Link>
          </Section>

          <Section style={styles.card}>{children}</Section>

          <Section style={styles.footer}>
            <Text style={styles.footerText}>
              <Link href={site} style={styles.footerLink}>Wishpop</Link>. Post a wish. Pop a wish.
            </Text>
            {support ? (
              <Text style={styles.footerText}>
                Questions? Write to <Link href={`mailto:${support}`} style={styles.footerLink}>{support}</Link>
              </Text>
            ) : null}
            {unsubscribeUrl ? (
              <Text style={styles.footerText}>
                <Link href={unsubscribeUrl} style={styles.footerLink}>Turn off gift emails</Link>
              </Text>
            ) : null}
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export function Badge({ emoji, accent = "sunny" }: { emoji: string; accent?: Accent }) {
  return (
    <Section style={{ marginBottom: "18px" }}>
      <Row style={{ width: "auto" }}>
        <Column style={{ ...styles.badge, backgroundColor: COLORS[accent] }}>{emoji}</Column>
      </Row>
    </Section>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Heading as="h1" style={styles.title}>
      {children}
    </Heading>
  );
}

export function Greeting({ name }: { name?: string | null }) {
  const first = name?.trim();
  return <Paragraph>{first ? `Hi ${first},` : "Hi there,"}</Paragraph>;
}

export function Paragraph({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <Text style={{ ...styles.paragraph, ...style }}>{children}</Text>;
}

export function Note({ children }: { children: ReactNode }) {
  return <Text style={styles.note}>{children}</Text>;
}

export function CtaButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={{ margin: "26px 0 22px" }}>
      <Button href={href} style={styles.button}>
        {children}
      </Button>
    </Section>
  );
}

export function FallbackLink({ href }: { href: string }) {
  return (
    <Text style={styles.note}>
      Button not working? Paste this link into your browser:
      <br />
      <Link href={href} style={styles.rawLink}>{href}</Link>
    </Text>
  );
}

const styles = {
  body: {
    backgroundColor: COLORS.cream,
    margin: 0,
    padding: "28px 0 36px",
    color: COLORS.ink,
    fontFamily: BODY_FONT,
  },
  container: {
    maxWidth: "600px",
    width: "100%",
    margin: "0 auto",
    padding: "0 14px",
  },
  header: { padding: "4px 0 18px", textAlign: "center" },
  brandLink: { textDecoration: "none", color: COLORS.ink, display: "inline-block" },
  brand: {
    margin: 0,
    fontFamily: DISPLAY_FONT,
    fontSize: "30px",
    lineHeight: "44px",
    fontWeight: 600,
    color: COLORS.ink,
    letterSpacing: "-0.01em",
  },
  card: {
    backgroundColor: COLORS.paper,
    border: `3px solid ${COLORS.ink}`,
    borderRadius: "24px",
    boxShadow: `6px 6px 0 ${COLORS.ink}`,
    padding: "30px 26px 24px",
  },
  badge: {
    width: "60px",
    height: "60px",
    border: `3px solid ${COLORS.ink}`,
    borderRadius: "18px",
    textAlign: "center",
    verticalAlign: "middle",
    fontSize: "30px",
    lineHeight: "60px",
  },
  title: {
    margin: "0 0 14px",
    fontFamily: DISPLAY_FONT,
    fontSize: "28px",
    lineHeight: "34px",
    fontWeight: 600,
    color: COLORS.ink,
    letterSpacing: "-0.01em",
  },
  paragraph: {
    margin: "0 0 12px",
    fontFamily: BODY_FONT,
    fontSize: "16px",
    lineHeight: "25px",
    color: COLORS.ink,
  },
  note: {
    margin: "0 0 10px",
    fontFamily: BODY_FONT,
    fontSize: "14px",
    lineHeight: "21px",
    color: COLORS.inkSoft,
  },
  button: {
    backgroundColor: COLORS.bubblegum,
    border: `3px solid ${COLORS.ink}`,
    borderRadius: "999px",
    boxShadow: `3px 3px 0 ${COLORS.ink}`,
    color: COLORS.ink,
    fontFamily: DISPLAY_FONT,
    fontSize: "17px",
    fontWeight: 700,
    lineHeight: "22px",
    padding: "13px 26px",
    textDecoration: "none",
  },
  rawLink: { color: COLORS.ink, textDecoration: "underline", wordBreak: "break-all" },
  footer: { padding: "22px 8px 0", textAlign: "center" },
  footerText: {
    margin: "0 0 6px",
    fontFamily: BODY_FONT,
    fontSize: "13px",
    lineHeight: "20px",
    color: COLORS.inkSoft,
  },
  footerLink: { color: COLORS.ink, fontWeight: 700, textDecoration: "underline" },
} satisfies Record<string, CSSProperties>;
