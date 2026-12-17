// Writes the Supabase auth email templates. Run with `npm run email:export`, then paste each file into Supabase > Authentication > Emails.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@react-email/render";
import { ConfirmSignupEmail } from "../src/emails/confirm-signup";
import { MagicLinkEmail } from "../src/emails/magic-link";
import { ResetPasswordEmail } from "../src/emails/reset-password";

const SITE = "{{ .SiteURL }}";
// Token hash links are checked on the server by /auth/confirm, so they work on any device.
// ConfirmationURL would only work in the browser that asked for the email.
const link = (type: "email" | "recovery") => `${SITE}/auth/confirm?token_hash={{ .TokenHash }}&type=${type}&next={{ .RedirectTo }}`;

const templates = [
  { file: "confirm-signup.html", url: link("email"), element: <ConfirmSignupEmail url={link("email")} siteUrl={SITE} /> },
  { file: "magic-link.html", url: link("email"), element: <MagicLinkEmail url={link("email")} siteUrl={SITE} /> },
  { file: "reset-password.html", url: link("recovery"), element: <ResetPasswordEmail url={link("recovery")} siteUrl={SITE} /> },
];

const outDir = join(process.cwd(), "supabase", "templates");
mkdirSync(outDir, { recursive: true });

async function main() {
  for (const { file, url, element } of templates) {
    // React escapes ' as &#x27;. A plain ' is valid in these double-quoted attributes, and editors' CSS checkers read it.
    const html = (await render(element, { pretty: true })).replaceAll("&#x27;", "'");
    if (!html.includes(`href="${url.replaceAll("&", "&amp;")}"`) || !html.includes(`${SITE}/email/poppy.png`)) {
      throw new Error(`${file}: a Supabase placeholder was escaped or lost`);
    }
    writeFileSync(join(outDir, file), html);
    console.log(`wrote supabase/templates/${file}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
