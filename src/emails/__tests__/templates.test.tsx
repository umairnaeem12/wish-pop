import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import { EMAIL_PREVIEWS } from "../index";
import GiftNotificationEmail, { PreviewProps as giftProps, subject as giftSubject } from "../gift-notification";
import PasswordChangedEmail, { PreviewProps as passwordProps } from "../password-changed";

const escapeAttr = (url: string) => url.replace(/&/g, "&amp;");

describe("email templates", () => {
  it.each(EMAIL_PREVIEWS.map((p) => [p.name, p] as const))("%s renders its preview", async (_name, preview) => {
    const element = preview.element("https://wishpop.test");
    const html = await render(element);
    const text = await render(element, { plainText: true });

    expect(html).toContain(`href="${escapeAttr(preview.buttonUrl)}"`);
    expect(html).toContain(preview.heading);
    expect(html).toContain(preview.button);
    expect(html).toContain('src="https://wishpop.test/email/poppy.png"');
    expect(html).toContain("Post a wish. Pop a wish.");
    expect(preview.subject.length).toBeGreaterThan(5);
    for (const out of [html, text]) {
      expect(out).not.toMatch(/\bundefined\b/);
      expect(out).not.toMatch(/\bnull\b/);
    }
  });

  it("gift emails carry the unsubscribe link and the direct gift line", async () => {
    const html = await render(<GiftNotificationEmail {...giftProps} />);
    expect(html).toContain(`href="${escapeAttr(giftProps.unsubscribeUrl)}"`);
    expect(html).toContain("Turn off gift emails");
    expect(html).toContain("Wishpop never holds gift money.");
    expect(giftSubject(giftProps)).toBe(giftProps.title);
  });

  it("greets by name, or says hi there without one", async () => {
    const named = await render(<GiftNotificationEmail {...giftProps} name="Ada" />, { plainText: true });
    expect(named).toContain("Hi Ada,");

    const anonymous = await render(<GiftNotificationEmail {...giftProps} name={null} body={null} />, { plainText: true });
    expect(anonymous).toContain("Hi there,");
    expect(anonymous).not.toMatch(/\bnull\b|\bundefined\b/);

    const blank = await render(<PasswordChangedEmail {...passwordProps} name="  " />, { plainText: true });
    expect(blank).toContain("Hi there,");
  });

  it("shows the support email only when there is one", async () => {
    const withSupport = await render(<PasswordChangedEmail {...passwordProps} />);
    expect(withSupport).toContain("mailto:support@example.com");
    const without = await render(<PasswordChangedEmail {...passwordProps} supportEmail={null} />);
    expect(without).not.toContain("mailto:");
  });
});
