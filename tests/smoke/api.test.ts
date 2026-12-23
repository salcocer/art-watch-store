import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { get, post, sitemapPaths, stripeMode, visitor } from "./helpers";

// The public API: validation, rate limits, checkout, the Stripe webhook and the
// daily job. Writes go to the database of the site under test, so run these
// against a test or preview site, never the live shop.

const CART_TOKEN = `smoke${Date.now()}abcdefghij`;

describe("contact form", () => {
  it("rejects an incomplete message", async () => {
    const res = await post("/api/contact", { kind: "contact", name: "", email: "x", message: "" });
    expect(res.status).toBe(400);
  });

  it("accepts a message", async () => {
    const res = await post("/api/contact", { kind: "contact", name: "Smoke test", email: "smoke@example.com", message: "Automated smoke test, please ignore." });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("newsletter", () => {
  it("accepts sign-ups, then rate-limits one address", async () => {
    const from = visitor();
    const statuses: number[] = [];
    for (let i = 0; i < 12 && !statuses.includes(429); i++) {
      statuses.push((await post("/api/newsletter", { email: `smoke+${i}@example.com`, lang: "en" }, { "x-forwarded-for": from })).status);
    }
    expect(statuses).toContain(429);
    expect(statuses.slice(0, -1).every((s) => s === 200)).toBe(true);
    expect(statuses.length).toBeLessThanOrEqual(11);
  });
});

describe("checkout", () => {
  it("rejects an empty cart", async () => {
    expect((await post("/api/checkout", { items: [], cartToken: CART_TOKEN })).status).toBe(400);
  });

  it("refuses products that don't exist", async () => {
    const res = await post("/api/checkout", { items: [{ slug: "no-such-watch", qty: 1 }], cartToken: CART_TOKEN });
    // 503 when the server has no Stripe key at all.
    expect([409, 503]).toContain(res.status);
  });

  it("opens a Stripe checkout for a real product", async () => {
    const slug = (await sitemapPaths()).find((p) => p.startsWith("/products/"))!.split("/").pop()!;
    const res = await post("/api/checkout", { items: [{ slug, qty: 1 }], lang: "en", cartToken: CART_TOKEN });
    const body = (await res.json()) as { clientSecret?: string; error?: string };
    const mode = stripeMode();
    if (mode === "test") {
      expect(res.status, body.error).toBe(200);
      expect(body.clientSecret).toMatch(/^cs_test_.+_secret_/);
    } else if (mode === "placeholder") {
      // Stripe rejects the placeholder key: the shopper sees a polite error.
      expect(res.status).toBe(500);
      expect(body.error).toMatch(/checkout/i);
    } else {
      expect([200, 503]).toContain(res.status);
    }
  });
});

describe("Stripe webhook", () => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const stripe = new Stripe("sk_test_signing_only");
  const signed = (payload: string, key = secret) => ({ "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: key }) });

  it("refuses unsigned requests", async () => {
    expect([400, 503]).toContain((await post("/api/stripe/webhook", "{}")).status);
  });

  it.runIf(stripeMode() !== "off")("verifies signatures and handles each event once", async () => {
    // An event type the shop ignores, so nothing is asked of Stripe.
    const payload = JSON.stringify({ id: `evt_smoke_${Date.now()}`, object: "event", type: "customer.created", livemode: false, created: Math.floor(Date.now() / 1000), data: { object: { id: "cus_smoke", object: "customer" } } });

    expect((await post("/api/stripe/webhook", payload, signed(payload, "whsec_wrong"))).status).toBe(400);
    const first = await post("/api/stripe/webhook", payload, signed(payload));
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true });
    const again = await post("/api/stripe/webhook", payload, signed(payload));
    expect(await again.json()).toEqual({ received: true, duplicate: true });
  });
});

describe("daily job", () => {
  it("refuses calls without the cron secret", async () => {
    expect((await get("/api/cron/daily")).status).toBe(401);
    expect((await get("/api/cron/daily", { headers: { authorization: "Bearer wrong" } })).status).toBe(401);
    expect((await get("/api/cron/social")).status).toBe(401);
  });

  it.runIf(Boolean(process.env.CRON_SECRET))("runs with the cron secret", async () => {
    const res = await get("/api/cron/daily", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
  });
});

describe("other endpoints", () => {
  it("counts visits without answering anything", async () => {
    expect((await post("/api/track", { metric: "visit", key: "smoke" })).status).toBe(204);
    expect((await post("/api/track", { metric: "nonsense" })).status).toBe(204);
  });

  it("refuses admin uploads without a session", async () => {
    const form = new FormData();
    form.set("purpose", "product");
    form.set("file", new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" }), "x.jpg");
    const res = await get("/api/admin/upload", { method: "POST", body: form });
    expect(res.status).toBe(401);
  });

  it("refuses admin exports without a session", async () => {
    expect([401, 403]).toContain((await get("/api/admin/export/orders")).status);
  });
});
