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

test("offers connecting TikTok through Buffer", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  await page.goto("/admin/social/accounts");
  await expect(page.getByRole("button", { name: "Conectar TikTok por Buffer" })).toBeVisible();
  await expect(page.getByLabel("Clave de la API de Buffer")).toHaveAttribute("type", "password");
});

test("saves a network's keys and sends the person there to connect an account", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  await page.goto("/admin/social/accounts");
  await page.locator("summary").filter({ hasText: "Instagram con Facebook" }).click();
  const form = page.locator("details[open]");
  await form.getByLabel("ID de la app de Meta", { exact: true }).fill("1234");
  await form.getByLabel("ID de configuración (config_id)").fill("5678");
  await form.getByLabel("Clave secreta de la app de Meta").fill("app-secret");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("link", { name: "Conectar Instagram con Facebook" })).toBeVisible();
  expect(await page.content()).not.toContain("app-secret");

  const res = await page.request.get("/api/admin/social/connect/instagram", { maxRedirects: 0 });
  const to = new URL(res.headers().location!);
  expect(to.origin + to.pathname).toBe("https://www.facebook.com/dialog/oauth");
  expect(to.searchParams.get("client_id")).toBe("1234");
  expect(to.searchParams.get("config_id")).toBe("5678");
  expect(to.searchParams.has("scope")).toBe(false);
  expect(to.searchParams.get("redirect_uri")).toMatch(/\/api\/admin\/social\/callback\/instagram$/);

  // Coming back with a state that isn't the one just given connects nothing.
  const forged = await page.request.get("/api/admin/social/callback/instagram?code=x&state=forged", { maxRedirects: 0 });
  expect(forged.headers().location).toContain("caducado");

  // Signing in on Instagram itself: its own keys and its own way back.
  await page.locator("details[open] summary").click();
  await page.locator("summary").filter({ hasText: "Instagram", hasNotText: "Facebook" }).click();
  const login = page.locator("details[open]");
  await login.getByLabel("Identificador de la app de Instagram").fill("4321");
  await login.getByLabel("Clave secreta de la app de Instagram").fill("ig-secret");
  await login.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("link", { name: "Conectar Instagram", exact: true })).toBeVisible();
  const ig = new URL((await page.request.get("/api/admin/social/connect/instagram-login", { maxRedirects: 0 })).headers().location!);
  expect(ig.origin + ig.pathname).toBe("https://www.instagram.com/oauth/authorize");
  expect(ig.searchParams.get("client_id")).toBe("4321");
  expect(ig.searchParams.get("redirect_uri")).toMatch(/\/api\/admin\/social\/callback\/instagram-login$/);
});

test("creates a draft watch with its five photos from a picture", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  const name = `Prueba estudio ${Date.now()}`;
  await page.goto("/admin/products/new");
  await page.getByLabel("Imagen de la esfera").setInputFiles("public/images/products/sora/ilustracion.jpg");
  await page.getByRole("radio", { name: /Acero/ }).check();
  await expect(page.getByLabel("Precio (€, IVA incluido)")).toHaveValue("39.99");
  await page.getByLabel("Nombre").fill(name);
  await page.getByRole("button", { name: "Crear reloj" }).click();
  await expect(page.getByText("guardado como borrador")).toBeVisible({ timeout: 60_000 });

  await page.getByRole("link", { name: "Ver la ficha" }).click();
  await expect(page.locator(".a-slot img")).toHaveCount(5);
  await expect(page.locator('select[name="status"]')).toHaveValue("draft");
});

test("deletes a watch that was never sold, after confirming", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  const name = `Para borrar ${Date.now()}`;
  await page.goto("/admin/products/new");
  await page.getByLabel("Imagen de la esfera").setInputFiles("public/images/products/sora/ilustracion.jpg");
  await page.getByRole("radio", { name: /Acero/ }).check();
  await page.getByLabel("Nombre").fill(name);
  await page.getByRole("button", { name: "Crear reloj" }).click();
  await page.getByRole("link", { name: "Ver la ficha" }).click({ timeout: 60_000 });
  const url = page.url();

  await page.getByRole("button", { name: "Eliminar reloj" }).click();
  await expect(page.getByText("Marca la casilla para confirmar.")).toBeVisible();
  await page.getByLabel(/Sí, eliminar/).check();
  await page.getByRole("button", { name: "Eliminar reloj" }).click();
  await expect(page).toHaveURL(/\/admin\/products$/);
  await expect(page.getByText(name)).toHaveCount(0);
  // The panel streams its pages, so the status is 200: check that the watch is gone.
  await page.goto(url);
  await expect(page.getByRole("heading", { name })).toHaveCount(0);
});

