import { expect, test } from "@playwright/test";
import { stripeMode } from "../stripe-mode";
import { openBuyableProduct } from "./helpers";

// What a shopper does, on a desktop and on a phone-sized screen (playwright.config.ts).

test("browse, add a watch to the cart and reach the payment page", async ({ page }) => {
  await openBuyableProduct(page);
  const name = (await page.locator("h1").first().textContent())!.trim();
  await page.getByRole("button", { name: "Añadir al carrito" }).click();

  const cart = page.getByRole("dialog", { name: "Carrito" });
  await expect(cart).toBeVisible();
  await expect(cart).toContainText(name);
  await cart.getByRole("link", { name: "Finalizar compra" }).click();
  await expect(page).toHaveURL(/\/checkout$/);

  // Stripe's form with real test keys, an apology when Stripe rejects the key,
  // or the "opens soon" message when the build has no publishable key.
  if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
    await expect(page.getByText("El pago estará disponible muy pronto")).toBeVisible();
  } else if (stripeMode() === "test") {
    await expect(page.locator('iframe[src*="js.stripe.com"]').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".checkout")).toContainText(name);
  } else {
    await expect(page.getByText(/No hemos podido abrir el pago|El pago estará disponible/)).toBeVisible();
  }
});

test("the cart keeps its items on other pages", async ({ page }) => {
  await openBuyableProduct(page);
  const name = (await page.locator("h1").first().textContent())!.trim();
  await page.getByRole("button", { name: "Añadir al carrito" }).click();
  await expect(page.getByRole("dialog", { name: "Carrito" })).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: "Carrito (1)" }).click();
  const cart = page.getByRole("dialog", { name: "Carrito" });
  await expect(cart).toContainText(name);
  await expect(cart.getByText("Tu carrito está vacío")).toHaveCount(0);
});

test("the shop works in English", async ({ page }) => {
  await openBuyableProduct(page, "/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Add to cart" })).toBeVisible();
  await page.getByRole("button", { name: "Add to cart" }).click();
  await expect(page.getByRole("dialog", { name: "Cart" })).toBeVisible();
});

test("sends the contact form", async ({ page }) => {
  await page.goto("/pages/contact");
  const form = page.locator("form").filter({ has: page.locator('textarea[name="message"]') });
  await form.locator('input[name="name"]').fill("Prueba automática");
  await form.locator('input[name="email"]').fill("e2e@example.com");
  await form.locator('textarea[name="message"]').fill("Mensaje de una prueba automática, ignorar.");
  await form.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("¡Gracias! Te responderemos")).toBeVisible();
});

test("signs up to the newsletter from the footer", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await footer.locator('input[name="email"]').fill(`e2e+${Date.now()}@example.com`);
  await footer.locator('input[name="email"]').press("Enter");
  await expect(footer.getByText("¡Bienvenido a la familia!")).toBeVisible();
});
