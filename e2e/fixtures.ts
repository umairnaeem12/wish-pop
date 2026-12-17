import { test as base, expect, type Page } from "@playwright/test";

// Known harmless noise. Keep this list short and explain each entry.
export const BENIGN_CONSOLE: RegExp[] = [
  // Next dev overlay and HMR chatter, dev server only.
  /\[HMR\]/,
  /\[Fast Refresh\]/,
  /webpack-hmr|turbopack-hmr|_next\/webpack-hmr/,
  // Prefetches cancelled by navigation.
  /net::ERR_ABORTED/,
  // React dev-only Performance track glitch when a server component calls notFound(); flaky, never in production.
  /Failed to execute 'measure' on 'Performance': .* cannot have a negative time stamp/,
];

type Fixtures = { consoleErrors: string[] };

// Collects console errors and page crashes for any page, including ones a test opens itself.
export function trackConsole(page: Page) {
  const errors: string[] = [];
  // Chrome logs the 404 document itself as a resource error; that one is expected.
  const notFoundDocs = new Set<string>();
  page.on("response", (res) => {
    if (res.request().isNavigationRequest() && res.status() === 404) notFoundDocs.add(res.url());
  });
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (BENIGN_CONSOLE.some((re) => re.test(text))) return;
    if (text.includes("status of 404") && notFoundDocs.has(msg.location().url)) return;
    errors.push(`console: ${text}`);
  });
  page.on("pageerror", (err) => {
    if (!BENIGN_CONSOLE.some((re) => re.test(err.message))) errors.push(`pageerror: ${err.message}`);
  });
  return errors;
}

export const test = base.extend<Fixtures>({
  consoleErrors: [
    async ({ page }, use, testInfo) => {
      const errors = trackConsole(page);
      await use(errors);
      if (testInfo.status === testInfo.expectedStatus && errors.length > 0) {
        throw new Error(`Console errors on ${page.url()}:\n${errors.join("\n")}`);
      }
    },
    { auto: true },
  ],
});

export { expect };

export async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `page is ${scrollWidth}px wide in a ${innerWidth}px viewport`).toBeLessThanOrEqual(innerWidth);
}

// Scroll through the page so whileInView animations settle before measuring or screenshotting.
export async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.6));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  // Fast scrolling can skip an observer callback, so nudge any reveal still hidden back into view.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const stuck = [...document.querySelectorAll<HTMLElement>("[style*='opacity']")].filter(
          (el) => Number(getComputedStyle(el).opacity) < 0.99 && !el.closest("[aria-hidden='true']"),
        );
        stuck[0]?.scrollIntoView({ block: "center" });
        return stuck.length;
      }),
    )
    .toBe(0);
  // Progress fills spring to their value; wait until each one matches its aria value.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("[role='progressbar']")].filter((bar) => {
          const fill = bar.firstElementChild as HTMLElement | null;
          const pct = Number(bar.getAttribute("aria-valuenow"));
          if (!fill || pct === 0) return false;
          const actual = (fill.getBoundingClientRect().width / bar.clientWidth) * 100;
          if (Math.abs(actual - Math.max(pct, 6)) > 3) {
            bar.scrollIntoView({ block: "center" });
            return true;
          }
          return false;
        }).length,
      ),
    )
    .toBe(0);
  await page.evaluate(() => window.scrollTo(0, 0));
}

export const isMobile = (name: string) => name === "mobile";

// Signs in through the real /login form and waits for the redirect.
export async function login(page: Page, user: { email: string; password: string }, next = "/dashboard") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(user.email);
  await page.locator("#password").fill(user.password);
  await page.getByRole("button", { name: "Log in 🎈" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}