test("edits, photographs and hides home page sections", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  await page.goto("/admin/marketing/homepage");
  const section = (name: string) => page.locator("details.a-section").filter({ hasText: name });
  const save = async (name: string, message: RegExp) => {
    await section(name).getByRole("button", { name: "Guardar sección" }).click();
    await expect(section(name).getByText(message)).toBeVisible();
  };

  // New texts show on the shop.
  const banner = section("Banner «Para ella»");
  await banner.locator("summary").click();
  await banner.locator('input[name="title_es"]').fill("Banner de prueba");
  await save("Banner «Para ella»", /^Sección guardada\.$/);
  const shop = await context.newPage();
  await shop.goto("/");
  await expect(shop.getByRole("heading", { name: "Banner de prueba" })).toBeVisible();

  // A photo uploaded in the section replaces the drawn watch.
  const uploaded = page.waitForResponse((r) => r.url().endsWith("/api/admin/upload"));
  await banner.locator('input[type="file"]').setInputFiles("public/images/products/sora/ilustracion.jpg");
  const response = await uploaded;
  expect(response.status(), await response.text()).toBe(200);
  const { url } = (await response.json()) as { url: string };
  await expect(banner.locator(`img[src="${url}"]`)).toBeVisible();
  await shop.reload();
  await expect(shop.locator(`.banner img[src="${url}"], .banner img[src*="${encodeURIComponent(url)}"]`)).toBeAttached();

  // Hidden sections leave the page; without the slideshow the header stops floating over it.
  await banner.locator('input[name="visible"]').uncheck();
  await save("Banner «Para ella»", /Está oculta en la web/);
  const hero = section("Diapositivas");
  await hero.locator("summary").click();
  await hero.locator('input[name="visible"]').uncheck();
  await save("Diapositivas", /Está oculta en la web/);
  await shop.reload();
  await expect(shop.getByRole("heading", { name: "Banner de prueba" })).toHaveCount(0);
  await expect(shop.locator(".hero")).toHaveCount(0);
  expect(await shop.locator("header.header").evaluate((el) => getComputedStyle(el).position)).toBe("relative");

  // Back as it was, for the tests that follow.
  await hero.locator('input[name="visible"]').check();
  await save("Diapositivas", /^Sección guardada\.$/);
  await banner.locator('input[name="visible"]').check();
  await save("Banner «Para ella»", /^Sección guardada\.$/);
  await shop.reload();
  await expect(shop.locator(".hero")).toHaveCount(1);
  await shop.close();
});

test("hides, duplicates and deletes collections", async () => {
  test.skip(!secret, "Needs the owner account from the earlier test");
  const shop = await context.newPage();
  const row = (slug: string) => page.locator("tr").filter({ hasText: `/collections/${slug}` });

  // The eye hides a collection from the shop, and shows it again.
  await page.goto("/admin/collections");
  await row("nature").getByRole("button", { name: /^Ocultar / }).click();
  await expect(row("nature").getByText("Oculta")).toBeVisible();
  expect((await shop.goto("/collections/nature"))!.status()).toBe(404);
  await page.goto("/admin/collections?show=hidden");
  await expect(row("nature")).toBeVisible();
  await row("nature").getByRole("button", { name: /^Mostrar / }).click();
  await expect(row("nature")).toHaveCount(0);
  expect((await shop.goto("/collections/nature"))!.status()).toBe(200);

  // Collections the site links to can't be deleted.
  await page.goto("/admin/collections/all");
  await expect(page.getByText("No se puede eliminar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Eliminar colección" })).toHaveCount(0);

  // Duplicate starts hidden; delete asks for confirmation, then removes it.
  await page.goto("/admin/collections/nature");
  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(page).toHaveURL(/\/admin\/collections\/nature-copia$/);
  await expect(page.getByText("Esta colección está oculta")).toBeVisible();
  // A new address takes the editor along with it.
  await page.locator('input[name="slug"]:not([type="hidden"])').fill("nature-prueba");
  await page.locator('input[name="rule_value"]').fill("nature-prueba");
  await page.getByRole("button", { name: "Guardar colección" }).click();
  await expect(page).toHaveURL(/\/admin\/collections\/nature-prueba\?saved=1$/);
  await expect(page.getByText("Colección guardada con su nueva dirección.")).toBeVisible();
  await page.getByRole("button", { name: "Eliminar colección" }).click();
  await expect(page.getByText("Marca la casilla para confirmar.")).toBeVisible();
  await page.getByLabel(/Sí, eliminar/).check();
  await page.getByRole("button", { name: "Eliminar colección" }).click();
  await expect(page).toHaveURL(/\/admin\/collections$/);
  await expect(row("nature-prueba")).toHaveCount(0);
  await expect(row("nature")).toBeVisible();
  await shop.close();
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
