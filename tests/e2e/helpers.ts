import { createHmac } from "node:crypto";
import type { Page } from "@playwright/test";

/**
 * The current authenticator code for a base32 secret (RFC 6238: SHA-1, 6 digits,
 * 30 s), written separately from src/lib/admin/crypto.ts so it checks that code
 * the way a phone app would.
 */
export function authenticatorCode(secret: string, time = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/\s|=/g, "").toUpperCase()].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30_000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[mac.length - 1]! & 0xf;
  return ((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

/** Opens the first product in the shop that can be added to the cart, and returns its slug. */
export async function openBuyableProduct(page: Page, prefix = "") {
  await page.goto(`${prefix}/collections/all`);
  const hrefs = await page.locator("article.card a.card-link").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  for (const href of hrefs) {
    await page.goto(href);
    if (await page.locator("button.btn-teal.btn-grow").isEnabled()) return href.split("/").pop()!;
  }
  throw new Error("No product in the shop can be added to the cart");
}
