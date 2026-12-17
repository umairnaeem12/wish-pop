import "server-only";
import type { ReactElement } from "react";
import { render } from "@react-email/render";
import { Resend } from "resend";
import { clean } from "../env";

export type SendEmailInput = {
  to: string;
  subject: string;
  react: ReactElement;
  headers?: Record<string, string>;
};

export type SendEmailResult = { ok: true; id: string | null } | { ok: false; error: string };

// Accepts "Name <address>" or a bare address, and always sends with a display name.
export function formatFrom(raw: string): string | null {
  const match = raw.match(/^\s*"?([^"<]*?)"?\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  if (match) return `${match[1].trim() || "Wishpop"} <${match[2]}>`;
  if (/^[^<>\s@]+@[^<>\s@]+$/.test(raw.trim())) return `Wishpop <${raw.trim()}>`;
  return null;
}

let client: Resend | null = null;

// Reserved for tests and examples (RFC 2606). Sending there only bounces and hurts the sending domain.
export function isReservedAddress(to: string) {
  const domain = to.trim().toLowerCase().split("@").pop() ?? "";
  return /^example\.(com|net|org)$/.test(domain) || /\.(test|example|invalid|localhost)$/.test(domain);
}

export async function sendEmail({ to, subject, react, headers }: SendEmailInput): Promise<SendEmailResult> {
  try {
    const apiKey = clean(process.env.RESEND_API_KEY);
    const from = formatFrom(clean(process.env.EMAIL_FROM));
    const [html, text] = await Promise.all([render(react), render(react, { plainText: true })]);

    if (!apiKey || !from) {
      console.info(`[email] Not sent (RESEND_API_KEY or EMAIL_FROM missing)\nTo: ${to}\nSubject: ${subject}\n\n${text}`);
      return { ok: true, id: null };
    }
    if (isReservedAddress(to)) {
      console.info(`[email] Not sent (test address)\nTo: ${to}\nSubject: ${subject}`);
      return { ok: true, id: null };
    }

    client ??= new Resend(apiKey);
    const { data, error } = await client.emails.send({ from, to, subject, html, text, headers });
    if (error) {
      console.error(`[email] Resend refused "${subject}" to ${to}: ${error.name}: ${error.message}`);
      return { ok: false, error: error.message };
    }
    return { ok: true, id: data?.id ?? null };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[email] Sending "${subject}" to ${to} failed: ${message}`);
    return { ok: false, error: message };
  }
}
