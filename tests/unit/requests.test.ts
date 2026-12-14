import { describe, expect, it } from "vitest";
import { matchesRule, money, type Product } from "@/lib/catalog";
import { checkoutRequest, contactRequest, newsletterRequest } from "@/lib/schemas";

// What the public API accepts from the browser, and the catalog rules that
// decide which products appear in which collection.

const TOKEN = "abcdefghijklmnop1234";

describe("checkout requests", () => {
  it("accepts a normal cart", () => {
    const parsed = checkoutRequest.parse({ items: [{ slug: "sora", qty: 1 }], cartToken: TOKEN });
    expect(parsed.lang).toBe("es");
  });

  it.each([
    ["an empty cart", { items: [], cartToken: TOKEN }],
    ["more than 10 of one item", { items: [{ slug: "sora", qty: 11 }], cartToken: TOKEN }],
    ["a fractional quantity", { items: [{ slug: "sora", qty: 1.5 }], cartToken: TOKEN }],
    ["a short cart token", { items: [{ slug: "sora", qty: 1 }], cartToken: "short" }],
    ["a cart token with odd characters", { items: [{ slug: "sora", qty: 1 }], cartToken: "abcdefghijklmnop<script>" }],
    ["an unknown language", { items: [{ slug: "sora", qty: 1 }], cartToken: TOKEN, lang: "fr" }],
  ])("rejects %s", (_, body) => {
    expect(checkoutRequest.safeParse(body).success).toBe(false);
  });

  it("drops prices sent from the browser", () => {
    const parsed = checkoutRequest.parse({ items: [{ slug: "sora", qty: 1, price: 1 }], cartToken: TOKEN, total: 1 });
    expect(JSON.stringify(parsed)).not.toMatch(/price|total/);
  });
});

describe("contact and newsletter requests", () => {
  it("trims the text and keeps the hidden spam field", () => {
    const parsed = contactRequest.parse({ kind: "contact", name: "  Ana ", email: "ana@example.com", message: " Hola ", website: "bot" });
    expect(parsed).toMatchObject({ name: "Ana", message: "Hola", website: "bot", optIn: false, lang: "es" });
  });

  it.each([
    { kind: "contact", name: "", email: "ana@example.com", message: "Hola" },
    { kind: "contact", name: "Ana", email: "not-an-email", message: "Hola" },
    { kind: "contact", name: "Ana", email: "ana@example.com", message: "x".repeat(4001) },
    { kind: "spam", name: "Ana", email: "ana@example.com", message: "Hola" },
  ])("rejects an invalid message (%#)", (body) => {
    expect(contactRequest.safeParse(body).success).toBe(false);
  });

  it("validates newsletter emails", () => {
    expect(newsletterRequest.safeParse({ email: "ana@example.com" }).success).toBe(true);
    expect(newsletterRequest.safeParse({ email: "ana@" }).success).toBe(false);
  });
});

describe("collections and prices", () => {
  const watch = { slug: "sora", kind: "watch", theme: "nature", tag: "limited", forHer: true, compareAt: 149 } as Product;
  const strap = { slug: "strap", kind: "strap" } as Product;

  it("matches products to collection rules", () => {
    expect(matchesRule(watch, { type: "kind", value: "watch" })).toBe(true);
    expect(matchesRule(strap, { type: "kind", value: "watch" })).toBe(false);
    expect(matchesRule(strap, { type: "not-kind", value: "watch" })).toBe(true);
    expect(matchesRule(watch, { type: "theme", value: "nature" })).toBe(true);
    expect(matchesRule(watch, { type: "tag", value: "unique" })).toBe(false);
    expect(matchesRule(watch, { type: "for-her" })).toBe(true);
    expect(matchesRule(strap, { type: "sale" })).toBe(false);
    expect(matchesRule(watch, { type: "sale" })).toBe(true);
    expect(matchesRule(strap, { type: "manual", slugs: ["strap"] })).toBe(true);
  });

  it("formats prices for each language", () => {
    expect(money(149, "es")).toMatch(/^149,00\s€$/);
    expect(money(149, "en")).toBe("€149.00");
    expect(money(1299.5, "es")).toMatch(/^1\.?299,50\s€$/);
  });
});
