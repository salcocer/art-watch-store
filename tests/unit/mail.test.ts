import { afterEach, describe, expect, it, vi } from "vitest";

// Emails go out through Cloudflare Email Service's EMAIL binding (src/lib/mail.ts).
// The binding is replaced here by a stand-in that records what would be sent.

let env: Record<string, unknown> = {};
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: async () => ({ env }) }));
const { parseAddress, mailStatus, sendMail, sendToShop } = await import("@/lib/mail");

function binding() {
  const sent: Record<string, unknown>[] = [];
  return { sent, EMAIL: { send: async (message: Record<string, unknown>) => (sent.push(message), { messageId: "m1" }) } };
}

afterEach(() => {
  env = {};
});

describe("email", () => {
  it("reads 'Name <address>' senders", () => {
    expect(parseAddress("Nanudi <hola@nanudi.com>")).toEqual({ name: "Nanudi", email: "hola@nanudi.com" });
    expect(parseAddress('"Nanudi Team" <team@nanudi.com>')).toEqual({ name: "Nanudi Team", email: "team@nanudi.com" });
    expect(parseAddress(" team@nanudi.com ")).toBe("team@nanudi.com");
  });

  it("sends from the shop's address, with replies going to the shop's inbox", async () => {
    const { sent, EMAIL } = binding();
    env = { EMAIL, CONTACT_FROM: "Nanudi <hola@nanudi.com>", CONTACT_TO: "team@nanudi.com" };
    expect(await sendMail({ to: "ana@example.com", subject: "Tu reloj está listo", text: "Hola" })).toBe(true);
    expect(sent).toEqual([
      { to: "ana@example.com", from: { name: "Nanudi", email: "hola@nanudi.com" }, subject: "Tu reloj está listo", text: "Hola", replyTo: "team@nanudi.com" },
    ]);
  });

  it("sends form messages to the shop's inbox, replying to the customer", async () => {
    const { sent, EMAIL } = binding();
    env = { EMAIL, CONTACT_FROM: "Nanudi <hola@nanudi.com>", CONTACT_TO: "team@nanudi.com" };
    await sendToShop("Contacto: Ana", "Hola", "ana@example.com");
    expect(sent[0]).toMatchObject({ to: "team@nanudi.com", subject: "Contacto: Ana", replyTo: "ana@example.com" });
  });

  it("only logs when sending isn't set up", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    env = { CONTACT_TO: "team@nanudi.com" };
    expect(await sendMail({ to: "ana@example.com", subject: "x", text: "y" })).toBe(false);
    expect(await mailStatus()).toEqual({ sending: false, from: "", shop: "team@nanudi.com" });
    expect(info).toHaveBeenCalled();
    info.mockRestore();
  });

  it("logs Cloudflare's refusals and tells the caller nothing was sent", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    env = {
      CONTACT_FROM: "hola@nanudi.com",
      EMAIL: {
        send: async () => {
          throw Object.assign(new Error("domain not onboarded"), { code: "E_SENDER_DOMAIN_NOT_AVAILABLE" });
        },
      },
    };
    expect(await sendMail({ to: "ana@example.com", subject: "x", text: "y" })).toBe(false);
    expect(error.mock.calls[0]).toContain("E_SENDER_DOMAIN_NOT_AVAILABLE");
    error.mockRestore();
  });
});
