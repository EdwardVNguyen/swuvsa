// The Contact page (#14): validation, sending and the success panel, with /api/contact mocked.
import { expect, test, type Page } from "@playwright/test";

const form = (page: Page) => page.locator("[data-contact]");

test.beforeEach(async ({ page }) => {
  // A stand-in for Turnstile that answers at once, so no test depends on the network.
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.turnstile={render:(el,o)=>{o.callback('test-token');return 'w'},reset(){}}",
    }),
  );
  await page.goto("/contact");
});

async function fill(page: Page) {
  const f = form(page);
  await f.getByLabel("First name").fill("Ada");
  await f.getByLabel("Last name").fill("Lovelace");
  await f.getByLabel("Email").fill("ada@example.com");
  await f.getByLabel("Subject").fill("Hello");
  await f.getByLabel("Message").fill("A message.");
}

test("empty submit shows linked errors and focuses the first field", async ({ page }) => {
  const f = form(page);
  await f.getByRole("button", { name: "Submit" }).click();
  const first = f.getByLabel("First name");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-invalid", "true");
  await expect(first).toHaveAttribute("aria-describedby", "err-first");
  await expect(f.locator("#err-first")).toHaveText("Enter your first name.");
  await expect(f.locator("#err-message")).toHaveText("Enter your message.");
});

test("a malformed email is reported", async ({ page }) => {
  await fill(page);
  await form(page).getByLabel("Email").fill("nope");
  await form(page).getByRole("button", { name: "Submit" }).click();
  await expect(form(page).locator("#err-email")).toHaveText("Enter an email address like name@example.com.");
  await expect(form(page).getByLabel("Email")).toBeFocused();
});

test("success posts JSON, shows Sending…, then the status panel", async ({ page }) => {
  let body: Record<string, string> = {};
  await page.route("**/api/contact", async (route) => {
    body = route.request().postDataJSON();
    await new Promise((r) => setTimeout(r, 300));
    await route.fulfill({ json: { ok: true } });
  });
  await fill(page);
  const submit = form(page).getByRole("button", { name: "Submit" });
  await submit.click();
  await expect(form(page).getByRole("button", { name: "Sending…" })).toBeDisabled();
  const status = page.getByRole("status");
  await expect(status).toContainText("Message sent");
  await expect(status).toContainText("Thanks, Ada. We will reply to ada@example.com as soon as we can.");
  expect(body).toMatchObject({ first: "Ada", email: "ada@example.com", website: "", "cf-turnstile-response": "test-token" });
  await status.getByRole("button", { name: "Send another message" }).click();
  await expect(form(page).getByLabel("First name")).toHaveValue("");
});

test("server field errors are shown", async ({ page }) => {
  await page.route("**/api/contact", (route) =>
    route.fulfill({ status: 400, json: { ok: false, errors: { subject: "Enter a subject." } } }),
  );
  await fill(page);
  await form(page).getByRole("button", { name: "Submit" }).click();
  await expect(form(page).locator("#err-subject")).toHaveText("Enter a subject.");
  await expect(form(page).getByLabel("Subject")).toBeFocused();
});

for (const [status, error] of [
  [429, "Too many messages. Try again in a minute."],
  [500, "Could not send your message. Try again later."],
] as const) {
  test(`${status} keeps the values and offers retry or email`, async ({ page }) => {
    await page.route("**/api/contact", (route) => route.fulfill({ status, json: { ok: false, error } }));
    await fill(page);
    await form(page).getByRole("button", { name: "Submit" }).click();
    const alert = form(page).getByRole("alert");
    await expect(alert).toContainText(error);
    await expect(alert.getByRole("link", { name: "eboard@swuvsa.org" })).toHaveAttribute("href", "mailto:eboard@swuvsa.org");
    await expect(form(page).getByLabel("Message")).toHaveValue("A message.");
    await expect(form(page).getByRole("button", { name: "Submit" })).toBeEnabled();
  });
}

test("the honeypot is out of the tab order and hidden from assistive tech", async ({ page }) => {
  const trap = form(page).locator("input[name=website]");
  await expect(trap).toHaveAttribute("tabindex", "-1");
  await expect(trap.locator("xpath=..")).toHaveAttribute("aria-hidden", "true");
});
