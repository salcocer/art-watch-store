/**
 * How Stripe is set up for this test run, as far as the tests can tell from their
 * own environment (scripts/test-server.mjs gives the app and the tests the same
 * one, with placeholders when there are no keys):
 * - "test": real test-mode keys, so checkout reaches Stripe.
 * - "placeholder": keys Stripe will reject; signatures still verify.
 * - "off": the tests don't know the app's keys (e.g. TEST_URL without them).
 */
export function stripeMode(): "test" | "placeholder" | "off" {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!key || !process.env.STRIPE_WEBHOOK_SECRET) return "off";
  return /^(sk|rk)_test_/.test(key) && !key.includes("placeholder") ? "test" : "placeholder";
}
