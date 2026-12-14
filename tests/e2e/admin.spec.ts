import { readFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { authenticatorCode, openBuyableProduct } from "./helpers";

// The admin panel from the first visit: create the owner account, set up
// two-factor, upload a product photo and see it on the shop, then sign in again.
// Needs a site without accounts yet (npm run test:e2e starts one); otherwise skipped.

test.describe.configure({ mode: "serial" });

const owner = { name: "Prueba E2E", email: `owner-${Date.now()}@example.com`, password: "e2e-password-0123456789" };
let secret = "";
let context: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ baseURL: process.env.TEST_URL });
  page = await context.newPage();
});
test.afterAll(async () => {
  await context.close();
});

test("visitors without a session go to sign-in", async () => {
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/(login|setup)$/);
});

test("creates the owner account and sets up two-factor", async () => {
  await page.goto("/admin/setup");
  test.skip(!page.url().endsWith("/admin/setup"), "This site already has accounts");
  const token = process.env.ADMIN_SETUP_TOKEN;
  test.skip(!token, "ADMIN_SETUP_TOKEN isn't known to the tests");

  await page.locator('input[name="token"]').fill(token!);
  await page.locator('input[name="name"]').fill(owner.name);
  await page.locator('input[name="email"]').fill(owner.email);
  await page.locator('input[name="password"]').fill(owner.password);
  await page.locator('input[name="confirm"]').fill(owner.password);
  await page.getByRole("button", { name: "Crear cuenta de propietario" }).click();

  await expect(page).toHaveURL(/\/admin\/2fa$/);
  await expect(page.getByAltText("Código QR para la app de autenticación")).toBeVisible();
  secret = (await page.locator(".a-qr code").textContent())!.replace(/\s/g, "");
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);

  await page.locator('input[name="code"]').fill(authenticatorCode(secret));
  await page.getByRole("button", { name: "Activar y entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Hola, Prueba" })).toBeVisible();
});

test("uploads a product photo that then shows on the shop", async () => {
  test.skip(!secret, "Needs the owner account from the previous test");
  const shop = await context.newPage();
  const slug = await openBuyableProduct(shop);
  await shop.close();

  await page.goto(`/admin/products/${slug}`);
  const slot = page.locator(".a-slot").filter({ hasText: "2. Foto del reloj" });
  const uploaded = page.waitForResponse((r) => r.url().endsWith("/api/admin/upload"));
  await slot.locator('input[type="file"]').setInputFiles({
    name: "dial.jpg",
    mimeType: "image/jpeg",
    buffer: readFileSync("public/images/products/sora/detalle.jpg"),
  });
  const response = await uploaded;
  expect(response.status(), await response.text()).toBe(200);
  const { url } = (await response.json()) as { url: string };
  expect(url).toMatch(/^(\/files\/|\/uploads\/|https:\/\/)/);

  // The admin panel shows the new photo in its slot...
  await expect(slot.locator(`img[src="${url}"]`)).toBeVisible();
  // ...and the shop shows it straight away: through next/image, or as is when the app serves it (/files/…).
  await page.goto(`/products/${slug}`);
  const photo = page.locator(`img[src="${url}"], img[src*="${encodeURIComponent(url)}"]`).first();
  await expect(photo).toBeAttached();
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
});

test("makes a mockup in the browser and adds it as a photo", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  const shop = await context.newPage();
  const slug = await openBuyableProduct(shop);
  await shop.close();

  await page.goto(`/admin/products/${slug}`);
  const before = await page.locator(".a-photo img").count();
  // The dial artwork: any image will do.
  const artwork = page.waitForResponse((r) => r.url().endsWith("/api/admin/upload"));
  await page.locator("label", { hasText: "Subir ilustración" }).locator('input[type="file"]').setInputFiles("public/images/products/sora/ilustracion.jpg");
  expect((await artwork).status()).toBe(200);

  await page.getByRole("button", { name: "Vista previa" }).click();
  const preview = page.getByAltText("Vista previa");
  await expect(preview).toBeVisible({ timeout: 30_000 });
  expect(await preview.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([2000, 2000]);

  const saved = page.waitForResponse((r) => r.url().endsWith("/api/admin/upload"));
  await page.getByRole("button", { name: "Añadir como foto" }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.locator(".a-photo img")).toHaveCount(before + 1);
});

test("signs out and back in with the authenticator code", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  await page.goto("/admin");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);

  await page.locator('input[name="email"]').fill(owner.email);
  await page.locator('input[name="password"]').fill("wrong-password-123456");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("Email o contraseña incorrectos.")).toBeVisible();

  // React clears the form after a failed attempt.
  await page.locator('input[name="email"]').fill(owner.email);
  await page.locator('input[name="password"]').fill(owner.password);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator('input[name="code"]').fill(authenticatorCode(secret));
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Hola, Prueba" })).toBeVisible();
});
